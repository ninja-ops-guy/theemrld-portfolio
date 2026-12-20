"""Build the exact Phone R3 reader migration. No network or publishing operations."""
import copy
import hashlib
import json
from pathlib import Path

RELEASE = 'ixiv-phone-r3-a802c46007f1'
BASE = 'ixiv-chapter-clarity-61a1d4c397a2-recovery'
REVISION = 'ixiv-chapter-clarity-r2-20261213'
MEDIA = '6007f509a6b9607f2c97fe4be4ad9168a3912eb8'
DATA = 'src/data/'
BOOKS = DATA + 'comic-current-editions.json'
MARKS = DATA + 'comic-bookmark-migrations.json'
TRACKS = DATA + 'comic-optional-tracks.json'
SCORE = 'public/k-world/guided-cues.json'
GUIDED = 'public/k-world/guided.js'
TEMPLATE = 'publishing/migrations/ixiv-phone-r3.json'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def translate(n):
    require(type(n) is int and 1 <= n <= 552, 'Invalid Clarity page')
    if n <= 4:
        return 2 if n == 1 else 1
    if n <= 217:
        return n - 2
    if n <= 302:
        return n - 1
    # The former last card resumes at Claudia's arrival, before the visit.
    return n if n <= 547 else n + 6


def migrate(root, current, manifest):
    """Return an updated copy and companion writes. Never edit the checkout here."""
    root = Path(root)
    raw = (root / TEMPLATE).read_bytes()
    require(hashlib.sha256(raw).hexdigest() ==
            'c7d8d89db74cb39ae51ad8c84eb35560daece880f4697f28da9a880a986e015e',
            'Reader layout differs from reviewed R3')
    updated = copy.deepcopy(current)
    book = updated['books']['ixiv']
    source = book['publisherRelease']
    require(manifest['id'] == RELEASE and manifest['base_media_commit'] == MEDIA,
            'Unexpected Phone R3 source')
    if source == RELEASE:
        require(book['revision'] == RELEASE and book['pageCount'] == 577, 'Invalid R3 retry')
        return updated, {}
    require(source == BASE and book['revision'] == REVISION and book['mediaCommit'] == MEDIA
            and book['pageCount'] == 552 and updated['imageCount'] == 1055,
            'Expected the exact 552-page recovery baseline')
    book.update(json.loads(raw))
    book['pageDimensions'] = {str(i): [s['width'], s['height']]
                              for i, s in enumerate(manifest['images'], 1)}
    updated['imageCount'] = sum(b['pageCount'] for b in updated['books'].values())
    require(updated['imageCount'] == 1080, 'Unexpected edition inventory')

    def read(path):
        return json.loads((root / path).read_text(encoding='utf8'))

    marks = read(MARKS)
    old = marks['ixiv']
    require(old['toRevision'] == REVISION, 'Stale bookmark source')
    marks['ixiv'] = {
        'fromRevision': REVISION, 'toRevision': RELEASE,
        'pages': {str(n): translate(n) for n in range(1, 553)},
        'legacy': [{'fromRevision': src['fromRevision'],
                    'pages': {k: translate(v) for k, v in src['pages'].items()}}
                   for src in [old, *old.get('legacy', [])]]
    }
    score = read(SCORE)
    tracks = read(TRACKS)
    require(score['editions']['ixiv'] == REVISION, 'Stale soundtrack')
    score['editions']['ixiv'] = RELEASE
    for group, count in [(tracks, 33), (score['cues'], 83)]:
        selected = [item for item in group if item['edition'] == 'ixiv']
        require(len(selected) == count, 'Unexpected soundtrack inventory')
        for cue in selected:
            if 'revision' in cue:
                require(cue['revision'] == REVISION, 'Unexpected track revision')
                cue['revision'] = RELEASE
            start, end = cue['startPage'], cue['endPage']
            require(5 <= start <= end <= 547 and translate(end) - translate(start) == end - start,
                    'Cue needs manual review before crossing an insertion')
            cue.update(startPage=translate(start), endPage=translate(end))
    for key in ('immediateCuePages', 'quietPages'):
        for page in score[key]:
            if page['edition'] == 'ixiv':
                page['number'] = translate(page['number'])
    quiet = {p['number'] for p in score['quietPages'] if p['edition'] == 'ixiv'}
    for n in [216, 302, *range(548, 578)]:
        if n not in quiet:
            score['quietPages'].append({'edition': 'ixiv', 'number': n})
    js = (root / GUIDED).read_text(encoding='utf8')
    before = f'revision: "{REVISION}", pageCount: 552'
    require(js.count(before) == 1, 'Guided edition definition changed')
    writes = {k: json.dumps(v, indent=2, ensure_ascii=False) + '\n'
              for k, v in [(MARKS, marks), (SCORE, score), (TRACKS, tracks)]}
    writes[GUIDED] = js.replace(before, f'revision: "{RELEASE}", pageCount: 577')
    return updated, writes
