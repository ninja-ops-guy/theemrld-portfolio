"""Actual built-site route qualification using an isolated browser and silent media fixtures.
No third-party media, real account, personal save, audible output or physical-device claim.
The prior SPA music iframe is a real same-origin document; the fixture uses an actual
HTMLAudioElement, while the production SoundCloud widget interface is intercepted.
"""
from __future__ import annotations
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("MUSIC_VIDEO_BASE_URL", "http://127.0.0.1:4173/")
ORIGIN = urlsplit(BASE).netloc
assert urlsplit(BASE).scheme == "http" and ORIGIN == "127.0.0.1:4173", "loopback only"
FIXTURE = Path(os.environ["MUSIC_VIDEO_FIXTURE"]).read_bytes()
OUT = Path(os.environ.get("MUSIC_VIDEO_QA_DIR", "qa/music-video-library"))
OUT.mkdir(parents=True, exist_ok=True)
assert FIXTURE and len(FIXTURE) < 2_000_000
results = []
INIT = """
(() => {
  const id = crypto.randomUUID();
  window.__mvDocument = id;
  const log = (kind, data={}) => {
    const key = 'music-video-qa-ledger';
    const rows = JSON.parse(sessionStorage.getItem(key) || '[]');
    rows.push({id, kind, path: location.pathname, ...data});
    sessionStorage.setItem(key, JSON.stringify(rows));
  };
  if (window === window.top) {
    log('top-load');
    addEventListener('pagehide', e => log('top-pagehide', {persisted:e.persisted}));
    addEventListener('pageshow', e => log('top-pageshow', {persisted:e.persisted}));
    document.addEventListener('play', e => {
      if(e.target instanceof HTMLVideoElement &&
         e.target.getAttribute('src')?.includes('despair-nights-dried.mp4')) log('trailer-play');
    }, true);
    document.addEventListener('playing', e => {
      if(e.target instanceof HTMLVideoElement &&
         e.target.getAttribute('src')?.includes('despair-nights-dried.mp4'))
        log('trailer-playing', {paused:e.target.paused, muted:e.target.muted});
    }, true);
    document.addEventListener('pause', e => {
      if(e.target instanceof HTMLVideoElement &&
         e.target.getAttribute('src')?.includes('despair-nights-dried.mp4')) log('trailer-pause');
    }, true);
  }
  if (window === window.top || !location.pathname.endsWith('/k-world/index.html')) return;
  const handlers = new Map();
  let url = '', started = false;
  const audio = document.createElement('audio');
  audio.src = new URL('../music-videos/qa-silent-fixture.mp4', location.href).href;
  audio.preload = 'none';
  audio.volume = 0;
  window.__mvFixtureAudio = audio;
  const send = (name, data={}) => handlers.get(name)?.(data);
  audio.addEventListener('play', () => log('terminal-play'));
  audio.addEventListener('playing', () => {
    log('terminal-playing', {paused:audio.paused, time:audio.currentTime});
    if (!started) { started = true; send('PLAY', {currentPosition:audio.currentTime*1000}); }
  });
  audio.addEventListener('pause', () => {
    started = false; log('terminal-pause');
    send('PAUSE', {currentPosition:audio.currentTime*1000});
  });
  addEventListener('pagehide', e => log('terminal-pagehide',{paused:audio.paused,persisted:e.persisted}));
  const widget = {
    bind(name, handler) {
      handlers.set(name, handler);
      if(name === 'READY') setTimeout(() => send(name), 0);
    },
    unbind(name) { handlers.delete(name); },
    getSounds(callback) { callback([]); },
    load(track, options) {
      url = track; audio.pause(); audio.currentTime = 0;
      started = false; options.callback();
      if(options.auto_play) widget.play();
    },
    play() { void audio.play().catch(error => log('terminal-play-error',{message:String(error)})); },
    pause() { audio.pause(); if (!started) send('PAUSE',{currentPosition:audio.currentTime*1000}); },
    getCurrentSound(callback) { callback({permalink_url:url,duration:12000}); },
    getDuration(callback) { callback(12000); },
    getPosition(callback) { callback(audio.currentTime*1000); },
    isPaused(callback) { callback(audio.paused); },
    setVolume() {}, seekTo(ms) { audio.currentTime = ms/1000; send('SEEK',{currentPosition:ms}); },
  };
  window.SC = { Widget: Object.assign(() => widget, {
    Events:Object.fromEntries(['READY','PLAY','PAUSE','PLAY_PROGRESS','SEEK','FINISH','ERROR'].map(n=>[n,n])),
  }) };
})();
"""

def ledger(page):
    return page.evaluate("JSON.parse(sessionStorage.getItem('music-video-qa-ledger') || '[]')")

