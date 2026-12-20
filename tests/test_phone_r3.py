"""Offline conversion exercise. Never contacts a remote or enables an edition."""
import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import phone_r3 as phone


class PhoneMigration(unittest.TestCase):
    def test_boundaries(self):
        expected = {1: 2, 4: 1, 5: 3, 95: 93, 217: 215, 218: 217,
                    302: 301, 303: 303, 547: 547, 548: 554, 551: 557, 552: 558}
        for old, new in expected.items():
            self.assertEqual(phone.translate(old), new)
        for page in (0, 553, True):
            with self.assertRaises(ValueError):
                phone.translate(page)

    def test_isolated_conversion(self):
        current = json.loads((ROOT / phone.BOOKS).read_text())
        if current['books']['ixiv']['publisherRelease'] == phone.RELEASE:
            self.assertEqual(current['books']['ixiv']['pageCount'], 577)
            return
        before = copy.deepcopy(current)
        stub = dict(id=phone.RELEASE, base_media_commit=phone.MEDIA,
                    images=[dict(width=1140, height=1710)] * 577)
        result, files = phone.migrate(ROOT, current, stub)
        self.assertEqual(current, before)
        self.assertEqual(result['imageCount'], 1080)
        for key in set(current['books']) - {'ixiv'}:
            self.assertEqual(result['books'][key], current['books'][key])
        marks = json.loads(files[phone.MARKS])['ixiv']
        self.assertEqual(sum(len(x['pages']) for x in [marks, *marks['legacy']]), 3111)
        score = json.loads(files[phone.SCORE])
        quiet = {p['number'] for p in score['quietPages'] if p['edition'] == 'ixiv'}
        self.assertTrue(set(range(548, 578)) <= quiet)
        current['books']['ixiv']['mediaCommit'] = '0' * 40
        with self.assertRaises(ValueError):
            phone.migrate(ROOT, current, stub)


if __name__ == '__main__':
    unittest.main()
