"""Actual built-site route qualification using an isolated browser and silent media fixtures.
No third-party media, real account, personal save, audible output or physical-device claim.
The prior SPA music iframe is a real same-origin document; the fixture uses an actual
HTMLAudioElement, while the production SoundCloud widget interface is intercepted.
"""
from __future__ import annotations
import base64
import hashlib
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("MUSIC_VIDEO_BASE_URL", "http://127.0.0.1:4173/")
ORIGIN = urlsplit(BASE).netloc
assert urlsplit(BASE).scheme == "http" and ORIGIN == "127.0.0.1:4173", "loopback only"
# Deterministic 12-second black/silent fixture created with local ffmpeg, no protected source.
# H.264 160x90 at 12 fps (144 frames); mono AAC 48 kHz, decoded PCM all zero.
# Embedded in this test only so hosted runners need no media encoder or download.
FIXTURE_SHA256 = '18d33adeca54fb3145ad5400daf3711eb144d03dda5dd1a1b3d1a1ed49c8a9b4'
FIXTURE_SIZE = 12197
FIXTURE_BASE64 = (
    'AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAABrHbW9vdgAAAGxtdmhkAAAAAAAAAAAA'
    'AAAAAAAD6AAALuAAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAA'
    'AABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAAC2F0cmFrAAAAXHRraGQAAAADAAAA'
    'AAAAAAAAAAABAAAAAAAALuAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAA'
    'AAAAAAAAAABAAAAAAKAAAABaAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAC7gAAAIAAABAAAA'
    'AArZbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAwAAACQABVxAAAAAAALWhkbHIAAAAAAAAAAHZp'
    'ZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAAKhG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAA'
    'ACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAACkRzdGJsAAAAwHN0c2QAAAAAAAAA'
    'AQAAALBhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAKAAWgBIAAAASAAAAAAAAAABFUxhdmM2'
    'MS4xOS4xMDEgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAANmF2Y0MBZAAK/+EAGWdkAAqs2UKN+TAR'
    'AAADAAEAAAMAGA8SJZYBAAZo6+PLIsD9+PgAAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAA'
    'B8cAAAAAAAAAGHN0dHMAAAAAAAAAAQAAAJAAAAQAAAAAFHN0c3MAAAAAAAAAAQAAAAEAAASIY3R0'
    'cwAAAAAAAACPAAAAAQAACAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQA'
    'AAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAAFAAAAAABAAAIAAAAAAEAAAAAAAAAAQAABAAA'
    'AAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAABAAAAAAAA'
    'AAEAAAQAAAAAAQAAFAAAAAABAAAIAAAAAAEAAAAAAAAAAQAABAAAAAABAAAUAAAAAAEAAAgAAAAA'
    'AQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAAFAAAAAAB'
    'AAAIAAAAAAEAAAAAAAAAAQAABAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEA'
    'ABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAAFAAAAAABAAAIAAAAAAEAAAAAAAAAAQAA'
    'BAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAABAAAA'
    'AAAAAAEAAAQAAAAAAQAAFAAAAAABAAAIAAAAAAEAAAAAAAAAAQAABAAAAAABAAAUAAAAAAEAAAgA'
    'AAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAAFAAA'
    'AAABAAAIAAAAAAEAAAAAAAAAAQAABAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAA'
    'AAEAABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAAFAAAAAABAAAIAAAAAAEAAAAAAAAA'
    'AQAABAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAAB'
    'AAAAAAAAAAEAAAQAAAAAAQAAFAAAAAABAAAIAAAAAAEAAAAAAAAAAQAABAAAAAABAAAUAAAAAAEA'
    'AAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAA'
    'FAAAAAABAAAIAAAAAAEAAAAAAAAAAQAABAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAE'
    'AAAAAAEAABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAAAQAAFAAAAAABAAAIAAAAAAEAAAAA'
    'AAAAAQAABAAAAAABAAAUAAAAAAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAA'
    'AAABAAAAAAAAAAEAAAQAAAAAAQAAFAAAAAABAAAIAAAAAAEAAAAAAAAAAQAABAAAAAABAAAUAAAA'
    'AAEAAAgAAAAAAQAAAAAAAAABAAAEAAAAAAEAABQAAAAAAQAACAAAAAABAAAAAAAAAAEAAAQAAAAA'
    'AQAAEAAAAAACAAAEAAAAAChzdHNjAAAAAAAAAAIAAAABAAAAAgAAAAEAAAACAAAAAQAAAAEAAAJU'
    'c3RzegAAAAAAAAAAAAAAkAAAAuUAAAAQAAAADQAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAAABYA'
    'AAAPAAAADQAAAA0AAAAWAAAADwAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAADQAA'
    'AA0AAAAWAAAADwAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAADQAAAA0AAAAWAAAA'
    'DwAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAADQAAAA0AAAAWAAAADwAAAA0AAAAN'
    'AAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAADQAAAA0AAAAWAAAADwAAAA0AAAANAAAAFgAAAA8A'
    'AAANAAAADQAAABYAAAAPAAAADQAAAA0AAAAWAAAADwAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAA'
    'ABYAAAAPAAAADQAAAA0AAAAWAAAADwAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAA'
    'DQAAAA0AAAAWAAAADwAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAADQAAAA0AAAAW'
    'AAAADwAAAA0AAAANAAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAADQAAAA0AAAAWAAAADwAAAA0A'
    'AAANAAAAFgAAAA8AAAANAAAADQAAABYAAAAPAAAADQAAAA0AAAAWAAAADwAAAA0AAAANAAAAFgAA'
    'AA8AAAANAAAADQAAABUAAAAPAAAADQAAAkxzdGNvAAAAAAAAAI8AABr3AAAeAQAAHh4AAB47AAAe'
    'WAAAHn4AAB6dAAAeugAAHtcAAB79AAAfHAAAHzkAAB9SAAAfeAAAH5cAAB+0AAAf0QAAH/cAACAW'
    'AAAgMwAAIFAAACB2AAAglQAAIK4AACDLAAAg8QAAIRAAACEtAAAhSgAAIXAAACGPAAAhrAAAIckA'
    'ACHrAAAiCgAAIicAACJEAAAiagAAIokAACKmAAAiwwAAIukAACMIAAAjJQAAIz4AACNkAAAjgwAA'
    'I6AAACO9AAAj4wAAJAIAACQfAAAkPAAAJGIAACSBAAAkmgAAJLcAACTdAAAk/AAAJRkAACU2AAAl'
    'XAAAJXsAACWYAAAltQAAJdcAACX2AAAmJAAAJkEAACZnAAAmhgAAJqMAACbAAAAm5gAAJwUAACci'
    'AAAnOwAAJ2EAACeAAAAnnQAAJ7oAACfgAAAn/wAAKBwAACg5AAAoXwAAKH4AACiXAAAotAAAKNoA'
    'ACj5AAApFgAAKTMAAClZAAApeAAAKZUAACmyAAAp1AAAKfMAACoQAAAqLQAAKlMAACpyAAAqjwAA'
    'KqwAACrSAAAq8QAAKw4AACsnAAArTQAAK2wAACuJAAArpgAAK8wAACvrAAAsCAAALCUAACxLAAAs'
    'agAALIMAACygAAAsxgAALOUAAC0CAAAtHwAALUUAAC1kAAAtgQAALZ4AAC3AAAAt3wAALfwAAC4q'
    'AAAuUAAALm8AAC6MAAAuqQAALs8AAC7uAAAvCwAALyQAAC9JAAAvaAAADpF0cmFrAAAAXHRraGQA'
    'AAADAAAAAAAAAAAAAAACAAAAAAAALuAAAAAAAAAAAAAAAAEBAAAAAAEAAAAAAAAAAAAAAAAAAAAB'
    'AAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAC7gAAAE'
    'AAABAAAAAA4JbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAC7gAAIzgBVxAAAAAAALWhkbHIAAAAA'
    'AAAAAHNvdW4AAAAAAAAAAAAAAABTb3VuZEhhbmRsZXIAAAANtG1pbmYAAAAQc21oZAAAAAAAAAAA'
    'AAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAANeHN0YmwAAAB+c3RzZAAAAAAA'
    'AAABAAAAbm1wNGEAAAAAAAAAAQAAAAAAAAAAAAEAEAAAAAC7gAAAAAAANmVzZHMAAAAAA4CAgCUA'
    'AgAEgICAF0AVAAAAAAENiAAABf8FgICABRGIVuUABoCAgAECAAAAFGJ0cnQAAAAAAAENiAAABf8A'
    'AAAgc3R0cwAAAAAAAAACAAACMwAABAAAAAABAAACAAAAAWxzdHNjAAAAAAAAAB0AAAABAAAAAQAA'
    'AAEAAAACAAAABAAAAAEAAAAMAAAAAwAAAAEAAAANAAAABAAAAAEAAAAXAAAAAwAAAAEAAAAYAAAA'
    'BAAAAAEAAAAhAAAAAwAAAAEAAAAiAAAABAAAAAEAAAAsAAAAAwAAAAEAAAAtAAAABAAAAAEAAAA3'
    'AAAAAwAAAAEAAAA4AAAABAAAAAEAAABBAAAAAwAAAAEAAABCAAAABAAAAAEAAABMAAAAAwAAAAEA'
    'AABNAAAABAAAAAEAAABXAAAAAwAAAAEAAABYAAAABAAAAAEAAABhAAAAAwAAAAEAAABiAAAABAAA'
    'AAEAAABsAAAAAwAAAAEAAABtAAAABAAAAAEAAAB3AAAAAwAAAAEAAAB4AAAABAAAAAEAAACBAAAA'
    'AwAAAAEAAACCAAAABAAAAAEAAACMAAAAAwAAAAEAAACNAAAABAAAAAEAAACPAAAADAAAAAEAAAjk'
    'c3RzegAAAAAAAAAAAAACNAAAABUAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAVAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAE'
    'AAAABAAAAAQAAAAEAAAAFQAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQA'
    'AAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAA'
    'AAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAA'
    'BAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAkxzdGNv'
    'AAAAAAAAAI8AAB3sAAAeDgAAHisAAB5IAAAebgAAHo0AAB6qAAAexwAAHu0AAB8MAAAfKQAAH0YA'
    'AB9oAAAfhwAAH6QAAB/BAAAf5wAAIAYAACAjAAAgQAAAIGYAACCFAAAgogAAILsAACDhAAAhAAAA'
    'IR0AACE6AAAhYAAAIX8AACGcAAAhuQAAId8AACH6AAAiFwAAIjQAACJaAAAieQAAIpYAACKzAAAi'
    '2QAAIvgAACMVAAAjMgAAI1QAACNzAAAjkAAAI60AACPTAAAj8gAAJA8AACQsAAAkUgAAJHEAACSO'
    'AAAkpwAAJM0AACTsAAAlCQAAJSYAACVMAAAlawAAJYgAACWlAAAlywAAJeYAACYDAAAmMQAAJlcA'
    'ACZ2AAAmkwAAJrAAACbWAAAm9QAAJxIAACcvAAAnUQAAJ3AAACeNAAAnqgAAJ9AAACfvAAAoDAAA'
    'KCkAAChPAAAobgAAKIsAACikAAAoygAAKOkAACkGAAApIwAAKUkAACloAAAphQAAKaIAACnIAAAp'
    '4wAAKgAAACodAAAqQwAAKmIAACp/AAAqnAAAKsIAACrhAAAq/gAAKxsAACs9AAArXAAAK3kAACuW'
    'AAArvAAAK9sAACv4AAAsFQAALDsAACxaAAAsdwAALJAAACy2AAAs1QAALPIAAC0PAAAtNQAALVQA'
    'AC1xAAAtjgAALbQAAC3PAAAt7AAALgkAAC5AAAAuXwAALnwAAC6ZAAAuvwAALt4AAC77AAAvGAAA'
    'LzkAAC9YAAAvdQAAABpzZ3BkAQAAAHJvbGwAAAACAAAAAf//AAAAHHNiZ3AAAAAAcm9sbAAAAAEA'
    'AAI0AAAAAQAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAA'
    'AAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjEuNy4xMDMAAAAIZnJlZQAA'
    'FLZtZGF0AAACrgYF//+q3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NCByMzEwOCAzMWUx'
    'OWY5IC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyMyAtIGh0dHA6'
    'Ly93d3cudmlkZW9sYW4ub3JnL3gyNjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTEgcmVmPTMgZGVi'
    'bG9jaz0xOjA6MCBhbmFseXNlPTB4MzoweDExMyBtZT1oZXggc3VibWU9NyBwc3k9MSBwc3lfcmQ9'
    'MS4wMDowLjAwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MSA4'
    'eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNl'
    'dD0tMiB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAg'
    'ZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJh'
    'PTAgYmZyYW1lcz0zIGJfcHlyYW1pZD0yIGJfYWRhcHQ9MSBiX2JpYXM9MCBkaXJlY3Q9MSB3ZWln'
    'aHRiPTEgb3Blbl9nb3A9MCB3ZWlnaHRwPTIga2V5aW50PTI1MCBrZXlpbnRfbWluPTEyIHNjZW5l'
    'Y3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9NDAgcmM9Y3JmIG1idHJlZT0xIGNy'
    'Zj0yMy4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02OSBxcHN0ZXA9NCBpcF9yYXRpbz0xLjQw'
    'IGFxPTE6MS4wMACAAAAAL2WIhAAR//73iB8yy2+catdyEeetLq0fUO5GeDR4EqvVdZDeuneV1QVE'
    'ABrAjAiBAAAADEGaJGxBH/61KoAeMN4CAExhdmM2MS4xOS4xMDEAAjBADgAAAAlBnkJ4hv8AlIEB'
    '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'
)
FIXTURE = base64.b64decode(FIXTURE_BASE64, validate=True)
if len(FIXTURE) != FIXTURE_SIZE or hashlib.sha256(FIXTURE).hexdigest() != FIXTURE_SHA256:
    raise RuntimeError("synthetic media fixture identity mismatch")
