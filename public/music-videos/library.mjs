import {matchesPasscode, readGrant, writeGrant} from './gate.mjs';

const list = document.getElementById('film-list');
const count = document.getElementById('release-count');
const status = document.getElementById('screening-status');
const gate = document.getElementById('screening-gate');
const form = document.getElementById('screening-form');
const input = document.getElementById('screening-passcode');
const submit = document.getElementById('screening-submit');
const feedback = document.getElementById('gate-feedback');
const room = document.getElementById('screening-content');
const heading = document.getElementById('release-heading');
const lock = document.getElementById('screening-lock');

let unlocked = false;
let epoch = 0;
let mount = null;
const node = (tag, cls, contents) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (contents) e.textContent = contents;
  return e;
};
function pauseAll() {
  for (const video of list.querySelectorAll('video')) video.pause();
}
function clearPlayers() {
  for (const video of list.querySelectorAll('video')) {
    video.pause();
    video.removeAttribute('src');
    video.removeAttribute('poster');
    video.load();
  }
  list.replaceChildren();
}

function renderFilms(entries, formatRuntime) {
  const fragment = document.createDocumentFragment();
  for (const f of entries) {
    const article = node('article','film-card');
    const frame = node('div','video-frame');
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    video.muted = true;
    video.poster = f.poster;
    video.src = f.media;
    video.setAttribute('aria-label',`${f.title} — ${f.kind}`);
    const runtime = node('p','metadata',formatRuntime(f.runtimeSeconds));
    runtime.id = `runtime-${f.id}`;
    runtime.setAttribute('role','status');
    const controls = node('div','film-controls');
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label',`${f.title} playback controls`);
    const play = node('button','');
    const mute = node('button','');
    play.type = 'button';
    mute.type = 'button';
    for (const button of [play,mute]) button.setAttribute('aria-describedby', runtime.id);
    const sync = () => {
      play.textContent = video.paused ? 'Play video' : 'Pause video';
      mute.textContent = video.muted ? 'Unmute video' : 'Mute video';
    };
    play.addEventListener('click', () => {
      if (!unlocked || !video.isConnected) return;
      if (video.paused) void video.play().catch(() => {
        if (video.isConnected) runtime.textContent = 'Playback could not start. Try the player controls again.';
        sync();
      });
      else video.pause();
    });
    mute.addEventListener('click', () => {
      if (!unlocked || !video.isConnected) return;
      video.muted = !video.muted;
      sync();
    });
    video.addEventListener('play', () => {
      if (!unlocked || !video.isConnected) { video.pause(); return; }
      for (const other of list.querySelectorAll('video')) if (other !== video) other.pause();
    });
    for (const event of ['play','playing','pause','ended','volumechange','error']) video.addEventListener(event,sync);
    sync();
    controls.append(play,mute);
    video.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(video.duration) && video.duration>0) runtime.textContent=formatRuntime(video.duration);
    });
    video.addEventListener('error', () => {
      if (video.isConnected) runtime.textContent='Video unavailable. Please return to K Terminal and try again.';
    });
    frame.append(video);
    const meta = node('div','film-meta');
    meta.append(node('span','tag',f.kind.toUpperCase()));
    if (f.state === 'screening') {
      const tag = node('span','tag review',` REVIEW CUT / ${f.revision}`);
      meta.append(tag);
    }
    meta.append(node('h3','',f.title),runtime,controls,node('p','',f.description));
    if (f.chronology !== null) meta.append(node('p','metadata',`Story order ${f.chronology}`));
    if (f.comicHref) {
      const a = node('a','metadata',f.comicHref === '../#/comic' ? 'Explore the published comic →' : 'Read the related comic →');
      a.href = f.comicHref;
      meta.append(a);
    }
    article.append(frame,meta);
    fragment.append(article);
  }
  list.replaceChildren(fragment);
  count.textContent = `${String(entries.length).padStart(2,'0')} SCREENING ${entries.length===1?'ITEM':'ITEMS'}`;
  if (!entries.length) list.append(node('p','small','No films are currently available in this archive.'));
}
function lockRoom({persist=true,focus=false}={}) {
  ++epoch;
  unlocked = false;
  mount = null;
  // Hide and detach media before any further interaction.
  room.hidden = true;
  clearPlayers();
  gate.hidden = false;
  count.textContent = 'Loading archive';
  status.textContent = '[SCREENING ROOM LOCKED]';
  input.value = '';
  input.removeAttribute('aria-invalid');
  feedback.textContent = '';
  submit.disabled = false;
  if (persist) writeGrant(false);
  if (focus) input.focus();
}

function openRoom({focus=false}={}) {
  if (unlocked) return mount;
  unlocked = true;
  const thisEpoch = ++epoch;
  gate.hidden = true;
  room.hidden = false;
  status.textContent = '[SCREENING ROOM UNLOCKED]';
  count.textContent = 'Loading archive';
  if (focus) heading.focus();
  // No catalogue import, player creation, poster or video request while locked.
  mount = import('./catalog.mjs').then(({PUBLIC_FILMS,SCREENING_FILMS,screeningCatalogue,formatRuntime}) => {
    if (!unlocked || thisEpoch !== epoch) return;
    renderFilms(screeningCatalogue(PUBLIC_FILMS,SCREENING_FILMS), formatRuntime);
  }).catch(() => {
    if (!unlocked || thisEpoch !== epoch) return;
    count.textContent = 'Archive could not load. Lock the room and try again.';
  });
  return mount;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled || unlocked) return;
  submit.disabled = true;
  const entered = input.value;
  input.value = '';
  input.removeAttribute('aria-invalid');
  feedback.textContent = '';
  const thisEpoch = epoch;
  const accepted = await matchesPasscode(entered);
  if (thisEpoch !== epoch || unlocked) return;
  submit.disabled = false;
  if (!accepted) {
    feedback.textContent = 'Passcode not accepted. Please try again.';
    input.setAttribute('aria-invalid','true');
    input.focus();
    return;
  }
  // Storage is only a convenience marker. The room is not real private authentication.
  writeGrant(true);
  void openRoom({focus:true});
});
lock.addEventListener('click', () => lockRoom({focus:true}));
window.addEventListener('pagehide', pauseAll);
window.addEventListener('pageshow', () => {
  const stored = readGrant();
  if (stored === false && unlocked) lockRoom({persist:false});
  else if (stored === true && !unlocked) void openRoom();
  // A browser blocking storage allows an in-memory grant only until navigation/reload.
  pauseAll();
});

input.disabled = false;
submit.disabled = false;
if (readGrant() === true) void openRoom();
