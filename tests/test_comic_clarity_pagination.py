import copy
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('publisher', ROOT / 'scripts/comic-publisher.py')
publisher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publisher)


class ClarityPaginationTests(unittest.TestCase):
    def setUp(self):
        baseline = json.loads((ROOT / 'publishing/releases/ixiv-chapter-one-3d5b57a3fa4b.json').read_text())
        self.m = copy.deepcopy(baseline)
        self.m.update(id=publisher.CLARITY_RELEASE, page_count=552,
                      base_media_commit='75ffc33b7ba62c8a2f292ab110eb1383a934828e')
        self.m['images'] = (copy.deepcopy(baseline['images'][:4])
                            + [copy.deepcopy(baseline['images'][4]) for _ in range(91)]
                            + copy.deepcopy(baseline['images'][54:]))
        for n, image in enumerate(self.m['images'], 1):
            image['path'] = f'techops-comic/volumes-i-xiv/{n:03d}.webp'
        self.m['changed_pages'] = list(range(2, 553))
        self.m['pagination'] = {
            'source_release': 'ixiv-chapter-one-3d5b57a3fa4b', 'source_page_count': 511,
            'chapter_source': {'sha256': publisher.CLARITY_SOURCE_SHA, 'bytes': 171407926,
                               'page_count': 91, 'replaces': [5, 54],
                               'frontmatter_change': {'page': 2, 'from': 'PRIVATE EDITION', 'to': 'PUBLIC EDITION'}},
            'pages': ([[n] for n in range(1, 5)] + [[f'clarity-r2-{n:03d}'] for n in range(1, 92)]
                      + [[n] for n in range(55, 512)]),
        }

    def test_exact_replacement_preserves_later_narrative(self):
        self.assertEqual(publisher.validate_v2(self.m)['page_count'], 552)

    def test_unrelated_later_art_change_is_rejected(self):
        self.m['images'][99]['sha256'] = '0' * 64
        with self.assertRaisesRegex(publisher.GateError, 'unrelated narrative'):
            publisher.validate_v2(self.m)

    def test_navigation_page_changes_are_scoped_to_two_known_pages(self):
        for old_page in (144, 222):
            self.m['images'][old_page + 40]['sha256'] = '0' * 64
        self.assertEqual(publisher.validate_v2(self.m)['page_count'], 552)

    def test_reordering_tail_or_losing_coda_is_rejected(self):
        self.m['pagination']['pages'][-1] = [510]
        with self.assertRaisesRegex(publisher.GateError, 'final coda'):
            publisher.validate_v2(self.m)

    def test_chapter_or_base_identity_change_is_rejected(self):
        self.m['pagination']['chapter_source']['sha256'] = '0' * 64
        with self.assertRaisesRegex(publisher.GateError, 'chapter source'):
            publisher.validate_v2(self.m)

    def test_unknown_label_rewrite_is_rejected(self):
        self.m['pagination']['chapter_source']['frontmatter_change']['to'] = 'SPECIAL EDITION'
        with self.assertRaisesRegex(publisher.GateError, 'chapter source'):
            publisher.validate_v2(self.m)

    def test_unknown_release_does_not_inherit_permission(self):
        self.m['id'] = 'ixiv-chapter-clarity-ffffffffffff'
        with self.assertRaisesRegex(publisher.GateError, 'Unknown pagination source'):
            publisher.validate_v2(self.m)


if __name__ == '__main__':
    unittest.main()