OUT = Path(os.environ.get("MUSIC_VIDEO_QA_DIR", "qa/music-video-library"))
OUT.mkdir(parents=True, exist_ok=True)
assert FIXTURE and len(FIXTURE) < 2_000_000
results = []
PASSCODE = bytes([79, 114, 112, 104, 101, 117, 115]).decode("ascii")
# Simple passcode is not a credential; never include entered text in evidence.
def redact_error(error):
    return str(error).replace(PASSCODE, "[redacted]")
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

# Exact selected verified review cuts plus existing trailer; use only silent synthetic fixtures.
REVIEW_ROWS = [
    ("erosion-r541","Erosion of the Self","R5.41"),
    ("idle-r5-exact-audio","Idle (Price of Pain)","R5 (interim)"),
    ("starstruck-blue-r918","Starstruck Blue","R9.18"),
    ("sense-of-direction-r5c","Sense of Direction","R5C"),
    ("worth-it-r61","Worth It","R6.1"),
    ("nostalgia-r4","Feeling Like Nostalgia","R4"),
    ("enough-time-r6","I Didn’t Have Enough Time","R6"),
    ("chariot-el-r2","The Chariot","El R2"),
    ("chariot-el-r1-promo","The Chariot — Promo","R1 Promo"),
    ("when-we-were-together-r22","When We Were Together","R22"),
    ("running-back-roads-r2","Running Back Roads","R2"),
    ("memory-palace-r88","Memory Palace","R8.8"),
    ("agamemnon-ionas-revenge-r46","Agamemnon — Iona’s Revenge","R46"),
]
CARD_COUNT = 1 + len(REVIEW_ROWS)
PREVIEW_PATHS = {
    '/terminal-media/despair-nights-dried-trailer-preview.mp4',
    *('/terminal-media/'+slug+'-preview.mp4' for slug,_,_ in REVIEW_ROWS),
}
VIDEO_PATHS = {
    "/terminal-media/despair-nights-dried.mp4",
    "/music-videos/qa-silent-fixture.mp4",
    *("/terminal-media/"+slug+".mp4" for slug,_,_ in REVIEW_ROWS),
}
POSTER_PATHS = {
    "/terminal-media/despair-nights-dried.webp",
    "/terminal-media/despair-nights-dried-cover.webp",
    *("/terminal-media/"+slug+".webp" for slug,_,_ in REVIEW_ROWS),
}

