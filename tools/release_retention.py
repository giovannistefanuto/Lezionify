"""Conservative retention of Windows release pairs. Direct invocation only previews."""
from collections import defaultdict
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import time

BACKUPS = Path('local-artifacts/installer-backups')
STAMP = re.compile(r'[0-9]{8}-[0-9]{6}')
VERSION = re.compile(r'(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)')
SETUP = re.compile(r'Lezionify-Setup-([0-9.]+)\.exe')
HOLD = 'KEEP'


def names(version):
    if not VERSION.fullmatch(version):
        raise ValueError('Versione Windows non valida')
    exe = f'Lezionify-Setup-{version}.exe'
    return exe, exe + '.blockmap', 'latest.yml'


def safe(root, path, directory=False, inspect_leaf=False):
    """Reject links, Windows junctions, nested checkouts and multiply linked files."""
    cursor = root
    for part in path.relative_to(root).parts:
        if part in ('..', '.'):
            return False
        cursor /= part
        try:
            info = cursor.lstat()
        except FileNotFoundError:
            return False
        if stat.S_ISLNK(info.st_mode) or getattr(info, 'st_file_attributes', 0) & 0x400:
            return False
        if cursor != path or directory:
            if not stat.S_ISDIR(info.st_mode) or ((cursor != path or not inspect_leaf) and (cursor / '.git').exists()):
                return False
        elif not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            return False
    return True


def digest(path):
    value = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(4 * 1024 * 1024), b''):
            value.update(chunk)
    return value.hexdigest()


def stamp(path):
    info = path.stat()
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns


def manifest_version(path):
    versions = re.findall(r'''^version:[ \t]*["']?([0-9.]+)["']?[ \t]*$''',
                          path.read_text(encoding='utf-8'), re.M)
    if len(versions) != 1 or not VERSION.fullmatch(versions[0]):
        raise ValueError('Versione del manifesto non valida')
    return versions[0]


def catalog(root):
    """Only direct, timestamped backups from the release pipeline are eligible."""
    parent = root / BACKUPS
    groups = defaultdict(list)
    blocked = set()
    if not safe(root, parent, True):
        return groups, blocked
    for folder in sorted(parent.iterdir(), reverse=True):
        if not STAMP.fullmatch(folder.name) or not safe(root, folder, True, inspect_leaf=True):
            continue
        files = {f.name for f in folder.iterdir()}
        versions = {m[1] for name in files
                    if (m := SETUP.fullmatch(name.removesuffix('.blockmap'))) and VERSION.fullmatch(m[1])}
        if len(versions) != 1:
            blocked.update(versions)
            continue
        version = versions.pop()
        trio = names(version)
        if (files - {*trio, 'backup.json', 'verification.json'}
                or not all(safe(root, folder / name) for name in (*trio, 'backup.json'))):
            blocked.add(version)
            continue
        try:
            entries = json.loads((folder / 'backup.json').read_text(encoding='utf-8'))['files']
            hashes = {item['name']: item['sha256'] for item in entries}
            if (len(entries) != 3 or set(hashes) != set(trio)
                    or not all(re.fullmatch('[a-f0-9]{64}', h) for h in hashes.values())
                    or manifest_version(folder / 'latest.yml') != version):
                raise ValueError('Backup incompleto')
            groups[version].append((folder, tuple(hashes[name] for name in trio)))
        except (ValueError, KeyError, TypeError, OSError):
            blocked.add(version)
    return groups, blocked


def verified(root, folder, version, expected, count=3):
    """Read the actual bytes, never trust the manifest as proof of equality."""
    snapshots = {}
    if count == 3:
        meta = folder / 'backup.json'
        if not safe(root, meta):
            return None
        snapshots[meta] = stamp(meta)
    for name, wanted in zip(names(version)[:count], expected):
        path = folder / name
        if not safe(root, path):
            return None
        before = stamp(path)
        if not before[2] or digest(path) != wanted or stamp(path) != before:
            return None
        snapshots[path] = before
    return snapshots


def reusable(root, version, hashes):
    groups, blocked = catalog(root)
    if version not in blocked:
        for folder, expected in groups.get(version, []):
            if expected == hashes and verified(root, folder, version, expected):
                return folder
    return None


