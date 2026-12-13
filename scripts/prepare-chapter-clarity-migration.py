#!/usr/bin/env python3
"""Prepare the explicit 91-page Chapter One reader migration without publishing."""
from __future__ import annotations
import argparse
import copy
import hashlib
import json
from pathlib import Path
import subprocess

BASE_COMMIT = 'e37e032f9012801ff54100997a855f82f2c125e2'
SOURCE_RELEASE = 'ixiv-chapter-one-3d5b57a3fa4b'
RELEASE = 'ixiv-chapter-clarity-61a1d4c397a2'
REVISION = 'ixiv-chapter-clarity-r2-20261213'
SOURCE_SHA = '61a1d4c397a2ea7904536da2e303687215cd620739767e5d1379180826e06b1d'
SOURCE_BYTES = 171407926
ROOT = Path(__file__).resolve().parents[1]


def baseline(path):
    return json.loads(subprocess.check_output(['git', 'show', f'{BASE_COMMIT}:{path}'], cwd=ROOT))


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def prepare(source_map, chapter_pdf):
    import fitz
    with chapter_pdf.open('rb') as stream:
        assert hashlib.file_digest(stream, 'sha256').hexdigest() == SOURCE_SHA, 'Chapter source differs'
    assert chapter_pdf.stat().st_size == SOURCE_BYTES
    assert source_map.get('source_chapter_sha256', source_map.get('target_91_pdf', {}).get('sha256')) == SOURCE_SHA
    page_map = source_map.get('old_chapter_to_new_chapter', source_map.get('original_50_to_composed_91'))
    chapter_map = {int(k): v for k, v in page_map.items()}
    assert sorted(chapter_map) == list(range(1, 51))
    assert all(v and v == sorted(set(v)) and all(1 <= n <= 91 for n in v) for v in chapter_map.values())
    destinations = {n: ([n] if n <= 4 else [p + 4 for p in chapter_map[n - 4]] if n <= 54 else [n + 41])
                    for n in range(1, 512)}
    entry = {n: min(pages) for n, pages in destinations.items()}
    old = baseline('src/data/comic-current-editions.json')
    assert old['books']['ixiv']['publisherRelease'] == SOURCE_RELEASE
    current = copy.deepcopy(old)
    book = current['books']['ixiv']
    book.update(pageCount=552, revision=REVISION)
    book['sections'] = [dict(s, start=entry[s['start']], end=(95 if s['start'] == 5 else entry[s['end']]))
                        for s in old['books']['ixiv']['sections']]
    doc = fitz.open(chapter_pdf)
    assert len(doc) == 91
    book['scenes'] = ([s for s in book['scenes'] if s['page'] <= 4]
                      + [{'page': p + 4, 'title': title} for _, title, p in doc.get_toc()]
                      + [dict(s, page=s['page'] + 41) for s in book['scenes'] if s['page'] >= 55])
    links = {}
    for page, values in old['books']['ixiv']['links'].items():
        page = int(page)
        if 5 <= page <= 54:
            continue
        links[str(entry[page])] = [dict(link, page=entry[link['page']]) for link in values]
    chapter_link_count = 0
    for page_index, page in enumerate(doc):
        values = []
        for link in page.get_links():
            assert link['kind'] == fitz.LINK_GOTO and 0 <= link['page'] < 91, 'Unexpected chapter link'
            rect = link['from']
            values.append({'page': link['page'] + 5,
                           'rect': [100 * rect.x0 / page.rect.width, 100 * rect.y0 / page.rect.height,
                                    100 * rect.x1 / page.rect.width, 100 * rect.y1 / page.rect.height]})
        if values:
            links[str(page_index + 5)] = values
        chapter_link_count += len(values)
    assert chapter_link_count == 101
    book['links'] = dict(sorted(links.items(), key=lambda item: int(item[0])))
    dimensions = {str(n): old['books']['ixiv']['pageDimensions'][str(n)] for n in range(1, 5)}
    dimensions.update({str(n): [1800, 2700] for n in range(5, 96)})
    dimensions.update({str(n + 41): old['books']['ixiv']['pageDimensions'][str(n)] for n in range(55, 512)})
    book['pageDimensions'] = dimensions
    current['imageCount'] = sum(b['pageCount'] for b in current['books'].values())
    migrations = baseline('src/data/comic-bookmark-migrations.json')
    prior = migrations['ixiv']
    migrations['ixiv'] = {'fromRevision': old['books']['ixiv']['revision'], 'toRevision': REVISION,
                          'pages': {str(n): entry[n] for n in range(1, 512)},
                          'legacy': [{'fromRevision': p['fromRevision'],
                                      'pages': {k: entry[v] for k, v in p['pages'].items()}}
                                     for p in [prior, *prior.get('legacy', [])]]}
    # A retained image receives the same approved track as its source page.
    # A new gap inherits audio only when both neighboring retained pages agree.
    score = baseline('public/k-world/guided-cues.json')
    old_cues = [c for c in score['cues'] if c['edition'] == 'ixiv']
    old_at = {p: c for c in old_cues for p in range(c['startPage'], c['endPage'] + 1)}
    track_at = {}
    anchored = set()
    for old_page, targets in destinations.items():
        for target in targets:
            cue = old_at.get(old_page)
            if target in anchored:
                assert (track_at.get(target) or {}).get('url') == (cue or {}).get('url'), 'Merged page has competing cues'
            anchored.add(target)
            track_at[target] = cue
    inserted = [n for n in range(5, 96) if n not in anchored]
    for n in inserted:
        left = max((p for p in anchored if 5 <= p < n), default=None)
        right = min((p for p in anchored if n < p <= 95), default=None)
        a, b = track_at.get(left), track_at.get(right)
        track_at[n] = a if a and b and a['url'] == b['url'] else None
    ranges = []
    uses = {}
    for n in range(1, 553):
        cue = track_at.get(n)
        if cue is None:
            continue
        if ranges and ranges[-1]['endPage'] == n - 1 and ranges[-1]['url'] == cue['url']:
            ranges[-1]['endPage'] = n
        else:
            ident = cue['id']
            uses[ident] = uses.get(ident, 0) + 1
            if uses[ident] > 1:
                ident = ident[:68] + '-clarity-' + str(uses[cue['id']])
            ranges.append(dict(cue, id=ident, startPage=n, endPage=n))
    score['cues'] = [c for c in score['cues'] if c['edition'] != 'ixiv'] + ranges
    score['editions']['ixiv'] = REVISION
    old_quiet = score.get('quietPages', [])
    quiet = {entry[q['number']] for q in old_quiet if q['edition'] == 'ixiv'}
    quiet.update(n for n in inserted if track_at.get(n) is None)
    score['quietPages'] = [q for q in old_quiet if q['edition'] != 'ixiv'] + [{'edition': 'ixiv', 'number': n} for n in sorted(quiet)]
    old_immediate = score.get('immediateCuePages', [])
    immediate = {target for page in old_immediate if page['edition'] == 'ixiv'
                 for target in destinations[page['number']]}
    score['immediateCuePages'] = ([page for page in old_immediate if page['edition'] != 'ixiv']
                                  + [{'edition': 'ixiv', 'number': n} for n in sorted(immediate)])
    optional = baseline('src/data/comic-optional-tracks.json')
    optional_new = [c for c in optional if c['edition'] != 'ixiv']
    for track in (c for c in optional if c['edition'] == 'ixiv'):
        targets = {target for p in range(track['startPage'], track['endPage'] + 1) for target in destinations[p]}
        for n in inserted:
            left = max((p for p in anchored if 5 <= p < n), default=None)
            right = min((p for p in anchored if n < p <= 95), default=None)
            if left in targets and right in targets:
                targets.add(n)
        spans = []
        for n in sorted(targets):
            if spans and spans[-1][1] == n - 1:
                spans[-1][1] = n
            else:
                spans.append([n, n])
        optional_new.extend(dict(track, revision=REVISION, startPage=a, endPage=b) for a, b in spans)
    # Exact cue and optional-track compatibility at every retained destination.
    mapped_cues = {p: c['url'] for c in ranges for p in range(c['startPage'], c['endPage'] + 1)}
    for source, targets in destinations.items():
        for target in targets:
            assert mapped_cues.get(target) == (old_at.get(source) or {}).get('url')
            before = {(c['title'], c['url']) for c in optional if c['edition'] == 'ixiv' and c['startPage'] <= source <= c['endPage']}
            after = {(c['title'], c['url']) for c in optional_new if c['edition'] == 'ixiv' and c['startPage'] <= target <= c['endPage']}
            assert before == after, 'Optional soundtrack destination changed'
    evidence = {'base_commit': BASE_COMMIT, 'source_release': SOURCE_RELEASE, 'release_id': RELEASE,
                'revision': REVISION, 'source_pdf_sha256': SOURCE_SHA, 'source_pdf_bytes': SOURCE_BYTES,
                'old_page_count': 511, 'new_page_count': 552, 'chapter_pages': [5, 95],
                'old_to_new_first': {str(n): entry[n] for n in range(1, 512)},
                'old_to_new_all': {str(n): v for n, v in destinations.items()},
                'chapter_links': chapter_link_count, 'chapter_bookmarks': len(doc.get_toc()),
                'guided_cue_count': len(ranges), 'optional_range_count': len([c for c in optional_new if c['edition'] == 'ixiv']),
                'new_insert_pages': inserted, 'new_insert_quiet_pages': [n for n in inserted if track_at.get(n) is None],
                'quiet_pages': sorted(quiet), 'immediate_cue_pages': sorted(immediate),
                'retained_source_audio_url_verified': True,
                'retained_source_optional_tracks_verified': True,
                'navigation_pages': {str(n): {'new_page': entry[n], 'links': links[str(entry[n])]} for n in (2, 3, 4, 89, 144, 217, 222, 292, 323)}}
    return {'src/data/comic-current-editions.json': current,
            'src/data/comic-bookmark-migrations.json': migrations,
            'public/k-world/guided-cues.json': score,
            'src/data/comic-optional-tracks.json': optional_new,
            'chapter-clarity-migration-receipt.json': evidence}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-map', type=Path, default=ROOT / 'publishing/migrations/ixiv-chapter-clarity-r2.json')
    parser.add_argument('--chapter-pdf', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--manifest', type=Path)
    args = parser.parse_args()
    outputs = prepare(json.loads(args.source_map.read_text()), args.chapter_pdf)
    if args.manifest:
        manifest = json.loads(args.manifest.read_text())
        assert manifest['id'] == RELEASE and manifest['page_count'] == 552
        assert manifest['base_media_commit'] == '75ffc33b7ba62c8a2f292ab110eb1383a934828e'
        book = outputs['src/data/comic-current-editions.json']['books']['ixiv']
        tag = manifest['source']['tag']
        book.update(releaseTag=tag, publisherRelease=RELEASE, contentRevision=manifest['content_revision'],
                    pdfFilename=manifest['pdf']['filename'], pdfSha256=manifest['pdf']['sha256'],
                    pdfBytes=manifest['pdf']['bytes'],
                    pdfUrl=f'https://github.com/ninja-ops-guy/theemrld-portfolio/releases/download/{tag}/{manifest["pdf"]["filename"]}')
        book['pageDimensions'] = {str(n): [spec['width'], spec['height']] for n, spec in enumerate(manifest['images'], 1)}
    for path, value in outputs.items():
        write_json(args.output / path, value)
    print(json.dumps(outputs['chapter-clarity-migration-receipt.json'], ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
