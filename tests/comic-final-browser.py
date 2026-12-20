"""Current-only comic library acceptance. Chromium emulation, not physical-device certification."""
import json
import os
import re
import time
import traceback
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect
from comic_retired_probe import check_retired_asset, RetiredAssetProbeError

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('COMIC_BASE_URL', 'http://127.0.0.1:4173/').rstrip('/') + '/'
OUT = Path(os.environ.get('COMIC_QA_DIR', 'qa/comic-final'))
OUT.mkdir(parents=True, exist_ok=True)
MANIFEST = json.loads((ROOT / 'src/data/comic-current-editions.json').read_text(encoding='utf-8'))
LABELS = json.loads((ROOT / 'src/data/comic-display-labels.json').read_text(encoding='utf-8'))
SERVING = json.loads((ROOT / 'src/data/comic-collection-serving.json').read_text(encoding='utf-8'))
LEGACY_COUNTS = {'g': 318, 'xiii-r': 52, 'xiv': 133}
IXIV_RELEASE = 'ixiv-chapter-clarity-61a1d4c397a2-recovery'
BOOK_COUNTS = dict(LEGACY_COUNTS)
if MANIFEST['books'].get('ixiv', {}).get('publisherRelease') == IXIV_RELEASE:
    BOOK_COUNTS['ixiv'] = 552
ORDER = ['ixiv', *LEGACY_COUNTS] if 'ixiv' in BOOK_COUNTS else list(LEGACY_COUNTS)
COLLECTION = MANIFEST['books']['g']
COLLECTION_PATH = f"{SERVING['directory']}/{COLLECTION['mediaCommit']}/"
CHECKS = []
receipt = {'baseUrl': BASE, 'sourceCommit': os.environ.get('GITHUB_SHA'), 'checks': CHECKS, 'physicalDeviceTest': False}

def checked(name):
    CHECKS.append(name)
    print('PASS:', name, flush=True)

def reader_url(edition='g', page=None, extra=''):
    return BASE + '#/comic?edition=' + edition + (f'&page={page}' if page else '') + extra

def collection_image(number):
    section = next(s for s in COLLECTION['sections'] if s['start'] <= number <= s['end'])
    return COLLECTION_PATH + SERVING['folders'][section['label']] + f'/{number:03}.webp'

def expect_reading_image(page, number):
    image = page_image(page)
    page.wait_for_function(
        "([url, width]) => {"
        "const i=document.querySelector('.comic-page-image');"
        "return i.currentSrc === url && i.complete && i.naturalWidth === width;"
        "}",
        arg=[BASE + collection_image(number), SERVING['width']],
        timeout=60000,
    )
    return image

def page_image(page):
    image = page.locator('.comic-page-image')
    expect(image).to_be_visible(timeout=60000)
    page.wait_for_function("() => {const i=document.querySelector('.comic-page-image'); return i && i.complete && i.naturalWidth>0;}", timeout=60000)
    return image

def swipe(page):
    page.evaluate("""() => {
      const target=document.querySelector('.comic-stage');
      const touch=new Touch({identifier:1,target,clientX:320,clientY:350});
      target.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[touch],changedTouches:[touch]}));
      const end=new Touch({identifier:1,target,clientX:80,clientY:350});
      target.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[end]}));
    }""")

