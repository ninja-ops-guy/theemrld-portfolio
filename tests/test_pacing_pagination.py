import copy, importlib.util, json, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
s=importlib.util.spec_from_file_location('publisher',ROOT/'scripts/comic-publisher.py')
p=importlib.util.module_from_spec(s);s.loader.exec_module(p)
class PaginationTests(unittest.TestCase):
    def setUp(self):
        self.m=json.loads((ROOT/'publishing/releases/ixiv-pacing-918d11096784.json').read_text(encoding='utf-8'))
    def test_all_source_pages_and_two_bridge_insertions_survive(self):
        self.assertEqual(p.validate_v2(self.m)['page_count'],512)
    def test_missing_or_duplicated_original_rejected(self):
        self.m['pagination']['pages'][0]=[2]
        with self.assertRaises(p.GateError):p.validate_v2(self.m)
    def test_truncated_coda_rejected(self):
        self.m['pagination']['pages'][-1]=['her']
        with self.assertRaises(p.GateError):p.validate_v2(self.m)
    def test_unbound_count_change_rejected(self):
        del self.m['pagination']
        with self.assertRaises(p.GateError):p.validate_v2(self.m)
    def test_unknown_source_rejected(self):
        self.m['pagination']['source_release']='unknown'
        with self.assertRaises(p.GateError):p.validate_v2(self.m)
if __name__=='__main__':unittest.main()
