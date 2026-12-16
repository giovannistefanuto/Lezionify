"""Local release pipeline. Publication remains in github_release.py after review/push."""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parent))
import release_retention as retention


UI_FILES = {'src/styles.css', 'src/qna.css', 'src/components/QnaImagePreview.tsx'}


def git(root, *args):
    return subprocess.check_output(['git', *args], cwd=root).decode('utf-8').strip()


def version_only(old, new):
    old, new = copy.deepcopy(old), copy.deepcopy(new)
    for value in (old, new):
        value.pop('version', None)
        value.get('packages', {}).get('', {}).pop('version', None)
    return old == new


def ui_scope(root, base):
    # Compare the entire release delta, including uncommitted/untracked files.
    subprocess.run(['git', 'merge-base', '--is-ancestor', base, 'HEAD'], cwd=root, check=True)
    changed = set(git(root, 'diff', '--name-only', base).splitlines())
    changed.update(git(root, 'ls-files', '--others', '--exclude-standard').splitlines())
    for name in sorted(changed):
        if name in UI_FILES or name in {'AGENTS.md', 'DECISIONI.md', 'STRUTTURA_PROGETTO.md'} or name.startswith(('docs/', 'tests/')):
            continue
        if name in {'package.json', 'package-lock.json'}:
            previous = json.loads(git(root, 'show', f'{base}:{name}'))
            if version_only(previous, json.loads((root / name).read_text(encoding='utf-8'))):
                continue
        if name == 'electron-builder.yml':
            previous = git(root, 'show', f'{base}:{name}')
            current = (root / name).read_text(encoding='utf-8')
            strip_notes = lambda text: '\n'.join(line for line in text.splitlines() if not line.strip().startswith('releaseNotesFile:'))
            if strip_notes(previous) == strip_notes(current):
                continue
        raise ValueError(f'Profilo UI non ammesso: {name}. Usa --profile full.')
    return sorted(changed)


def fingerprint(root):
    digest = hashlib.sha256()
    names = git(root, 'ls-files', '-co', '--exclude-standard').splitlines()
    for name in sorted(set(names)):
        path = root / name
        digest.update(name.encode())
        digest.update(path.read_bytes() if path.is_file() else b'<missing>')
    return digest.hexdigest()


def commands(profile, backup):
    if profile == 'full':
        checks = [['npm', 'run', 'check']]
    else:
        checks = [['npm', 'run', name] for name in ('test:inventory', 'typecheck', 'lint', 'test', 'release:validate')]
        checks += [['node', 'tools/run_hook_regressions.cjs', '--focus-pdf-only'], ['npm', 'run', 'build']]
    return checks + [
        ['npm', 'exec', '--', 'electron-builder', '--win', '--publish', 'never'],
        ['npm', 'run', 'release:validate', '--', '--artifacts'],
        ['node', 'tools/verify_nsis_payload.cjs'],
        ['node', 'tools/verify_installer.cjs', str(backup), '--app-update'],
    ]


def check_target(root):
    upcoming = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
    for name in retention.names(upcoming)[:2]:
        if os.path.lexists(root / 'dist' / name):
            raise ValueError('Binari di destinazione già presenti. Verificare la build prima di proseguire.')
    return upcoming


