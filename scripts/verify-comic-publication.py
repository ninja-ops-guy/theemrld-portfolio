"""Compare a deployed comic catalog with the trusted deployment build receipt."""
import argparse
import json
import re

# Approved display identities; regression test binds these to comic-display-labels.json.
APPROVED_DISPLAY = {
    'g': ('Volumes I–XII', 'Original collection'),
    'xiii-r': ('Volume XIII', 'The Last Launch'),
    'xiv': ('Volume XIV', 'The System Is Healthy'),
    'ixiv': ('Volumes I–XIV', 'Complete collection'),
}


def verify(receipt, live, commit):
    if not re.fullmatch(r'[a-f0-9]{40}', commit):
        raise ValueError('Invalid expected source commit')
    legacy = [('g', 316), ('xiii-r', 49), ('xiv', 133)]
    ids_and_counts = [(book['id'], book['pageCount']) for book in receipt['books']]
    if ids_and_counts not in (legacy, legacy + [('ixiv', 514)], [('g',318),('xiii-r',54),('xiv',133),('ixiv',512)], [('g',318),('xiii-r',52),('xiv',133),('ixiv',510)], [('g',318),('xiii-r',52),('xiv',133),('ixiv',511)], [('g',318),('xiii-r',52),('xiv',133),('ixiv',552)]):
        raise ValueError('Unexpected catalog in build receipt')
    if ('ixiv', 552) in ids_and_counts:
        book = next(book for book in receipt['books'] if book['id'] == 'ixiv')
        clarity_id = 'ixiv-chapter-clarity-61a1d4c397a2'
        if book.get('publisherRelease') == clarity_id + '-recovery':
            if (book.get('contentRevision') != clarity_id or
                    book.get('mediaCommit') != '6007f509a6b9607f2c97fe4be4ad9168a3912eb8' or
                    book.get('pdfSha256') != 'd1927410a5ab2c459620ae66eb88d63b4d6c47f21d6e17e483848fa675ad5baf'):
                raise ValueError('Clarity recovery assets differ from the approved release')
        elif book.get('publisherRelease') != clarity_id:
            raise ValueError('The 552-page catalog requires the exact Clarity release')
    for book in receipt['books']:
        if (book.get('label'), book.get('title')) != APPROVED_DISPLAY[book['id']]:
            raise ValueError(f"Approved collection display changed: {book['id']}")
    if receipt['imageCount'] != sum(count for _, count in ids_and_counts):
        raise ValueError('Invalid image count in build receipt')
    for field in ('schemaVersion', 'publication', 'imageCount', 'books',
                  'removedAssetCount', 'removedBytes'):
        if live[field] != receipt[field]:
            raise ValueError(f'Live publication differs from build receipt: {field}')
    for catalog in (receipt, live):
        if catalog['sourceCommit'] != commit or catalog['earlierEditionsPublic'] is not False:
            raise ValueError('Publication is stale or exposes retired books')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('receipt', type=argparse.FileType(encoding='utf-8'))
    parser.add_argument('live', type=argparse.FileType(encoding='utf-8'))
    parser.add_argument('commit')
    args = parser.parse_args()
    verify(json.load(args.receipt), json.load(args.live), args.commit)