def starts(rows, kind):
    return sum(row["kind"] == kind for row in rows)

def active_terminal(page):
    frames = page.locator("iframe.k-session-frame")
    if not frames.count():
        return False
    return frames.first.evaluate("""f => {
       const a=f.contentWindow?.__mvFixtureAudio;
       return !!a && !a.paused && !a.ended;
    }""")

def authorize_routes(context):
    requests = []
    def handle(route):
        u = urlsplit(route.request.url)
        if u.netloc == "w.soundcloud.com":
            requests.append("blocked-provider-fixture")
            route.fulfill(status=200, content_type="text/html", body="")
            return
        if u.scheme != "http" or u.netloc != ORIGIN:
            requests.append("blocked-external")
            route.abort()
            return
        if u.path in ("/terminal-media/despair-nights-dried.mp4", "/music-videos/qa-silent-fixture.mp4"):
            requests.append("silent-fixture")
            # Full same-origin synthetic file. For native seeking, handle byte-range explicitly.
            raw = route.request.headers.get("range")
            head = {"Accept-Ranges": "bytes"}
            if raw:
                m = re.fullmatch(r"bytes=(\d+)-(\d*)", raw)
                if not m:
                    route.fulfill(status=416, headers={"Content-Range": f"bytes */{len(FIXTURE)}"})
                    return
                first = int(m.group(1)); last = min(int(m.group(2) or len(FIXTURE)-1), len(FIXTURE)-1)
                if first > last:
                    route.fulfill(status=416, headers={"Content-Range": f"bytes */{len(FIXTURE)}"})
                    return
                head["Content-Range"] = f"bytes {first}-{last}/{len(FIXTURE)}"
                route.fulfill(status=206, content_type="video/mp4", headers=head, body=FIXTURE[first:last+1])
            else:
                route.fulfill(status=200, content_type="video/mp4", headers=head, body=FIXTURE)
            return
        # No other media-file bytes are needed, even from the same origin.
        if re.search(r"\.(mp3|wav|ogg|m4a|aac|mp4|webm)$", u.path, re.I):
            requests.append("blocked-other-media")
            route.abort()
            return
        route.continue_()
    context.route("**/*", handle)
    return requests