def film_card(page,title):
    return page.locator('#film-list article.film-card').filter(
        has=page.get_by_role('heading',name=title,exact=True))

def assert_all_screening_paused(page):
    videos=page.locator("#film-list video")
    expect(videos).to_have_count(CARD_COUNT)
    assert videos.evaluate_all("vs=>vs.every(v=>v.paused && v.controls && v.muted && v.preload==='none' && !v.autoplay)"),"unexpected video playback or attributes"
    assert videos.evaluate_all("vs=>vs.map(v=>v.getAttribute('src'))")==[
        "../terminal-media/despair-nights-dried.mp4",
        *("../terminal-media/"+slug+".mp4" for slug,_,_ in REVIEW_ROWS),
    ]
    assert videos.evaluate_all("vs=>vs.map(v=>v.getAttribute('poster'))")==[
        "../terminal-media/despair-nights-dried.webp",
        *("../terminal-media/"+slug+".webp" for slug,_,_ in REVIEW_ROWS),
    ]
    expect(page.locator("#film-list .film-meta .tag.review")).to_have_count(len(REVIEW_ROWS))
    for slug,title,revision in REVIEW_ROWS:
        card=film_card(page,title)
        expect(card).to_have_count(1)
        expect(card.locator('.tag.review')).to_contain_text(revision)
        expect(card.get_by_role('link',name='Explore the published comic',exact=False)).to_have_attribute('href','../#/comic')
    assert page.locator('#film-list').get_by_text('Story order',exact=False).count()==0
    assert page.locator('#film-list').get_by_text('under-construction',exact=False).count()==len(REVIEW_ROWS)