def backup_previous(root, destination):
    dist = root / 'dist'
    if not retention.safe(root, dist / 'latest.yml'):
        raise ValueError('Manifesto locale mancante o collegato')
    version = retention.manifest_version(dist / 'latest.yml')
    upcoming = check_target(root)
    if tuple(map(int, version.split('.'))) >= tuple(map(int, upcoming.split('.'))):
        raise ValueError('Il feed locale non è precedente alla nuova release. Verificare gli asset.')
    names = retention.names(version)
    if not all(retention.safe(root, dist / name) for name in names):
        raise ValueError('Backup sorgente incompleto o collegato')
    hashes = tuple(retention.digest(dist / name) for name in names)
    previous = retention.reusable(root, version, hashes)
    if previous:
        return previous
    destination.parent.mkdir(parents=True, exist_ok=True)
    if not retention.safe(root, destination.parent, True):
        raise ValueError('Percorso backup non sicuro')
    destination.mkdir(exist_ok=False)
    entries = []
    for name, sha in zip(names, hashes):
        target = destination / name
        shutil.copy2(dist / name, target)
        if retention.digest(target) != sha:
            raise ValueError(f'Backup non corrispondente: {name}')
        entries.append({'name': name, 'sha256': sha})
    (destination / 'backup.json').write_text(json.dumps({'files': entries}, indent=2), encoding='utf-8')
    return destination


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile', choices=['full', 'ui'], default='full')
    parser.add_argument('--base', help='Tag della precedente release pubblica, obbligatorio per UI')
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    if args.profile == 'ui' and not args.base:
        parser.error('--profile ui richiede --base <tag-release-precedente>')
    scope = ui_scope(root, args.base) if args.profile == 'ui' else None
    stamp = time.strftime('%Y%m%d-%H%M%S')
    directory = root / 'local-artifacts' / f'release-{stamp}'
    backup = root / 'local-artifacts/installer-backups' / stamp
    plan = commands(args.profile, backup)
    print(json.dumps({'profile': args.profile, 'base': args.base, 'changed': scope, 'commands': plan}, indent=2), flush=True)
    if args.dry_run:
        return
    with retention.release_lock(root):
        prepare(root, args, scope, directory, backup, plan)


def prepare(root, args, scope, directory, backup, plan):
    directory.mkdir(parents=True, exist_ok=False)
    before = fingerprint(root)
    saved = backup_previous(root, backup)
    if saved != backup:
        print(f'Backup identico già verificato: {saved.name}', flush=True)
        backup = saved
        plan = commands(args.profile, backup)
        plan[-1].append('--report-only')
    report = {'profile': args.profile, 'base': args.base, 'changed': scope,
              'checksNotRun': ['Python', 'Node benchmarks', 'updater', 'other Electron scenarios', 'collections', 'PDF export', 'RAG retrieval'] if args.profile == 'ui' else [],
              'sourceFingerprint': before, 'backup': str(backup), 'steps': [], 'complete': False}
    try:
        for index, command in enumerate(plan):
            if fingerprint(root) != before:
                raise ValueError('Sorgenti cambiati durante la preparazione: interrompere e ricollaudare.')
            if 'electron-builder' in command:
                check_target(root)
                # The gate can take minutes. Refuse to overwrite a changed feed
                # or continue with a backup modified while checks were running.
                prior = retention.manifest_version(backup / 'latest.yml')
                recorded = json.loads((backup / 'backup.json').read_text(encoding='utf-8'))['files']
                hashes = {item['name']: item['sha256'] for item in recorded}
                for name in retention.names(prior):
                    if (not retention.safe(root, backup / name) or not retention.safe(root, root / 'dist' / name)
                            or retention.digest(backup / name) != hashes.get(name)
                            or retention.digest(root / 'dist' / name) != hashes.get(name)):
                        raise ValueError('Backup o feed modificati durante il collaudo.')
            executable = shutil.which(command[0] + '.cmd' if os.name == 'nt' and command[0] == 'npm' else command[0])
            if not executable:
                raise ValueError(f'Eseguibile mancante: {command[0]}')
            log = directory / f'{index:02d}.log'
            print(f'Avvio {command}; log: {log}', flush=True)
            started = time.monotonic()
            with log.open('w', encoding='utf-8') as output:
                result = subprocess.run([executable, *command[1:]], cwd=root, stdout=output, stderr=subprocess.STDOUT)
            report['steps'].append({'command': command, 'seconds': round(time.monotonic() - started, 2), 'exitCode': result.returncode})
            if result.returncode:
                raise ValueError(f'Passaggio fallito, vedere {log}. Nessuna pubblicazione eseguita.')
        if fingerprint(root) != before:
            raise ValueError('Sorgenti cambiati durante la verifica finale.')
        version = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
        report['releaseVersion'] = version
        report['setupSha256'] = retention.digest(root / 'dist' / retention.names(version)[0])
        report['complete'] = True
    finally:
        (directory / 'report.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(f'Preparazione completata: {directory / "report.json"}. Verificare firma e diff, poi commit/push e pubblicazione con la skill.', flush=True)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, subprocess.CalledProcessError, OSError) as error:
        sys.exit(f'Preparazione interrotta: {error}')
