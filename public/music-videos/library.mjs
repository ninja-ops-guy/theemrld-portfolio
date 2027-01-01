import {matchesPasscode, readGrant, writeGrant} from './gate.mjs';
import {previewBinding} from './preview.mjs';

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
const galleryButton = document.getElementById('view-gallery');
const listButton = document.getElementById('view-list');
const previewToggle = document.getElementById('preview-toggle');
const viewDescription = document.getElementById('view-description');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let selectedView = 'gallery', previewsPaused = false, entries = null, runtimeFormatter = null;
let observer = null;
const visiblePreviews = new Map();
let pageActive = true;
function stopPreview(video) {
  video.pause();
  video.classList.remove('preview-ready');
  if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load(); }
}
function refreshPreviews() {
  for (const [v,preview] of visiblePreviews) {
    if (!unlocked || selectedView!=='gallery' || previewsPaused || reduceMotion.matches ||
        document.hidden || !pageActive || !v.isConnected || !preview.visible || preview.failed) {
      stopPreview(v); continue;
    }
    if (v.getAttribute('src')!==preview.url) v.src=preview.url;
    if (v.paused) void v.play().catch(error => {
      // Ignore an intentional stop race; errors otherwise fall back to the poster.
      if (!v.isConnected || v.getAttribute('src')!==preview.url || error?.name==='AbortError') return;
      preview.failed=true; stopPreview(v);
    });
  }
}
function configureViewControls() {
  galleryButton.setAttribute('aria-pressed',String(selectedView==='gallery'));
  listButton.setAttribute('aria-pressed',String(selectedView==='list'));
  galleryButton.disabled=listButton.disabled=!entries;
  previewToggle.hidden=selectedView!=='gallery';
  previewToggle.disabled=!entries || reduceMotion.matches || !('IntersectionObserver' in window) || !visiblePreviews.size;
  previewToggle.setAttribute('aria-pressed',String(previewsPaused || reduceMotion.matches));
  previewToggle.textContent=reduceMotion.matches?'Previews off (reduced motion)':previewsPaused?'Resume previews':'Pause previews';
  viewDescription.textContent=selectedView==='gallery'
    ? 'Gallery: select a film to open its full player.'
    : 'List: full film players and production notes.';
}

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
  observer?.disconnect(); observer=null; visiblePreviews.clear();
  for (const video of list.querySelectorAll('video')) {
    video.pause();
    video.removeAttribute('src');
    video.removeAttribute('poster');
    video.load();
  }
  for (const image of list.querySelectorAll('.gallery-frame img')) image.removeAttribute('src');
  list.replaceChildren();
}

function renderFilms(entries, formatRuntime) {
  const fragment = document.createDocumentFragment();
  for (const f of entries) {
    const article = node('article','film-card');
    article.dataset.filmId=f.id;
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
function renderGallery(films, formatRuntime) {
  const fragment = document.createDocumentFragment();
  for (const film of films) {
    const card=node('article','gallery-card');
    const button=node('button','gallery-open'); button.type='button';
    button.setAttribute('aria-label', 'Open full video: '+film.title);
    const frame=node('span','gallery-frame');
    const poster=node('img'); poster.src=film.poster; poster.alt=''; poster.loading='lazy';
    frame.append(poster);
    let binding=null;
    try { binding=previewBinding(film); } catch { /* malformed optional metadata: stay poster-only */ }
    if (binding && 'IntersectionObserver' in window) {
      const clip=node('video'); clip.muted=true; clip.defaultMuted=true; clip.loop=true;
      clip.playsInline=true; clip.preload='none'; clip.tabIndex=-1; clip.setAttribute('aria-hidden','true');
      const preview={url:binding.url,visible:false,failed:false};
      visiblePreviews.set(clip,preview);
      clip.addEventListener('playing',()=> {
        if (clip.getAttribute('src')===preview.url && !clip.paused) clip.classList.add('preview-ready');
      });
      clip.addEventListener('error',()=> {
        if (clip.getAttribute('src')===preview.url) {preview.failed=true;stopPreview(clip);}
      });
      frame.append(clip);
    }
    const meta=node('span','gallery-meta');
    meta.append(node('span','tag',film.kind.toUpperCase()));
    if (film.state==='screening') meta.append(node('span','tag review',' REVIEW CUT / '+film.revision));
    meta.append(node('span','gallery-title',film.title),node('span','metadata',formatRuntime(film.runtimeSeconds)),node('span','gallery-action','[ OPEN FULL VIDEO ]'));
    button.append(frame,meta); card.append(button); fragment.append(card);
    button.addEventListener('click',()=> {
      if (!unlocked || selectedView!=='gallery') return;
      setView('list');
      const article=Array.from(list.querySelectorAll('.film-card')).find(a=>a.dataset.filmId===film.id);
      if (article) {
        const play=article.querySelector('.film-controls button');
        play?.focus({preventScroll:true}); article.scrollIntoView({block:'start'});
      }
    });
  }
  list.replaceChildren(fragment);
  if (visiblePreviews.size) {
    observer=new IntersectionObserver(records=>{
      for (const record of records) {
        const p=visiblePreviews.get(record.target);
        if (p) p.visible=record.isIntersecting && record.intersectionRatio>=.25;
      }
      refreshPreviews();
    },{threshold:[0,.25]});
    for (const video of visiblePreviews.keys()) observer.observe(video);
  }
  count.textContent=`${String(films.length).padStart(2,'0')} SCREENING ${films.length===1?'ITEM':'ITEMS'}`;
  if (!films.length) list.append(node('p','small','No films are currently available in this archive.'));
}
function setView(view) {
  if (!unlocked || !entries) return;
  clearPlayers();
  selectedView=view;
  list.classList.toggle('gallery-view',view==='gallery');
  if (view==='gallery') renderGallery(entries,runtimeFormatter);
  else renderFilms(entries,runtimeFormatter);
  configureViewControls();
}
function lockRoom({persist=true,focus=false}={}) {
  ++epoch;
  unlocked = false;
  mount = null;
  // Hide and detach media before any further interaction.
  room.hidden = true;
  clearPlayers();
  entries=null; runtimeFormatter=null; selectedView='gallery'; previewsPaused=false;
  configureViewControls();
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
    entries=screeningCatalogue(PUBLIC_FILMS,SCREENING_FILMS); runtimeFormatter=formatRuntime;
    setView('gallery');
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
galleryButton.addEventListener('click',()=>{if(selectedView!=='gallery')setView('gallery');});
listButton.addEventListener('click',()=>{if(selectedView!=='list')setView('list');});
previewToggle.addEventListener('click',()=>{previewsPaused=!previewsPaused;configureViewControls();refreshPreviews();});
reduceMotion.addEventListener('change',()=>{configureViewControls();refreshPreviews();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll();refreshPreviews();});
window.addEventListener('pagehide',()=>{pageActive=false;pauseAll();refreshPreviews();});
window.addEventListener('pageshow', () => {
  const stored = readGrant();
  if (stored === false && unlocked) lockRoom({persist:false});
  else if (stored === true && !unlocked) void openRoom();
  // A browser blocking storage allows an in-memory grant only until navigation/reload.
  pageActive=true;
  pauseAll();
  refreshPreviews();
});

input.disabled = false;
submit.disabled = false;
if (readGrant() === true) void openRoom();