def authorize_routes(context, fixture_previews=False):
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
        if u.path == "/music-videos/catalog.mjs":
            requests.append("screening-catalogue")
            if fixture_previews:
                # Dedicated synthetic gallery exercise: retain the actual catalogue data and
                # validation functions, adding silent local fixture bindings to screening rows.
                response=route.fetch()
                assert response.ok
                body=response.text()
                body=body.replace('export const SCREENING_FILMS','const ORIGINAL_SCREENING_FILMS',1)
                # Original validation functions receive exported fixture rows. Each route
                # still serves only the original synthetic silent fixture.
                body+='\nexport const SCREENING_FILMS = ORIGINAL_SCREENING_FILMS.map((f,i)=>i===0 ? {...Object.fromEntries(Object.entries(f).filter(([k])=>!k.startsWith("preview")))} : {...f,preview:"../terminal-media/"+f.id+"-preview.mp4",previewBytes:12197,previewSha256:"'+FIXTURE_SHA256+'"});\n'
                route.fulfill(status=200,content_type="text/javascript",body=body)
                return
        # Distinguish screening-room requests from the home page's existing artwork.
        if u.path in POSTER_PATHS:
            if urlsplit(route.request.frame.url).path == "/music-videos/":
                requests.append("screening-poster")
            # Local transparent synthetic pixel; no actual poster retrieval.
            route.fulfill(status=200,content_type="image/png",body=base64.b64decode(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aVd8AAAAASUVORK5CYII="))
            return
        if u.path in VIDEO_PATHS or u.path in PREVIEW_PATHS:
            if urlsplit(route.request.frame.url).path == "/music-videos/":
                requests.append("screening-preview" if u.path in PREVIEW_PATHS else "screening-media")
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
        # A mistakenly mounted terminal-media URL is a locked-room request violation too.
        if u.path.startswith("/terminal-media/") and urlsplit(route.request.frame.url).path=="/music-videos/":
            requests.append("unexpected-screening-asset")
            route.abort()
            return
        # No other media-file bytes are needed, even from the same origin.
        if re.search(r"\.(mp3|wav|ogg|m4a|aac|mp4|webm)$", u.path, re.I):
            requests.append("blocked-other-media")
            route.abort()
            return
        route.continue_()
    context.route("**/*", handle)
    return requests

def assert_screening_locked(page, requests, before):
    expect(page.get_by_role("heading",name="Enter screening room",exact=True)).to_be_visible()
    expect(page.locator("#screening-content")).to_be_hidden()
    expect(page.locator("#film-list video, #film-list source, #film-list iframe")).to_have_count(0)
    assert page.evaluate("!!document.querySelector('#screening-passcode') && !document.querySelector('video[src],audio[src],iframe[src]')"), "media element leaked"
    observed = [r for r in requests[before:] if r in ("screening-catalogue","screening-poster","screening-media","screening-preview","unexpected-screening-asset")]
    assert observed == [], "catalogue or media requested while locked"

def unlock_screening(page, list_view=True):
    field = page.get_by_label("Screening passcode",exact=True)
    expect(field).to_be_enabled()
    field.fill(PASSCODE)
    field.press("Enter")
    expect(page.get_by_role("heading",name="Screening library",exact=True)).to_be_visible()
    expect(page.locator('#view-gallery')).to_have_attribute('aria-pressed','true')
    expect(page.locator('#film-list .gallery-card')).to_have_count(CARD_COUNT)
    if list_view:
        page.locator('#view-list').click()
        assert_all_screening_paused(page)
        page.locator('#release-heading').focus()
    assert page.evaluate("document.querySelector('#screening-passcode').value === ''"),"passcode retained in input"

def check_screening(browser, label, mobile=False, storage_blocked=False):
    ctx = browser.new_context(viewport={"width":390,"height":844} if mobile else {"width":1280,"height":900},
                              is_mobile=mobile,has_touch=mobile,reduced_motion="reduce",service_workers="block")
    requests = authorize_routes(ctx)
    if storage_blocked:
        ctx.add_init_script("""Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('Blocked for QA','SecurityError')}})""")
    page=ctx.new_page()
    result={"scenario":label,"status":"HOLD","media":"local generated silent fixture only"}
    try:
        page.goto(BASE+"music-videos/",wait_until="networkidle",timeout=30000)
        expect(page.get_by_role("heading",name="Music videos.",exact=True)).to_be_visible()
        expect(page.get_by_text("UNDER CONSTRUCTION",exact=False).first).to_be_visible()
        expect(page.locator(".flight-boot")).to_be_hidden()
        expect(page.locator('meta[name="robots"]')).to_have_attribute("content","noindex,nofollow,noarchive")
        assert_screening_locked(page,requests,0)
        field=page.get_by_label("Screening passcode",exact=True)
        expect(field).to_be_enabled()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),"locked viewport overflow"
        assert field.get_attribute("name") is None,"passcode input has a form transmission field"
        # Failed submission leaves focus at the password field, no media/catalogue request.
        field.fill("wrong")
        field.press("Enter")
        expect(page.get_by_text("Passcode not accepted. Please try again.",exact=True)).to_be_visible()
        assert_screening_locked(page,requests,0)
        expect(field).to_be_focused()
        expect(field).to_have_attribute("aria-invalid","true")
        assert field.input_value()=='' and urlsplit(page.url).query==''
        page.screenshot(path=str(OUT/(label+"-locked.png")),full_page=True)
        unlock_screening(page)
        expect(page.get_by_role("heading",name="Screening library",exact=True)).to_be_focused()
        assert "screening-catalogue" in requests,"catalogue did not load after unlock"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),"unlocked viewport overflow"
        page.screenshot(path=str(OUT/(label+"-unlocked.png")),full_page=True)
        if mobile:
            for control in [page.get_by_role("button",name="[LOCK ROOM]",exact=True),film_card(page,REVIEW_ROWS[0][1]).get_by_role("button",name="Play video",exact=True)]:
                assert control.bounding_box()["height"]>=44
        if not storage_blocked:
            page.reload(wait_until="domcontentloaded",timeout=30000)
            expect(page.get_by_role("heading",name="Screening library",exact=True)).to_be_visible()
            expect(page.locator('#view-gallery')).to_have_attribute('aria-pressed','true')
            page.locator('#view-list').click()
            assert_all_screening_paused(page)
        else:
            before=len(requests)
            page.reload(wait_until="networkidle",timeout=30000)
            assert_screening_locked(page,requests,before)
            unlock_screening(page)
        # Normal controls must allow one active film at a time. Exercise two different approved
        # review-card entries with silent synthetic media, then relock while the second plays.
        first=film_card(page,REVIEW_ROWS[0][1])
        second=film_card(page,REVIEW_ROWS[-1][1])
        first.get_by_role("button",name="Play video",exact=True).click()
        page.wait_for_function("""() => {
          const a=document.querySelectorAll('#film-list video');
          return a.length>1 && !a[1].paused && a[1].currentTime>0 &&
            Array.from(a).filter(v=>!v.paused).length===1;
        }""",timeout=12000)
        second.get_by_role("button",name="Play video",exact=True).click()
        page.wait_for_function("""() => {
          const a=document.querySelectorAll('#film-list video');
          return a.length>1 && a[1].paused && !a[a.length-1].paused && a[a.length-1].currentTime>0 &&
            Array.from(a).filter(v=>!v.paused).length===1;
        }""",timeout=12000)
        expect(first.get_by_role("button",name="Play video",exact=True)).to_be_visible()
        expect(second.get_by_role("button",name="Pause video",exact=True)).to_be_visible()
        # Preserve references to all scoped real players to prove removal, no test-side mutation.
        page.evaluate("window.__gateWitness=Array.from(document.querySelectorAll('#film-list video'))")
        page.get_by_role("button",name="[LOCK ROOM]",exact=True).click()
        page.wait_for_function("(count)=>window.__gateWitness.length===count && window.__gateWitness.every(v=>v.paused && !v.hasAttribute('src') && !v.hasAttribute('poster') && !v.isConnected)",arg=CARD_COUNT)
        expect(field).to_be_focused()
        before=len(requests)
        page.wait_for_timeout(300)
        assert_screening_locked(page,requests,before)
        page.reload(wait_until="networkidle",timeout=30000)
        assert_screening_locked(page,requests,before)
        result.update(status="PASS", storage="blocked document-only fallback" if storage_blocked else "session only",
                      routed_request_counts={k:requests.count(k) for k in set(requests)},
                      checks=["no locked catalogue/media traffic","wrong passcode stays locked",f"correct passcode opens gallery, list has {CARD_COUNT} paused players","session reload or blocked-storage fallback",f"two ordinary plays pause the first, only one active; relock detaches all {CARD_COUNT}","cold reload remains locked","no viewport overflow"])
    except Exception as exc:
        result["error"]=redact_error(exc)
        raise RuntimeError(redact_error(exc)) from None
    finally:
        results.append(result)
        ctx.close()

