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
COLLECTION = MANIFEST['books']['g']
COLLECTION_PATH = f"{SERVING['directory']}/{COLLECTION['mediaCommit']}/"
CHECKS = []
receipt = {'baseUrl': BASE, 'sourceCommit': os.environ.get('GITHUB_SHA'), 'checks': CHECKS, 'physicalDeviceTest': False}

def checked(name):
    CHECKS.append(name)
    print('PASS:', name, flush=True)

def reader_url(edition='ixiv', page=None, extra=''):
    return BASE + '#/comic?edition=' + edition + (f'&page={page}' if page else '') + extra

def page_image(page):
    image = page.locator('.comic-page-image')
    expect(image).to_be_visible(timeout=60000)
    page.wait_for_function("() => {const i=document.querySelector('.comic-page-image'); return i && i.complete && i.naturalWidth>0;}", timeout=60000)
    return image

def open_jump(page):
    trigger = page.get_by_role('button', name='Jump', exact=True)
    if trigger.is_visible() and trigger.get_attribute('aria-expanded') != 'true':
        trigger.click()
    expect(page.get_by_label('Choose book', exact=True)).to_have_count(0)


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
            book = MANIFEST['books']['ixiv']
            volumes = [section for section in book['sections'] if section['kind'] == 'volume']
            cards = page.locator('.comic-current-card')
            expect(cards).to_have_count(len(volumes))
            expect(cards.nth(0)).to_contain_text('Volume I')
            expect(cards.nth(1)).to_contain_text('Volume II')
            expect(cards.nth(2)).to_contain_text('Iona’s Revenge')
            expect(cards.nth(3)).to_contain_text('Volume III')
            expect(cards.last).to_contain_text('Volume XIV')
            expect(page.locator('.comic-mast a.comic-download')).to_have_attribute('href', book['pdfUrl'])
            expect(page.locator('a[href$=".pdf"]')).to_have_count(1)
            body = page.locator('main').inner_text()
            assert not re.search(r'CH\d+-P\d+|Earlier Revision|legacy readers|LATEST CORRECTED|REVISED NOVEMBER', body)
            for index, volume in enumerate(volumes):
                art = cards.nth(index).locator('img')
                expect(art).to_have_attribute('src', book['imageBase'] + f"{volume['start']:03}.webp")
                art.scroll_into_view_if_needed()
                page.wait_for_function("(url) => [...document.images].some(i=>i.src===url&&i.complete&&i.naturalWidth>0)", arg=book['imageBase'] + f"{volume['start']:03}.webp", timeout=60000)
            page.screenshot(path=str(OUT / f'{name}-library.png'), full_page=False)
            first_story = volumes[0]['start']
            assert first_story == 5
            page.get_by_role('button', name='Start Chapter One', exact=True).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value(str(first_story))
            page_image(page)
            expect(page.get_by_label('Choose book', exact=True)).to_have_count(0)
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
                checked(f'{name}: chapter opens at {width:.0f}px with soundtrack and controls accessible')
            page.get_by_role('button', name='Next page', exact=True).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value(str(first_story + 1))
            page_image(page)
            page.get_by_role('button', name='Library', exact=True).click()
            expect(page.locator('.comic-primary').first).to_contain_text(f'Resume · p. {first_story + 1}')
            expect(page.get_by_role('button', name='Start Chapter One', exact=True)).to_be_visible()
            page.get_by_role('button', name='Read guide', exact=True).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('1')
            page_image(page)
            page.get_by_role('button', name='Library', exact=True).click()
            page.get_by_role('button', name='Resume · p. 1', exact=False).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('1')
            page.get_by_role('button', name='Library', exact=True).click()
            checked(f'{name}: first story, page-one guide and exact saved bookmark, restart preserved')
            cards.nth(2).get_by_role('button').click()
            page_image(page)
            expect(page.get_by_label('Jump to page')).to_have_value('131')
            checked(f'{name}: one current PDF, latest title art, ordered shelf and named interlude')

            opening = page.get_by_role('dialog', name='Volume XIII opening animation', exact=True)
            volume_xiii = cards.filter(has=page.get_by_alt_text('The Last Launch title page', exact=True)).get_by_role('button')
            page.goto(reader_url('ixiv',363), wait_until='domcontentloaded')
            page.emulate_media(reduced_motion='no-preference')
            expect(opening).to_have_count(0)
            page_image(page)
            page.get_by_role('button', name='Library').click()
            page.get_by_role('button', name='Resume · p. 363', exact=False).click()
            expect(opening).to_have_count(0)
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('363')
            page.get_by_role('button', name='Library').click()
            volume_xiii.click()
            expect(opening).to_be_visible()
            page.wait_for_function("""() => {
                const video = document.querySelector('dialog video');
                return video && video.currentTime > 0 && video.videoWidth === 512 && video.muted && video.controls && video.playsInline;
            }""", timeout=20000)
            expect(opening.locator('video')).to_have_attribute('src', re.compile(r'/volume-xiii-opening\.mp4$'))
            opening.get_by_role('button', name='Skip intro').click()
            expect(opening).to_have_count(0)
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('363')

            for completion in ['Escape', 'ended', 'error']:
                page.get_by_role('button', name='Library').click()
                if completion == 'error':
                    page.route('**/volume-xiii-opening.mp4', lambda route: route.abort())
                volume_xiii.click()
                if completion == 'Escape':
                    expect(opening).to_be_visible()
                    page.keyboard.press(completion)
                elif completion == 'ended':
                    expect(opening).to_be_visible()
                    opening.locator('video').evaluate('(v) => v.dispatchEvent(new Event("ended"))')
                expect(page.get_by_label('Jump to page', exact=True)).to_have_value('363')
                expect(opening).to_have_count(0)
                if completion == 'error':
                    page.unroute('**/volume-xiii-opening.mp4')

            page.get_by_role('button', name='Library').click()
            page.emulate_media(reduced_motion='reduce')
            volume_xiii.click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('363')
            expect(opening).to_have_count(0)
            page.goto(reader_url('xiii-r',1), wait_until='domcontentloaded')
            page.emulate_media(reduced_motion='no-preference')
            volume_xiii.click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('363')
            expect(opening).to_have_count(0)
            page.emulate_media(reduced_motion='reduce')
            checked(f'{name}: intentional XIII opener; muted inline playback, skip/Escape/end/error, direct/resume/retired/reduced-motion bypass and page 363 readback')


            for retired in ['f','g','legacy','xiii','xiii-r','xiv','chorus','unknown']:
                page.goto(reader_url(retired,34,'&from=world'), wait_until='domcontentloaded')
                expect(page.get_by_role('status').filter(has_text='That older edition is no longer listed.')).to_be_visible()
                query = parse_qs(urlsplit(page.url).fragment.split('?',1)[1])
                assert query == {'retired': ['1'], 'from': ['world']}, query
                expect(page.locator('.comic-mast a').first).to_have_attribute('href', '#/k/terminal')
                expect(page.locator('.comic-page-image')).to_have_count(0)
            page.goto(BASE + '#/comic?page=34', wait_until='domcontentloaded')
            expect(page).to_have_url(re.compile(r'retired=1$'))
            checked(f'{name}: unmapped links recover the current shelf without substituting a page number')

            page.goto(reader_url('ixiv',1), wait_until='domcontentloaded')
            page_image(page)
            expect(page.get_by_role('button', name='Previous page', exact=True)).to_be_disabled()
            expect(page.get_by_label('Choose book', exact=True)).to_have_count(0)
            page.get_by_role('button', name='Next page', exact=True).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('2')
            page.get_by_role('button', name='Previous page', exact=True).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('1')
            if name == 'mobile-touch':
                expect(page.get_by_label('Jump to scene', exact=True)).to_be_hidden()
                open_jump(page)
                expect(page.get_by_label('Jump to scene', exact=True)).to_be_visible()
                trigger = page.get_by_role('button', name='Jump', exact=True)
                page.get_by_label('Jump to scene', exact=True).focus()
                page.keyboard.press('Escape')
                expect(trigger).to_be_focused()
                expect(trigger).to_have_attribute('aria-expanded', 'false')
            open_jump(page)
            page.get_by_label('Jump to scene', exact=True).select_option(str(book['scenes'][1]['page']))
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value(str(book['scenes'][1]['page']))
            if name == 'mobile-touch':
                expect(page.get_by_role('button', name='Jump', exact=True)).to_have_attribute('aria-expanded', 'false')
            open_jump(page)
            page.get_by_label('Jump to volume').select_option('415')
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('415')
            page.goto(reader_url('ixiv',552), wait_until='domcontentloaded')
            page_image(page)
            expect(page.get_by_role('button', name='Next page', exact=True)).to_be_disabled()
            expect(page.locator('.comic-current-continue')).to_have_count(0)
            page.goto(reader_url(), wait_until='domcontentloaded')
            page.get_by_role('button', name='Resume · p. 552', exact=False).click()
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('552')
            checked(f'{name}: valid deep links, controls, terminal coda and exact last-page resume')

            migration = json.loads((ROOT / 'src/data/comic-bookmark-migrations.json').read_text())['ixiv']
            for prior in [migration] + migration.get('legacy', []):
                old_page = '343'
                expected_page = prior['pages'][old_page]
                page.evaluate("""([migration, revision, oldPage]) => {
                  for (const source of [migration, ...(migration.legacy ?? [])]) {
                    localStorage.removeItem(`techops-hero:ixiv:${source.fromRevision}:page`);
                  }
                  localStorage.removeItem(`techops-hero:ixiv:${migration.toRevision}:page`);
                  localStorage.setItem(`techops-hero:ixiv:${revision}:page`, oldPage);
                }""", [migration, prior['fromRevision'], old_page])
                page.goto(reader_url(), wait_until='domcontentloaded')
                page.get_by_role('button', name=f'Resume · p. {expected_page}', exact=False).click()
                expect(page.get_by_label('Jump to page', exact=True)).to_have_value(str(expected_page))
                page_image(page)
            checked(f'{name}: all reviewed same-book bookmark migrations preserved')

            page.goto(reader_url('ixiv',12), wait_until='domcontentloaded')
            page_image(page)
            page.get_by_role('button', name='Enlarge', exact=False).click()
            expect(page.locator('.comic-stage')).to_have_class(re.compile('is-enlarged'))
            page.get_by_role('button', name='Fit page', exact=False).click()
            if name == 'mobile-touch':
                swipe(page)
            else:
                page.locator('body').click(position={'x':2,'y':2})
                page.keyboard.press('ArrowRight')
            expect(page.get_by_label('Jump to page', exact=True)).to_have_value('13')
            checked(f'{name}: zoom and swipe/keyboard controls')
            if name == 'mobile-touch':
                page.set_viewport_size({'width': 844, 'height': 390})
                expect(page.locator('.comic-stage')).to_have_class(re.compile('is-enlarged'))
                image = page_image(page)
                stage_width = page.locator('.comic-stage').bounding_box()['width']
                assert image.bounding_box()['width'] >= min(stage_width, 900) * 0.95
                page.get_by_role('button', name='Fit page', exact=False).click()
                expect(page.locator('.comic-stage')).not_to_have_class(re.compile('is-enlarged'))
                page.set_viewport_size(settings['viewport'])
                expect(page.locator('.comic-stage')).not_to_have_class(re.compile('is-enlarged'))
                checked(f'{name}: landscape begins at reading width and returns to portrait fit')

            media = book['imageBase'] + '008.webp'
            page.route(media + '*', lambda route: route.abort())
            page.goto(reader_url('ixiv',8), wait_until='domcontentloaded')
            expect(page.get_by_role('alert')).to_contain_text('This page could not load.', timeout=60000)
            page.unroute(media + '*')
            page.get_by_role('button', name='Retry page', exact=True).click()
            expect(page_image(page)).to_have_attribute('src', media + '?retry=1')
            checked(f'{name}: pinned page failure offers retry and exact current PDF')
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
