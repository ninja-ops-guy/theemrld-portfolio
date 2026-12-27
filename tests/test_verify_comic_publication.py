"""Fail-closed publication verifier regression using the approved release manifest."""
import copy
import importlib.util
import json
from pathlib import Path
import unittest
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('publication_verify', ROOT / 'scripts/verify-comic-publication.py')
verifier = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verifier)
COMMIT = 'a2143f46657b60209566ce66ec7b7bd9e27b9030'
def candidate():
    manifest = json.loads((ROOT / 'src/data/comic-current-editions.json').read_text())
    labels = json.loads((ROOT / 'src/data/comic-display-labels.json').read_text())
    books = []
    for id in ('g', 'xiii-r', 'xiv', 'ixiv'):
        book = manifest['books'][id]
        books.append({'id': id, **labels[id], 'pageCount': book['pageCount'],
                      **{k:book[k] for k in ('pdfUrl','pdfSha256','pdfBytes','imageBase')},
                      'mediaCommit': book.get('mediaCommit') or manifest['mediaCommit'],
                      'publisherRelease': book.get('publisherRelease'),
                      'contentRevision': book.get('contentRevision')})
    return {'schemaVersion': 1, 'publication': 'full-collection-20261110',
            'sourceCommit': COMMIT, 'earlierEditionsPublic': False,
            'imageCount': manifest['imageCount'], 'books': books,
            'removedAssetCount': 525, 'removedBytes': 902605941}
class PublicationVerification(unittest.TestCase):
    def setUp(self):
        self.receipt = candidate(); self.live = copy.deepcopy(self.receipt)
    def reject(self, pattern):
        with self.assertRaisesRegex(ValueError, pattern):
            verifier.verify(self.receipt, self.live, COMMIT)
    def test_registered_display_matches_verifier(self):
        labels=json.loads((ROOT/'src/data/comic-display-labels.json').read_text())
        self.assertEqual({k:(v['label'],v['title']) for k,v in labels.items()},verifier.APPROVED_DISPLAY)
    def test_exact_current_release(self):
        verifier.verify(self.receipt,self.live,COMMIT)
    def test_legacy_label_no_longer_approved_even_if_both_agree(self):
        self.receipt['books'][0]['label']=self.live['books'][0]['label']='Full collection'
        self.reject('Approved collection display changed: g')
    def test_all_titles_and_labels_guarded(self):
        for i in range(4):
            for k in ('label','title'):
                with self.subTest(i=i,key=k):
                    self.setUp();self.receipt['books'][i][k]=self.live['books'][i][k]='wrong'
                    self.reject('Approved collection display changed')
    def test_live_recovery_suffix_rejected(self):
        self.live['books'][-1]['contentRevision']=self.live['books'][-1]['publisherRelease']
        self.reject('Live publication differs from build receipt: books')
    def test_recovery_suffix_in_both_rejected(self):
        for c in (self.receipt,self.live):
            c['books'][-1]['contentRevision']=c['books'][-1]['publisherRelease']
        self.reject('Clarity recovery assets differ')
    def test_recovery_hash_pins_not_relaxed(self):
        for k,v in [('mediaCommit','a'*40),('pdfSha256','b'*64)]:
            with self.subTest(key=k):
                self.setUp();self.receipt['books'][-1][k]=self.live['books'][-1][k]=v
                self.reject('Clarity recovery assets differ')
    def test_unknown_publisher_release_rejected(self):
        self.receipt['books'][-1]['publisherRelease']=self.live['books'][-1]['publisherRelease']='unknown'
        self.reject('exact Clarity release')
    def test_live_any_book_field_differs(self):
        for k in ('title','label','pdfUrl','pdfSha256','pdfBytes','mediaCommit','imageBase','publisherRelease','contentRevision'):
            with self.subTest(key=k):
                self.setUp();self.live['books'][1][k]='wrong'
                self.reject('Live publication differs from build receipt: books')
    def test_unapproved_catalog_size_rejected(self):
        self.receipt['books'][-1]['pageCount']=self.live['books'][-1]['pageCount']=577
        self.reject('Unexpected catalog')
    def test_image_count_rejected(self):
        self.receipt['imageCount']+=1;self.reject('Invalid image count')
    def test_publication_fields_strict(self):
        for k in ('schemaVersion','publication','imageCount','removedAssetCount','removedBytes'):
            with self.subTest(key=k):
                self.setUp();self.live[k]='wrong';self.reject('Live publication differs')
    def test_stale_or_retired_catalog_rejected(self):
        for k,v in [('sourceCommit','f'*40),('earlierEditionsPublic',True)]:
            with self.subTest(key=k):
                self.setUp();self.live[k]=v;self.reject('Publication is stale or exposes retired books')
    def test_invalid_commit_rejected(self):
        with self.assertRaisesRegex(ValueError,'Invalid expected source commit'):
            verifier.verify(self.receipt,self.live,'bad')
if __name__=='__main__': unittest.main()