def check_gallery(browser,label,mobile=False,reduced=False):
    ctx=browser.new_context(viewport={"width":390,"height":844} if mobile else {"width":1280,"height":900},
                            is_mobile=mobile,has_touch=mobile,reduced_motion="reduce" if reduced else "no-preference",
                            service_workers="block")
    requests=authorize_routes(ctx,fixture_previews=True)
    page=ctx.new_page()
    result={"scenario":label,"status":"HOLD","media":"silent synthetic gallery fixture; actual full film not requested until manual play"}
    try:
        page.goto(BASE+"music-videos/",wait_until="networkidle",timeout=30000)
        assert_screening_locked(page,requests,0)
        unlock_screening(page,list_view=False)
        cards=page.locator('#film-list .gallery-card')
        expect(cards).to_have_count(CARD_COUNT)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert cards.nth(1).locator('video').count()==0,"missing preview did not fall back to poster"
        assert not page.locator('#film-list .film-card video').count()
        assert not [r for r in requests if r=="screening-media"]
        # Pick a known preview-backed card and scroll using the standard browser viewport.
        previewCard=cards.nth(2)
        previewCard.scroll_into_view_if_needed()
        if reduced:
            page.wait_for_timeout(500)
            assert page.locator('.gallery-frame video[src]').count()==0
            assert not [r for r in requests if r=="screening-preview"]
        else:
            page.wait_for_function("""() => Array.from(document.querySelectorAll('.gallery-frame video')).some(v=>v.hasAttribute('src') && !v.paused && v.currentTime>0 && v.loop && v.muted)""",timeout=12000)
            assert page.evaluate("""() => Array.from(document.querySelectorAll('.gallery-frame video[src]')).every(v=>v.muted && v.loop && !v.controls && !v.autoplay && v.getBoundingClientRect().bottom>0 && v.getBoundingClientRect().top<innerHeight)""")
            page.locator('#preview-toggle').click()
            assert page.locator('.gallery-frame video[src]').count()==0
            page.locator('#preview-toggle').click()
            previewCard.scroll_into_view_if_needed()
            page.wait_for_function("() => Array.from(document.querySelectorAll('.gallery-frame video')).some(v=>!v.paused && v.hasAttribute('src'))")
        # Normal keyboard/touch action opens the unchanged full-player list, without starting playback.
        page.evaluate("window.__galleryWitness=Array.from(document.querySelectorAll('.gallery-frame video'))")
        opening=previewCard.get_by_role('button')
        if mobile: opening.tap()
        else: opening.focus(); opening.press('Enter')
        expect(page.locator('#view-list')).to_have_attribute('aria-pressed','true')
        assert_all_screening_paused(page)
        assert page.evaluate("window.__galleryWitness.every(v=>v.paused && !v.hasAttribute('src') && !v.isConnected)")
        assert page.evaluate("document.activeElement.textContent==='Play video'")
        # Mode switch back clears all full sources and never starts a full song.
        page.evaluate("window.__listWitness=Array.from(document.querySelectorAll('#film-list video'))")
        page.locator('#view-gallery').click()
        assert page.evaluate("window.__listWitness.every(v=>v.paused && !v.hasAttribute('src') && !v.isConnected)")
        page.evaluate("window.__finalWitness=Array.from(document.querySelectorAll('.gallery-frame video'))")
        page.locator('#screening-lock').click()
        assert page.evaluate("window.__finalWitness.every(v=>v.paused && !v.hasAttribute('src') && !v.isConnected)")
        expect(page.locator('#film-list video')).to_have_count(0)
        result["status"]="PASS"
    except Exception as exc:
        result["error"]=redact_error(exc)
        raise RuntimeError(redact_error(exc)) from None
    finally:
        results.append(result)
        ctx.close()

