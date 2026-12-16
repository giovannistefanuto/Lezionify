"""Synthetic files only. No user profile, GitHub or production release directories."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
import prepare_release as prepare
import release_retention as retention


class RetentionTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.dist = self.root / 'dist'
        self.dist.mkdir()
        self.current = '0.11.0'
        self.past = {'0.8.0', '0.9.0', '0.10.0'}
        self.old = '0.8.0'
        self.exe, self.blockmap, self.feed = retention.names(self.old)
        self.parent = self.root / retention.BACKUPS
        self.build(self.old)
        self.first = self.backup('20261101-010000')
        self.second = self.backup('20261102-010000')
        self.build(self.current)
        self.report = self.root / 'local-artifacts/release-20261201-010000'
        self.report.mkdir()
        self.sha = retention.digest(self.dist / retention.names(self.current)[0])
        (self.report / 'report.json').write_text(json.dumps({
            'complete': True, 'releaseVersion': self.current, 'setupSha256': self.sha}))
        (self.root / 'package.json').write_text(json.dumps({'version': self.current}))
        self.personal = self.root / 'library/audio'
        self.personal.mkdir(parents=True)
        (self.personal / self.exe).write_bytes(b'unico')

    def build(self, v):
        exe, block, feed = retention.names(v)
        (self.dist / exe).write_bytes(b'setup')
        (self.dist / block).write_bytes(b'map')
        (self.dist / feed).write_text('version: ' + v + '\n')

    def backup(self, stamp, version=None):
        folder = self.parent / stamp
        folder.mkdir(parents=True)
        entries = []
        for name in retention.names(version or self.old):
            (folder / name).write_bytes((self.dist / name).read_bytes())
            entries.append(dict(name=name, sha256=retention.digest(folder / name)))
        (folder / 'backup.json').write_text(json.dumps(dict(files=entries)))
        return folder

    def execute(self, dirty=False):
        def git(root, *args):
            return 'commit' if args[0] == 'rev-parse' else ('modified' if dirty else '')
        with patch.object(retention, 'history', return_value=self.past), patch.object(retention, 'git', git):
            return retention.after_verified(self.root, self.current, 'commit', self.sha)

    def plan(self):
        return retention.plan(self.root, self.current, self.past)[0]

    def test_exact_duplicates_pruned_once_only_after_success(self):
        self.assertEqual(len(self.plan()), 2)
        self.assertTrue((self.first / self.exe).exists())
        self.assertEqual(self.execute()['removedBytes'], 16)
        for directory in [self.dist, self.first]:
            self.assertFalse((directory / self.exe).exists())
            self.assertFalse((directory / self.blockmap).exists())
            self.assertTrue((directory / self.feed).exists())
        self.assertTrue((self.first / 'backup.json').exists())
        self.assertEqual((self.second / self.exe).read_bytes(), b'setup')
        self.assertTrue((self.second / self.blockmap).exists())
        self.assertEqual((self.personal / self.exe).read_bytes(), b'unico')
        self.assertTrue((self.report / 'retention.json').exists())
        self.assertEqual(self.execute()['state'], 'no-pending-release')
        self.assertFalse(self.plan())

    def test_numeric_recent_versions_and_unmerged_release(self):
        for v in ['0.9.0', '0.10.0', '0.7.0']:
            self.build(v)
            self.backup('20261103-' + v.split('.')[1].zfill(6), v)
        self.build(self.current)
        self.execute()
        for v in ['0.9.0', '0.10.0', '0.7.0', self.current]:
            self.assertTrue((self.dist / retention.names(v)[0]).exists())

    def test_missing_or_changed_file_protects_entire_version(self):
        for path in [self.dist / self.exe, self.first / self.blockmap, self.second / self.feed,
                     self.second / 'backup.json', self.first / self.exe]:
            original = path.read_bytes()
            path.write_bytes(b'other')
            self.assertFalse(self.plan())
            path.unlink()
            self.assertFalse(self.plan())
            path.write_bytes(original)

    def test_homonyms_with_valid_distinct_metadata_are_preserved(self):
        self.build(self.old)
        (self.dist / self.exe).write_bytes(b'same version, different feature')
        self.backup('20261103-010000')
        self.build(self.current)
        self.assertFalse(self.plan())

    def test_explicit_hold_and_embedded_checkout(self):
        for marker in ('KEEP', '.git', 'manual-notes.md'):
            (self.second / marker).touch()
            self.assertFalse(self.plan())
            (self.second / marker).unlink()

    def test_hardlinked_file_is_never_used(self):
        (self.root / 'hardlink').hardlink_to(self.second / self.exe)
        self.assertFalse(self.plan())

    def test_linked_folder_not_followed(self):
        outside = self.root / 'outside'
        self.second.rename(outside)
        try:
            self.second.symlink_to(outside, target_is_directory=True)
        except OSError:
            self.skipTest('Directory symlinks unavailable')
        self.execute()
        self.assertTrue((outside / self.exe).exists())
        self.assertTrue((self.first / self.exe).exists())

    def test_dirty_or_unfinished_preparation_never_deletes(self):
        self.assertEqual(self.execute(True)['state'], 'checkout-or-build-changed')
        pending = self.report.with_name('release-20261202-010000')
        pending.mkdir()
        self.assertEqual(self.execute()['state'], 'no-pending-release')
        (pending / 'report.json').write_text('{"complete":false}')
        self.assertEqual(self.execute()['state'], 'no-pending-release')
        self.assertTrue((self.first / self.exe).exists())

    def test_changed_after_planning(self):
        original = retention.plan
        def changed(*args):
            result = original(*args)
            (self.second / self.exe).write_bytes(b'changed after digest')
            return result
        with patch.object(retention, 'plan', changed):
            self.assertEqual(self.execute()['removedBytes'], 0)
        self.assertTrue((self.first / self.exe).exists())

    def test_only_complete_matching_receipt_can_remove_pairs(self):
        for version, sha in [('0.12.0', self.sha), (self.current, 'other')]:
            (self.report / 'report.json').write_text(json.dumps({
                'complete': True, 'releaseVersion': version, 'setupSha256': sha}))
            self.assertEqual(self.execute()['state'], 'no-pending-release')
        self.assertTrue((self.dist / self.exe).exists())

    def test_legacy_and_manual_folders_are_out_of_scope(self):
        self.build('0.1.0')
        folder = self.backup('20261104-010000', '0.1.0')
        self.past.add('0.1.0')
        self.build(self.current)
        manual = self.backup('manual')
        self.execute()
        self.assertTrue((manual / self.exe).is_file())
        for d in [folder, self.dist]:
            self.assertTrue((d / retention.names('0.1.0')[0]).is_file())

    def test_reuse_keeps_old_report_and_runs_with_separate_log(self):
        self.build(self.old)
        for name in retention.names(self.current)[:2]:
            (self.dist / name).unlink()
        proof = self.second / 'verification.json'
        proof.write_text('prior')
        with patch.object(prepare, 'fingerprint', return_value='same'), \
             patch.object(prepare.subprocess, 'run', return_value=type('Exit', (), {'returncode': 1})()) as run, \
             patch.object(prepare, 'commands', return_value=[[sys.executable, 'probe']]):
            with self.assertRaises(ValueError):
                prepare.prepare(self.root, type('Args', (), {'profile': 'full', 'base': None})(),
                                None, self.report.with_name('release-20261202-010000'),
                                self.parent / '20261202-010000', [])
            self.assertIn('--report-only', run.call_args.args[0])
        self.assertEqual(proof.read_text(), 'prior')
        self.assertFalse((self.parent / '20261202-010000').exists())

    def test_protected_dist_stops_before_removal(self):
        (self.dist / 'KEEP').touch()
        with self.assertRaises(ValueError):
            self.execute()
        self.assertTrue((self.first / self.exe).exists())

    def test_locked_file_is_recorded_and_keeper_is_untouched(self):
        original = Path.unlink
        def busy(path):
            if path == self.first / self.exe:
                raise PermissionError
            return original(path)
        with patch.object(Path, 'unlink', busy):
            result = self.execute()
        self.assertEqual(result['skippedPairs'], 1)
        self.assertTrue((self.first / self.blockmap).exists())
        self.assertTrue((self.second / self.exe).exists())
        self.assertTrue((self.second / self.blockmap).exists())

    def test_lock_excludes_concurrent_preparation(self):
        with retention.release_lock(self.root):
            with self.assertRaises(ValueError):
                self.execute()
        self.assertTrue((self.first / self.exe).exists())

    def test_backup_reuse_and_collision(self):
        self.build(self.old)
        target = self.parent / '20261211-010000'
        with self.assertRaises(ValueError):
            prepare.backup_previous(self.root, target)
        for name in retention.names(self.current)[:2]:
            (self.dist / name).unlink()
        self.assertEqual(prepare.backup_previous(self.root, target), self.second)
        self.assertFalse(target.exists())
        (self.dist / self.blockmap).write_bytes(b'changed')
        self.assertEqual(prepare.backup_previous(self.root, target), target)
        self.assertTrue((target / self.exe).exists())
        self.assertEqual((self.second / self.blockmap).read_bytes(), b'map')


if __name__ == '__main__':
    unittest.main()