try:
    with urlopen(BASE + 'techops-comic/publication.json?verify=' + str(time.time_ns()), timeout=30) as response:
        publication = json.load(response)
    assert publication['earlierEditionsPublic'] is False
    assert [(b['id'], b['pageCount']) for b in publication['books']] == list(BOOK_COUNTS.items())
    assert publication['books'][0]['label'] == 'Volumes I–XII'
    for published in publication['books']:
        for field in ('label', 'title'):
            assert published[field] == LABELS[published['id']][field]
    if os.environ.get('GITHUB_SHA'):
        assert publication['sourceCommit'] == os.environ['GITHUB_SHA'], publication
    checked('exact-commit public manifest and registered book counts')

    with urlopen(BASE + COLLECTION_PATH + 'index.json', timeout=30) as response:
        serving = json.load(response)
    assert serving['mediaCommit'] == COLLECTION['mediaCommit']
    assert serving['pageCount'] == COLLECTION['pageCount']
    assert serving['width'] == SERVING['width']
    assert 0 < serving['readerBytes'] < serving['originalBytes']
    assert serving['volumes'] == [
        {**section, 'folder': SERVING['folders'][section['label']]}
        for section in COLLECTION['sections']
    ]
    receipt['collectionBytes'] = {key: serving[key] for key in ('readerBytes', 'originalBytes')}
    checked(f"volume files reduce reading bytes from {serving['originalBytes']:,} to {serving['readerBytes']:,}")

    # Only genuine 404/410 is retirement. A 503 is not a pass:
    # retry briefly and keep the response chain in the QA receipt.
    receipt['retiredAssetTraces'] = {}
    for asset in ['TechOps-Hero-Revision-11.pdf', 'TechOps-Hero-Revision-11.1.pdf', 'TechOps-Hero-Revision-F-Complete.pdf', 'TechOps-Hero-Revision-F-Annotation-Update-315-Pages.pdf', 'revision-f/001.webp', 'volume-xiii/001.webp', 'volume-v/001.webp', '001.webp']:
        url = BASE + 'techops-comic/' + asset + '?retired=' + str(time.time_ns())
        try:
            receipt['retiredAssetTraces'][asset] = check_retired_asset(url)
        except RetiredAssetProbeError as failure:
            receipt['retiredAssetTraces'][asset] = failure.trace
            raise
    checked('retired PDFs and reader page assets return 404/410')

    for id, book in MANIFEST['books'].items():
        # Inspect the real PDF response without fetching hundreds of megabytes again.
        request = Request(book['pdfUrl'], headers={'Range':'bytes=0-4','User-Agent':'TechOps-Publication-Check'})
        with urlopen(request, timeout=60) as response:
            assert response.status in (200,206)
            assert response.read(5) == b'%PDF-', id
            total = response.headers.get('Content-Range','').split('/')[-1]
            if total.isdigit(): assert int(total) == book['pdfBytes'], id
        checked(f'{id}: current PDF is a real publicly readable PDF')

    with sync_playwright() as driver:
        browser = driver.chromium.launch()
        for name, settings in [('desktop', {'viewport':{'width':1440,'height':1000}}), ('mobile-touch', {'viewport':{'width':390,'height':844},'is_mobile':True,'has_touch':True,'device_scale_factor':2})]:
            context = browser.new_context(**settings, reduced_motion='reduce')
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(reader_url(), wait_until='domcontentloaded')
            advisory = page.get_by_role('dialog', name='Parental advisory', exact=True)
            expect(advisory).to_be_visible()
            expect(advisory).to_contain_text('Contains violence, mature language, and mature themes.')
            expect(page.locator('.comic-current-card, .comic-page-image')).to_have_count(0)
            page.keyboard.press('Escape')
            expect(advisory).to_be_visible()
            advisory.get_by_role('button', name='Continue to comic', exact=True).click()
            expect(advisory).to_have_count(0)
            checked(f'{name}: advisory gates the collection and Escape cannot acknowledge it')
            expect(page.locator('.comic-current-card')).to_have_count(len(ORDER))
            expect(page.locator('.comic-current-card').nth(ORDER.index('g'))).to_contain_text('Original collection')
            expect(page.locator('.comic-current-card').nth(ORDER.index('g'))).to_contain_text('Volumes I–XII')
            body = page.locator('main').inner_text()
            assert not re.search(r'Earlier Revision|legacy readers|LATEST CORRECTED|REVISED NOVEMBER|The corrected collection', body)
            expect(page).to_have_title('TechOps Hero · Full collection')
            page.wait_for_function("() => [...document.querySelectorAll('.comic-current-card img')].every(i=>i.complete&&i.naturalWidth>0)", timeout=60000)
            page.screenshot(path=str(OUT / f'{name}-library.png'), full_page=False)
            checked(f'{name}: exact registered current books, final labels and loaded covers')

            page.goto(BASE + '#/comic', wait_until='domcontentloaded')
            first_book = MANIFEST['books'][ORDER[0]]
            first_story = next(s['start'] for s in first_book['sections'] if s['kind'] == 'volume')
            page.get_by_role('button', name='Start Chapter One', exact=True).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value(str(first_story))
            expect(page.get_by_label('Choose book')).to_have_value(ORDER[0])
            page_image(page)
            if name == 'mobile-touch':
                box = page.locator('.comic-stage').bounding_box()
                assert box['height'] >= settings['viewport']['height'] * 0.70, box
                width = page.locator('.comic-page-image').bounding_box()['width']
                assert width >= settings['viewport']['width'] * 0.95, width
                expect(page.locator('.comic-download')).to_be_in_viewport()
                expect(page.get_by_role('button', name='Next page')).to_be_in_viewport()
                page.screenshot(path=str(OUT / 'mobile-first-chapter.png'))
                page.locator('.comic-music-details summary').tap()
                expect(page.get_by_label('Soundtrack volume')).to_be_visible()
                page.locator('.comic-music-details summary').tap()
                checked(f'{name}: chapter opens at {width:.0f}px with soundtrack and page controls accessible')
            page.get_by_role('button', name='Next page', exact=True).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value(str(first_story + 1))
            page_image(page)
            page.get_by_role('button', name='Library', exact=True).click()
            expect(page.locator('.comic-primary').first).to_contain_text(f'Resume · p. {first_story + 1}')
            expect(page.get_by_role('button', name='Start Chapter One', exact=True)).to_be_visible()
            checked(f'{name}: first visit opens the story, returning visitors can resume or restart')
            page.goto(reader_url(), wait_until='domcontentloaded')
            page.emulate_media(reduced_motion='no-preference')
            page.locator('.comic-current-card').nth(ORDER.index('xiii-r')).get_by_role('button').click()
            opening = page.get_by_role('dialog', name='Volume XIII opening animation')
            expect(opening).to_be_visible()
            page.wait_for_function("""() => {
                const video = document.querySelector('dialog video');
                return video && video.currentTime > 0 && video.videoWidth === 512 && video.muted;
            }""")
            opening.get_by_role('button', name='Skip intro').click()
            expect(opening).to_have_count(0)
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('1')
            page.reload()
            expect(opening).to_be_visible()
            expect(opening).to_have_count(0, timeout=30000)
            page.emulate_media(reduced_motion='reduce')
            page.reload()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('1')
            expect(opening).to_have_count(0)
            checked(f'{name}: Volume XIII opening plays, skips, ends, and respects reduced motion')

            for retired, expected_id in [('f','g'), ('legacy','g'), ('xiii','xiii-r'), ('unknown','g')]:
                page.goto(reader_url(retired,34,'&from=world'), wait_until='domcontentloaded')
                expect(page.locator('.comic-current-card')).to_have_count(len(ORDER))
                expect(page).to_have_url(re.compile(r'edition=' + re.escape(expected_id) + r'(?:&|$)'))
                query = parse_qs(urlsplit(page.url).fragment.split('?',1)[1])
                assert query.get('page') is None
                assert query['from'] == ['world']
                expect(page.locator('.comic-mast a').first).to_have_attribute('href', '#/k/terminal')
                expect(page.locator('.comic-previous-edition')).to_have_count(0)
            page.goto(BASE + '#/comic?page=34', wait_until='domcontentloaded')
            expect(page).to_have_url(re.compile(r'edition=g$'))
            checked(f'{name}: all retired and page-only routes go to current contents')

            for id, book in MANIFEST['books'].items():
                page.goto(reader_url(id,1), wait_until='domcontentloaded')
                page_image(page)
                expect(page.get_by_role('button', name='Previous page', exact=True)).to_be_disabled()
                expect(page.locator('.comic-download')).to_have_attribute('href', book['pdfUrl'])
                expect(page.get_by_label('Choose book')).to_have_value(id)
                options = page.get_by_label('Choose book').locator('option').all_text_contents()
                assert options == [LABELS[edition]['label'] for edition in ORDER], options
                page.get_by_role('button', name='Next page', exact=True).click()
                expect(page.get_by_label('Jump to page', exact=True)).to_have_value('2')
                page_image(page)
                page.get_by_role('button', name='Previous page', exact=True).click()
                expect(page.get_by_label('Jump to page', exact=True)).to_have_value('1')
                target = str(book['scenes'][1]['page'])
                if name == 'mobile-touch':
                    expect(page.get_by_label('Jump to scene', exact=True)).to_be_hidden()
                    page.get_by_role('button', name='Jump', exact=True).tap()
                page.get_by_label('Jump to scene', exact=True).select_option(target)
                expect(page.get_by_label('Jump to page', exact=True)).to_have_value(target)
                page.get_by_label('Jump to page', exact=True).select_option(str(book['pageCount']))
                page_image(page)
                expect(page.get_by_role('button', name='Next page', exact=True)).to_be_disabled()
                if id in ('g', 'xiii-r'):
                    expected_next = 'xiii-r' if id == 'g' else 'xiv'
                    page.locator('.comic-current-continue button').click()
                    expect(page.get_by_label('Choose book')).to_have_value(expected_next)
                    expect(page.get_by_label('Jump to page', exact=True)).to_have_value('1')
                    page_image(page)
                else:
                    expect(page.locator('.comic-current-continue')).to_have_count(0)
                checked(f'{name}: {id} PDF link, loaded pages, navigation, scenes, ending and continuation')

            migrations = json.loads((ROOT / 'src/data/comic-bookmark-migrations.json').read_text())
            for edition, old_page in [('g',314), ('xiii-r',24), ('ixiv',319)]:
                migration = migrations[edition]
                expected_page = migration['pages'][str(old_page)]
                page.evaluate('''([edition, migration, oldPage]) => {
                    localStorage.removeItem(`techops-hero:${edition}:${migration.toRevision}:page`);
                    localStorage.setItem(`techops-hero:${edition}:${migration.fromRevision}:page`, String(oldPage));
                }''', [edition, migration, old_page])
                page.goto(reader_url(edition), wait_until='domcontentloaded')
                page.get_by_role('button', name=f'Resume · p. {expected_page}', exact=False).click()
                expect(page.get_by_label('Jump to page', exact=True)).to_have_value(str(expected_page))
                page_image(page)
            checked(f'{name}: prior-edition bookmarks resume at the same story beats')

            for edition in ['xiii-r', 'ixiv']:
                migration = migrations[edition]
                for legacy in migration.get('legacy', []):
                    old_page = 24 if edition == 'xiii-r' else 343
                    expected_page = legacy['pages'][str(old_page)]
                    page.evaluate('''([edition, migration, legacy, oldPage]) => {
                        localStorage.removeItem(`techops-hero:${edition}:${migration.toRevision}:page`);
                        for (const source of [migration, ...(migration.legacy ?? [])]) {
                            localStorage.removeItem(`techops-hero:${edition}:${source.fromRevision}:page`);
                        }
                        localStorage.setItem(`techops-hero:${edition}:${legacy.fromRevision}:page`, String(oldPage));
                    }''', [edition, migration, legacy, old_page])
                    page.goto(reader_url(edition), wait_until='domcontentloaded')
                    page.get_by_role('button', name=f'Resume · p. {expected_page}', exact=False).click()
                    expect(page.get_by_label('Jump to page', exact=True)).to_have_value(str(expected_page))
                    page_image(page)
            checked(f'{name}: older bookmarks migrate through both editorial reorderings')

            collection_requests = []
            def record_artwork(request):
                if request.resource_type == 'image' and (
                    request.url.startswith(BASE + COLLECTION_PATH)
                    or request.url.startswith(COLLECTION['imageBase'])
                ):
                    collection_requests.append(request.url)
            page.on('request', record_artwork)

            first_volume = next(section for section in COLLECTION['sections'] if section['label'] == 'Vol. I')
            end_page = first_volume['end']
            page.goto(reader_url('g',end_page), wait_until='domcontentloaded')
            expect_reading_image(page, end_page)
            assert collection_requests == [BASE + collection_image(end_page)], collection_requests
            page.get_by_role('button', name='Next page', exact=True).click()
            expect_reading_image(page, end_page + 1)
            expect(page.get_by_label('Jump to volume')).to_have_value(str(end_page + 1))
            page.get_by_role('button', name='Previous page', exact=True).click()
            expect_reading_image(page, end_page)
            if name == 'mobile-touch':
                page.get_by_role('button', name='Jump', exact=True).tap()
            page.get_by_label('Jump to volume').select_option('87')
            expect_reading_image(page, 87)
            page.goto(reader_url(), wait_until='domcontentloaded')
            page.get_by_role('button', name=re.compile(r'Vol\. III · The Return Signal')).click()
            expect_reading_image(page, 142)
            checked(f'{name}: volume folders, direct jumps and no prefetch across the volume boundary')

            page.goto(reader_url('g',12), wait_until='domcontentloaded')
            expect_reading_image(page, 12)
            page.goto(reader_url(), wait_until='domcontentloaded')
            page.get_by_role('button', name='Resume · p. 12', exact=False).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('12')
            page.get_by_role('button', name='Enlarge', exact=False).click()
            expect(page.locator('.comic-stage')).to_have_class(re.compile('is-enlarged'))
            original = COLLECTION['imageBase'] + '012.webp'
            page.wait_for_function(
                "([url, width]) => {"
                "const i=document.querySelector('.comic-page-image');"
                "return i.currentSrc === url && i.complete && i.naturalWidth === width;"
                "}",
                arg=[original, COLLECTION['width']],
                timeout=60000,
            )
            page.get_by_role('button', name='Fit page', exact=False).click()
            expect_reading_image(page, 12)
            if name == 'mobile-touch':
                swipe(page)
                expect(page.get_by_label('Jump to page', exact=True)).to_have_value('13')
            else:
                page.locator('body').click(position={'x':2,'y':2})
                page.keyboard.press('ArrowRight')
                expect(page.get_by_label('Jump to page', exact=True)).to_have_value('13')
            checked(f'{name}: saved position, zoom and swipe/keyboard controls')

            broken = BASE + collection_image(8) + '*'
            original = COLLECTION['imageBase'] + '008.webp*'
            page.route(broken, lambda route: route.abort())
            page.goto(reader_url('g',8), wait_until='domcontentloaded')
            expect(page_image(page)).to_have_attribute('src', original[:-1])
            page.route(original, lambda route: route.abort())
            page.reload(wait_until='domcontentloaded')
            expect(page.get_by_role('alert')).to_contain_text('This page could not load.', timeout=60000)
            page.unroute(broken)
            page.unroute(original)
            page.get_by_role('button', name='Retry page', exact=True).click()
            page_image(page)
            expect(page.locator('.comic-page-image')).to_have_attribute('src', '/' + collection_image(8) + '?retry=1')
            checked(f'{name}: missing reading copy falls back to the original and retry recovers correctly')
            page.screenshot(path=str(OUT / f'{name}-reader.png'), full_page=False)
            assert not errors, errors
            checked(f'{name}: no uncaught browser errors')
            context.close()
        browser.close()
    receipt['result'] = 'PASS'
except Exception as failure:
    receipt['result'] = 'FAIL'
    receipt['error'] = str(failure)
    receipt['traceback'] = traceback.format_exc()
    print(receipt['traceback'], flush=True)
finally:
    (OUT / 'receipt.json').write_text(json.dumps(receipt, indent=2) + '\n')
    print(json.dumps(receipt, indent=2), flush=True)
if receipt['result'] != 'PASS':
    raise SystemExit(1)