def git(root, *args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()


def history(root):
    if (not (root / '.git').is_dir() or git(root, 'branch', '--show-current') != 'main'
            or git(root, 'ls-files', '--', 'dist', BACKUPS.as_posix())):
        raise ValueError('Checkout secondario o file versionati nelle directory degli installer')
    tags = git(root, 'tag', '--merged', 'HEAD', '--list', 'v*').splitlines()
    return {tag[1:] for tag in tags if VERSION.fullmatch(tag[1:])}


def plan(root, current, released):
    dist = root / 'dist'
    if not safe(root, dist, True) or (dist / HOLD).exists():
        raise ValueError('Directory dist protetta')
    if not safe(root, dist / 'latest.yml') or manifest_version(dist / 'latest.yml') != current:
        raise ValueError('Manifesto locale cambiato')
    number = lambda v: tuple(map(int, v.split('.')))
    past = {v for v in released if number(v) < number(current)}
    recent = set(sorted(past, key=number, reverse=True)[:2]) | {current}
    groups, blocked = catalog(root)
    skipped = {v: 'backup incompleto o protetto' for v in blocked}
    for child in dist.iterdir():
        match = SETUP.fullmatch(child.name)
        if match and VERSION.fullmatch(match[1]) and match[1] not in groups:
            skipped.setdefault(match[1], 'nessun backup automatico completo')
    candidates = []
    for version, backups in groups.items():
        if version in blocked:
            continue
        if version not in past or version == '0.1.0':
            skipped[version] = 'versione corrente, non integrata o senza tag'
            continue
        keeper, expected = backups[0]
        if any(other != expected for _, other in backups):
            skipped[version] = 'stessa versione con impronte diverse'
            continue
        pair = names(version)[:2]
        in_dist = any((dist / name).exists() for name in pair)
        if len(backups) == 1 and (not in_dist or version in recent):
            continue
        reference = verified(root, keeper, version, expected)
        if not reference:
            skipped[version] = 'copia da conservare non valida'
            continue
        sources = [folder for folder, _ in backups[1:]]
        if in_dist:
            sources.append(dist)
        checked = []
        for source in sources:
            match = verified(root, source, version, expected, 2 if source == dist else 3)
            if not match:
                skipped[version] = 'file diversi, mancanti o collegati'
                break
            if source != dist or version not in recent:
                checked.append((version, source, keeper, {**reference, **match}))
        else:
            candidates.extend(checked)
    return candidates, skipped


def describe(root, candidates, skipped):
    pairs = []
    for version, source, keeper, snapshots in candidates:
        pairs.append(dict(version=version, source=source.relative_to(root).as_posix(),
                          keep=keeper.relative_to(root).as_posix(),
                          bytes=sum(snapshots[source / n][2] for n in names(version)[:2])))
    return dict(pairs=pairs, bytes=sum(row['bytes'] for row in pairs), protected=skipped)


def preview(root):
    if not safe(root, root / 'dist/latest.yml'):
        raise ValueError('Manifesto assente o collegato')
    current = manifest_version(root / 'dist/latest.yml')
    return describe(root, *plan(root, current, history(root)))


@contextmanager
def release_lock(root):
    """Serialize local packaging and retention, including independent terminals."""
    base = root / 'local-artifacts'
    base.mkdir(exist_ok=True)
    if not safe(root, base, True):
        raise ValueError('Directory artefatti non sicura')
    # OS locks are released even if the build process is killed.
    lock = base / '.windows-release.lock'
    if os.path.lexists(lock) and not safe(root, lock):
        raise ValueError('File di blocco non sicuro')
    with lock.open('a+b') as handle:
        handle.seek(0)
        try:
            if os.name == 'nt':
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as error:
            raise ValueError('Preparazione o pulizia già attiva') from error
        yield


def unchanged(root, snapshots):
    return all(safe(root, p) and stamp(p) == before and not (p.parent / HOLD).exists()
               for p, before in snapshots.items())


def receipt(root, version, setup_hash):
    # Consider only the latest local attempt. Never act on an older success
    # after another attempt has started, failed or been interrupted.
    latest = max((d for d in (root / 'local-artifacts').glob('release-*')
                  if STAMP.fullmatch(d.name[8:])), default=None)
    if not latest or not safe(root, latest / 'report.json'):
        return None
    data = json.loads((latest / 'report.json').read_text(encoding='utf-8'))
    if (data.get('complete') is True and data.get('releaseVersion') == version
            and data.get('setupSha256') == setup_hash):
        return latest
    return None


def after_verified(root, version, commit, setup_hash):
    """Called only after the stable public release, tag and feed match the local build."""
    with release_lock(root):
        directory = receipt(root, version, setup_hash)
        if not directory or (directory / 'retention.json').exists():
            return {'state': 'no-pending-release'}
        released = history(root)
        setup = root / 'dist' / names(version)[0]
        if (git(root, 'status', '--porcelain') or git(root, 'rev-parse', 'HEAD') != commit
                or not safe(root, setup) or digest(setup) != setup_hash):
            return {'state': 'checkout-or-build-changed'}
        candidates, skipped = plan(root, version, released)
        report = describe(root, candidates, skipped)
        report.update(version=version, commit=commit, removedBytes=0)
        if (git(root, 'status', '--porcelain') or git(root, 'rev-parse', 'HEAD') != commit
                or history(root) != released or manifest_version(root / 'dist/latest.yml') != version):
            return {'state': 'checkout-or-build-changed'}
        # A journal survives interruption even between the two unlinks.
        if not safe(root, directory, True):
            raise ValueError('Percorso del rapporto non sicuro')
        journal = directory / ('retention-' + str(time.time_ns()) + '.jsonl')
        with journal.open('x', encoding='utf-8') as log:
            for (v, source, keeper, snapshots), row in zip(candidates, report['pairs']):
                row['removed'] = []
                for name in names(v)[:2]:
                    if not unchanged(root, snapshots):
                        row['skipped'] = 'file cambiato o protetto'
                        break
                    path = source / name
                    log.write(json.dumps(dict(source=row['source'], keep=row['keep'], file=name)) + '\n')
                    log.flush()
                    try:
                        path.unlink()
                    except OSError:
                        row['skipped'] = 'file occupato o non rimovibile'
                        break
                    row['removed'].append(name)
                    report['removedBytes'] += snapshots.pop(path)[2]
                    log.write(json.dumps({'removed': name}) + '\n')
                    log.flush()
        with (directory / 'retention.json').open('x', encoding='utf-8') as output:
            json.dump(report, output, indent=2)
        return {'state': 'completed', 'removedBytes': report['removedBytes'],
                'protectedVersions': len(skipped), 'skippedPairs': sum('skipped' in r for r in report['pairs']),
                'report': str(directory.relative_to(root) / 'retention.json')}


if __name__ == '__main__':
    print(json.dumps(preview(Path(__file__).resolve().parents[1]), indent=2))