def check_flight_boot(browser, label, mobile=False, dismiss=False):
    # Retain the actual desktop startup motion for the creator, not generated artwork.
    # The recording never opens the gate or plays anything: the route is isolated.
    recording_options = ({"record_video_dir": str(OUT/"flight-recordings"),
                          "record_video_size": {"width":1280,"height":800}}
                         if not mobile else {})
    ctx=browser.new_context(viewport={"width":390,"height":844} if mobile else {"width":1280,"height":800},
                            is_mobile=mobile,has_touch=mobile,reduced_motion="no-preference",service_workers="block",
                            **recording_options)
    requests=authorize_routes(ctx)
    page=ctx.new_page()
    recording = page.video
    result={"scenario":label,"status":"HOLD","media":"none requested"}
    try:
        page.goto(BASE+"music-videos/",wait_until="domcontentloaded",timeout=30000)
        boot=page.locator(".flight-boot")
        expect(boot).to_be_visible(timeout=1500)
        expect(boot).to_have_attribute("aria-hidden","true")
        assert boot.evaluate("el=>getComputedStyle(el).pointerEvents==='none'"),"boot intercepted normal controls"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),"boot viewport overflow"
        assert_screening_locked(page,requests,0)
        field=page.get_by_label("Screening passcode",exact=True)
        expect(field).to_be_enabled()
        if dismiss:
            # A genuine pointer/touch on the live field dismisses the decorative layer immediately.
            if mobile:
                field.tap()
            else:
                field.click()
        else:
            # Wait for the actual display animation to light the cockpit; capture one natural frame.
            page.wait_for_function("""() => {
              const e=document.querySelector('.flight-boot');
              const a=e?.getAnimations().find(x=>x.animationName==='flight-handoff');
              return a && a.currentTime>=1000 && a.currentTime<2100;
            }""",timeout=2300)
            page.screenshot(path=str(OUT/(label+"-lit.png")))
        expect(boot).to_be_hidden(timeout=3200)
        expect(field).to_be_enabled()
        assert_screening_locked(page,requests,0)
        assert not [r for r in requests if r in ("screening-media","screening-preview","screening-poster","screening-catalogue","blocked-external","blocked-other-media")]
        result.update(status="PASS",checks=["actual boot displayed","pointer-transparent and aria-hidden","dismissal or natural finite handoff","existing locked input remains usable","zero locked-media/provider request","viewport fits"])
    except Exception as exc:
        result["error"]=redact_error(exc)
        raise RuntimeError(redact_error(exc)) from None
    finally:
        # Carry the exact visible end state briefly, then close to flush the recording.
        if result["status"]=="PASS" and recording is not None:
            page.wait_for_timeout(400)
        results.append(result)
        ctx.close()
        if recording is not None:
            actual = Path(recording.path())
            assert actual.is_file() and actual.stat().st_size > 0, "startup recording missing"
            final = OUT/"desktop-flight-boot.webm"
            actual.replace(final)
            result["recording"] = {"file":final.name,"bytes":final.stat().st_size,
                                   "sha256":hashlib.sha256(final.read_bytes()).hexdigest()}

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
        assert_screening_locked(page,requests,0)
        unlock_screening(page)
        assert_all_screening_paused(page)
        trailer = film_card(page,"Despair Nights Dried")
        video = trailer.locator("video")
        expect(video).to_have_count(1)
        catalogue_doc = page.evaluate("window.__mvDocument")
        assert catalogue_doc != terminal_doc,"not a distinct document"
        assert page.locator("iframe.k-session-frame").count()==0,"terminal iframe leaked"
        assert video.evaluate("v=>v.paused"),"trailer autoplayed"
        assert starts(ledger(page),"terminal-play")==terminal_start
        assert any(r["kind"]=="top-pagehide" and r["id"]==terminal_doc for r in ledger(page)), "prior top document did not pagehide"
        # Actual accessible page controls, backed by native media APIs; no test-side play/mutate.
        assert video.evaluate('v=>v.controls && v.muted')
        play=trailer.get_by_role('button',name='Play video',exact=True)
        expect(play).to_be_visible();play.click()
        page.wait_for_function("""() => {
          const v=document.querySelector('#film-list video');
          return v && !v.paused && v.currentTime > 0;
        }""",timeout=12000)
        assert starts(ledger(page),"trailer-play")==1,"unexpected trailer starts"
        assert page.locator("iframe.k-session-frame").count()==0
        assert starts(ledger(page),"terminal-play")==terminal_start
        expect(trailer.get_by_role('button',name='Pause video',exact=True)).to_be_visible()
        trailer.get_by_role('button',name='Unmute video',exact=True).click()
        page.wait_for_function("!document.querySelector('#film-list video').muted",timeout=3000)
        expect(trailer.get_by_role('button',name='Mute video',exact=True)).to_be_visible()
        assert not video.evaluate("v=>v.paused")
        trailer.get_by_role('button',name='Mute video',exact=True).click()
        page.wait_for_function("document.querySelector('#film-list video').muted",timeout=3000)
        expect(trailer.get_by_role('button',name='Unmute video',exact=True)).to_be_visible()
        trailer.get_by_role('button',name='Unmute video',exact=True).click()
        page.wait_for_function("!document.querySelector('#film-list video').muted",timeout=3000)
        pause=trailer.get_by_role('button',name='Pause video',exact=True)
        pause.click()
        page.wait_for_function("document.querySelector('#film-list video').paused",timeout=3000)
        expect(trailer.get_by_role('button',name='Play video',exact=True)).to_be_visible()
        assert starts(ledger(page),"trailer-play")==1,"pause unexpectedly restarted trailer"
        # paused changes synchronously on play(), while native play events are queued.
        # The previous playback also left currentTime > 0; require fresh progress.
        paused_time = video.evaluate("v => v.currentTime")
        trailer.get_by_role('button',name='Play video',exact=True).click()
        page.wait_for_function("""pausedTime => {
          const v=document.querySelector('#film-list video');
          const rows=JSON.parse(sessionStorage.getItem('music-video-qa-ledger') || '[]');
          return v && !v.paused && v.currentTime > pausedTime &&
            rows.filter(r => r.kind==='trailer-play').length >= 2;
        }""",arg=paused_time,timeout=12000)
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
        result["error"]=redact_error(exc)
        try: result["event_ledger"]=ledger(page)
        except Exception: pass
        raise RuntimeError(redact_error(exc)) from None
    finally:
        results.append(result)
        ctx.close()