def check(browser, label, mobile=False):
    ctx = browser.new_context(viewport={"width":390,"height":844} if mobile else {"width":1280,"height":900},
                              is_mobile=mobile,has_touch=mobile,reduced_motion="reduce",service_workers="block")
    requests = authorize_routes(ctx)
    ctx.add_init_script(INIT)
    page = ctx.new_page()
    result = {"scenario":label,"status":"HOLD","media":"generated silent same-origin fixture; not audible/physical acceptance"}
    try:
        page.goto(BASE+"#/terminal", wait_until="domcontentloaded",timeout=90000)
        target = page.locator(".kt-track-item",has_text="Ghost town").first
        expect(target).to_be_visible(timeout=30000)
        target.click()
        page.wait_for_function("""() => {
          const a=document.querySelector('iframe.k-session-frame')?.contentWindow?.__mvFixtureAudio;
          return a && !a.paused && a.currentTime > 0;
        }""",timeout=15000)
        terminal_doc = page.evaluate("window.__mvDocument")
        terminal_start = starts(ledger(page),"terminal-play")
        assert terminal_start == 1 and active_terminal(page),"initial terminal fixture did not start exactly once"
        link = page.get_by_role("link",name="[MUSIC VIDEOS]",exact=True)
        expect(link).to_be_visible()
        link.click()
        page.wait_for_url(BASE+"music-videos/",timeout=30000)
        expect(page.get_by_role("heading",name="Music videos.")).to_be_visible()
        expect(page.locator('.brand')).to_contain_text('TECHOPS HERO')
        expect(page.get_by_role('link',name='Play the game',exact=True)).to_be_visible()
        video = page.locator("#film-list video")
        expect(video).to_have_count(1)
        catalogue_doc = page.evaluate("window.__mvDocument")
        assert catalogue_doc != terminal_doc,"not a distinct document"
        assert page.locator("iframe.k-session-frame").count()==0,"terminal iframe leaked"
        assert video.evaluate("v=>v.paused"),"trailer autoplayed"
        assert starts(ledger(page),"terminal-play")==terminal_start
        assert any(r["kind"]=="top-pagehide" and r["id"]==terminal_doc for r in ledger(page)), "prior top document did not pagehide"
        # Actual accessible page controls, backed by native media APIs; no test-side play/mutate.
        assert video.evaluate('v=>v.controls && v.muted')
        play=page.get_by_role('button',name='Play video',exact=True)
        expect(play).to_be_visible();play.click()
        page.wait_for_function("""() => {
          const v=document.querySelector('#film-list video');
          return v && !v.paused && v.currentTime > 0;
        }""",timeout=12000)
        assert starts(ledger(page),"trailer-play")==1,"unexpected trailer starts"
        assert page.locator("iframe.k-session-frame").count()==0
        assert starts(ledger(page),"terminal-play")==terminal_start
        expect(page.get_by_role('button',name='Pause video',exact=True)).to_be_visible()
        page.get_by_role('button',name='Unmute video',exact=True).click()
        page.wait_for_function("!document.querySelector('#film-list video').muted",timeout=3000)
        expect(page.get_by_role('button',name='Mute video',exact=True)).to_be_visible()
        assert not video.evaluate("v=>v.paused")
        page.get_by_role('button',name='Mute video',exact=True).click()
        page.wait_for_function("document.querySelector('#film-list video').muted",timeout=3000)
        expect(page.get_by_role('button',name='Unmute video',exact=True)).to_be_visible()
        page.get_by_role('button',name='Unmute video',exact=True).click()
        page.wait_for_function("!document.querySelector('#film-list video').muted",timeout=3000)
        pause=page.get_by_role('button',name='Pause video',exact=True)
        pause.click()
        page.wait_for_function("document.querySelector('#film-list video').paused",timeout=3000)
        expect(page.get_by_role('button',name='Play video',exact=True)).to_be_visible()
        assert starts(ledger(page),"trailer-play")==1,"pause unexpectedly restarted trailer"
        page.get_by_role('button',name='Play video',exact=True).click()
        page.wait_for_function("""() => {
          const v=document.querySelector('#film-list video');
          return v && !v.paused && v.currentTime > 0;
        }""",timeout=12000)
        assert starts(ledger(page),"trailer-play")==2,"deliberate second trailer playback not exactly once"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),"catalogue overflow"
        page.go_back(wait_until="domcontentloaded",timeout=30000)
        page.wait_for_url(BASE+"#/terminal",timeout=30000)
        expect(page.locator(".kt-launch")).to_be_visible(timeout=30000)
        returned_doc = page.evaluate("window.__mvDocument")
        rows = ledger(page)
        assert any(r["kind"]=="top-pagehide" and r["id"]==catalogue_doc for r in rows),"catalogue did not leave active document"
        assert page.locator("#film-list video").count()==0,"trailer document leaked"
        page.wait_for_timeout(1200)
        assert not active_terminal(page),"terminal auto-resumed after Back"
        assert starts(ledger(page),"terminal-play")==terminal_start,"unexpected automatic terminal start"
        # Preserve an intentional user action; if a fresh document has no Resume control,
        # the same track is deliberately reselected and is labeled a restart, not offset continuity.
        launch = page.locator(".kt-launch button")
        if launch.inner_text().strip().lower()=="resume":
            launch.click(); result["return_action"]="resume"
        else:
            page.locator(".kt-track-item",has_text="Ghost town").first.click()
            result["return_action"]="explicit same-track restart; position continuity not asserted"
        page.wait_for_function("""() => {
          const a=document.querySelector('iframe.k-session-frame')?.contentWindow?.__mvFixtureAudio;
          return a && !a.paused && a.currentTime > 0;
        }""",timeout=15000)
        rows=ledger(page)
        assert starts(rows,"terminal-play")==terminal_start+1,"intentional return did not create exactly one terminal start"
        assert starts(rows,"trailer-play")==2,"trailer restarted on Back"
        assert page.locator("#film-list video").count()==0
        assert requests.count("silent-fixture")>=2,"native media fixture was not requested"
        result.update(status="PASS",documents={"terminal":terminal_doc,"catalogue":catalogue_doc,"returned":returned_doc},
                      event_ledger=rows, routed_request_counts={k:requests.count(k) for k in set(requests)})
    except Exception as exc:
        result["error"]=str(exc)
        try: result["event_ledger"]=ledger(page)
        except Exception: pass
        raise
    finally:
        results.append(result)
        ctx.close()

try:
    failures=[]
    with sync_playwright() as pw:
        with pw.chromium.launch(headless=True) as browser:
            for name,mobile in (("desktop-warm-session",False),("portrait-warm-session",True)):
                try:
                    check(browser,name,mobile)
                except Exception as error:
                    failures.append(f"{name}: {error}")
    if failures:
        raise AssertionError("; ".join(failures))
finally:
    (OUT/"receipt.json").write_text(json.dumps({
        "scope":"Actual built-site browser/fixture events; synthetic silent media, no external playback or physical/audible claim",
        "checks":results,
    },indent=2)+"\n",encoding="utf-8")
