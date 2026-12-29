import {PUBLIC_FILMS, publicCatalogue, formatRuntime} from './catalog.mjs';
const entries=publicCatalogue(PUBLIC_FILMS);
const list=document.getElementById('film-list');
const count=document.getElementById('release-count');
count.textContent=entries.length===1?'01 RELEASED ITEM':`${String(entries.length).padStart(2,'0')} RELEASED ITEMS`;
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
for(const f of entries){
  const article=node('article','film-card');const frame=node('div','video-frame');
  const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='none';video.muted=true;video.poster=f.poster;
  video.src=f.media;video.setAttribute('aria-label',`${f.title} — ${f.kind}`);
  const runtime=node('p','metadata',formatRuntime(f.runtimeSeconds));runtime.id=`runtime-${f.id}`;runtime.setAttribute('role','status');
  const controls=node('div','film-controls');controls.setAttribute('role','group');controls.setAttribute('aria-label',`${f.title} playback controls`);
  const play=node('button','');play.type='button';const mute=node('button','');mute.type='button';
  for(const button of [play,mute])button.setAttribute('aria-describedby',runtime.id);
  const sync=()=>{play.textContent=video.paused?'Play video':'Pause video';mute.textContent=video.muted?'Unmute video':'Mute video';};
  play.addEventListener('click',()=>{if(video.paused)void video.play().catch(()=>{runtime.textContent='Playback could not start. Try the player controls again.';sync();});else video.pause();});
  mute.addEventListener('click',()=>{video.muted=!video.muted;sync();});
  for(const event of ['play','playing','pause','ended','volumechange','error'])video.addEventListener(event,sync);
  sync();controls.append(play,mute);
  video.addEventListener('loadedmetadata',()=>{if(Number.isFinite(video.duration)&&video.duration>0)runtime.textContent=formatRuntime(video.duration);});
  video.addEventListener('error',()=>{runtime.textContent='Video unavailable. Please return to K Terminal and try again.';});
  frame.append(video);const meta=node('div','film-meta');
  meta.append(node('span','tag',f.kind.toUpperCase()),node('h3','',f.title),runtime,controls,node('p','',f.description));
  if(f.chronology!==null)meta.append(node('p','metadata',`Story order ${f.chronology}`));
  if(f.comicHref){const a=node('a','metadata','Read the related comic →');a.href=f.comicHref;meta.append(a);}
  article.append(frame,meta);list.append(article);
}
if(!entries.length)list.append(node('p','small','No films are currently released in this archive.'));