def main():
    try:
        failures=[]
        with sync_playwright() as pw:
            with pw.chromium.launch(headless=True) as browser:
                for name,mobile,dismiss in (("desktop-flight-boot",False,False),("portrait-flight-boot-dismiss",True,True)):
                    try:
                        check_flight_boot(browser,name,mobile,dismiss)
                    except Exception as error:
                        failures.append(f"{name}: {redact_error(error)}")
                for name,mobile,reduced in (("desktop-gallery",False,False),("portrait-gallery",True,False),("reduced-motion-gallery",False,True)):
                    try:
                        check_gallery(browser,name,mobile,reduced)
                    except Exception as error:
                        failures.append(f"{name}: {redact_error(error)}")
                for name,mobile,storage_blocked in (("desktop-screening-room",False,False),("portrait-screening-room",True,False),("blocked-storage-screening-room",False,True)):
                    try:
                        check_screening(browser,name,mobile,storage_blocked)
                    except Exception as error:
                        failures.append(f"{name}: {redact_error(error)}")
                for name,mobile in (("desktop-warm-session",False),("portrait-warm-session",True)):
                    try:
                        check(browser,name,mobile)
                    except Exception as error:
                        failures.append(f"{name}: {redact_error(error)}")
        if failures:
            raise AssertionError("; ".join(failures))
    finally:
        (OUT/"receipt.json").write_text(json.dumps({
            "scope":"Actual built-site browser/fixture events; synthetic silent media, no external playback or physical/audible claim",
            "checks":results,
        },indent=2)+"\n",encoding="utf-8")

if __name__ == "__main__":
    main()
