import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {PUBLIC_FILMS,SCREENING_FILMS,publicCatalogue,screeningCatalogue,formatRuntime} from '../public/music-videos/catalog.mjs';
import {matchesPasscode,readGrant,writeGrant,SESSION_KEY} from '../public/music-videos/gate.mjs';
import {webcrypto} from 'node:crypto';
const f=PUBLIC_FILMS[0];
test('the existing released trailer is classified separately, no invented duration or comic placement',()=>{
  assert.equal(publicCatalogue(PUBLIC_FILMS).length,1);
  assert.equal(f.kind,'Album trailer');
  assert.equal(f.chronology,null);
  assert.equal(f.runtimeSeconds,null);
  assert.equal(f.comicHref,null);
});
test('reject private, draft, approved-but-unreleased links and off-site sources',()=>{
  for(const state of ['draft','private','approved','review'])assert.deepEqual(publicCatalogue([{...f,state}]),[]);
  for(const media of ['https://drive.google.com/file/d/secret','https://chatgpt.com/library?file_id=x','../terminal-media/../../secret.mp4','//elsewhere/video.mp4','../terminal-media/test.mp4?secret=x'])assert.deepEqual(publicCatalogue([{...f,media}]),[]);
});
test('fail closed for invalid placement, unsafe poster, duplicate item, or missing evidence',()=>{
  assert.deepEqual(publicCatalogue([{...f,publicationEvidence:''}]),[]);
  assert.deepEqual(publicCatalogue([{...f,poster:'https://external.example/test.webp'}]),[]);
  assert.deepEqual(publicCatalogue([{...f,comicHref:'https://private.example/comic'}]),[]);
  assert.deepEqual(publicCatalogue([{...f,chronology:0}]),[]);
  assert.equal(publicCatalogue([f,f]).length,1);
});
test('known story placement sorts first and rejects conflicting chronology',()=>{
  const a={...f,id:'example-a',chronology:2},b={...f,id:'example-b',chronology:1},d={...f,id:'example-c',chronology:2};
  assert.deepEqual(publicCatalogue([f,a,b,d]).map(x=>x.id),['example-b','example-a',f.id]);
});
test('runtime is honest before metadata and formatted after verified duration',()=>{
  assert.equal(formatRuntime(null),'Duration shown by player');
  assert.equal(formatRuntime(63.125),'1:03');
  assert.equal(formatRuntime(241.7),'4:02');
});
test('public page uses same-origin entry points, no private artifact URLs or autoplay',()=>{
  for(const file of ['index.html','catalog.mjs','library.mjs','library.css']){
    const text=readFileSync(new URL('../public/music-videos/'+file,import.meta.url),'utf8');
    assert.doesNotMatch(text,/chatgpt\.com\/library|drive\.google\.com|libfile_|sandbox:|https?:\/\//i);
    assert.doesNotMatch(text,/\bautoplay\b/i);
  }
  const page=readFileSync(new URL('../public/music-videos/index.html',import.meta.url),'utf8');
  for(const to of ['../#/terminal','../#/comic','../#/k/city','../techops-hero/'])assert.ok(page.includes(to));
  assert.match(page,/name="viewport"/);
  assert.match(page,/lang="en"/);
  assert.match(page,/TECHOPS HERO/);
  assert.match(page,/aria-label="Explore TechOps Hero"/);
});

test('screening list requires explicit upload evidence, full runtime and revision; public remains release-only',()=>{
  assert.equal(SCREENING_FILMS.length,13);
  assert.equal(screeningCatalogue(PUBLIC_FILMS,SCREENING_FILMS).length,14);
  assert.deepEqual(SCREENING_FILMS.map(x=>x.id),["erosion-r541", "idle-r5-exact-audio", "starstruck-blue-r918", "sense-of-direction-r5c", "worth-it-r61", "nostalgia-r4", "enough-time-r6", "chariot-el-r2", "chariot-el-r1-promo", "when-we-were-together-r22", "running-back-roads-r2", "memory-palace-r88", "agamemnon-ionas-revenge-r46"]);
  assert.ok(SCREENING_FILMS.every(x=>x.kind==='Music video' && x.state==='screening' && x.chronology===null && x.comicHref==='../#/comic'));
  assert.ok(SCREENING_FILMS.every(x=>x.description.includes('under-construction')));
  const review={...f,id:'review-a',title:'Synthetic review A',state:'screening',screeningEvidence:'synthetic-test-only',runtimeSeconds:12,revision:'R1',
    media:'../terminal-media/review-a.mp4',poster:'../terminal-media/review-a.webp',
    mediaBytes:123,mediaSha256:'a'.repeat(64),posterBytes:42,posterSha256:'b'.repeat(64)};
  assert.deepEqual(publicCatalogue([review]),[]);
  assert.deepEqual(screeningCatalogue([f],[review]).map(x=>x.id),[f.id,review.id]);
  for(const bad of [
    {...review,state:'private'},{...review,state:'draft'},{...review,screeningEvidence:''},
    {...review,runtimeSeconds:null},{...review,revision:''},
    {...review,media:'https://private.example/a.mp4'},{...review,poster:'../terminal-media/../../private.webp'},
    {...review,id:f.id},{...review,media:'../terminal-media/other/review-a.mp4'},
    {...review,media:'../terminal-media/review-a.mp4#fragment'},
    {...review,poster:'../terminal-media/review-a.jpg'},
    {...review,poster:'../terminal-media/review-b.webp'},
    {...review,mediaBytes:0},{...review,mediaBytes:100*1024*1024+1},
    {...review,mediaSha256:'a'.repeat(63)},{...review,posterBytes:null},{...review,posterSha256:'x'.repeat(64)},

  ]) assert.deepEqual(screeningCatalogue([f],[bad]),[f]);
  const first={...review,chronology:1},second={...review,id:'second',chronology:1,media:'../terminal-media/second.mp4',poster:'../terminal-media/second.webp'};
  assert.deepEqual(screeningCatalogue([f],[first,second]).map(x=>x.id),[first.id,f.id]);
});
test('comic link is canonical current public edition or generic reader; reject private and out-of-range links',()=>{
  for(const comicHref of ['../#/comic','../#/comic?edition=ixiv&page=1','../#/comic?edition=ixiv&page=552']){
    assert.equal(publicCatalogue([{...f,comicHref}]).length,1);
  }
  for(const comicHref of ['../#/comic?volume=iona','../#/comic?edition=private&page=1','../#/comic?edition=ixiv&page=0','../#/comic?edition=ixiv&page=553','../#/comic?edition=ixiv&page=1&url=x','../#/comic?edition=ixiv&page=01','../#/comic?edition=ixiv&page=NaN','../#/comic?edition=ixiv&page=1#other']){
    assert.deepEqual(publicCatalogue([{...f,comicHref}]),[]);
  }
});
test('case-sensitive casual passcode rejects wrong/blank/whitespace and fails closed without crypto',async()=>{
  const passphrase=String.fromCharCode(79,114,112,104,101,117,115);
  assert.equal(await matchesPasscode(passphrase,webcrypto),true);
  for(const candidate of ['','wrong',passphrase.toLowerCase(),` ${passphrase}`,passphrase+' ','a'.repeat(129)]){
    assert.equal(await matchesPasscode(candidate,webcrypto),false);
  }
  assert.equal(await matchesPasscode(passphrase,null),false);
  assert.equal(await matchesPasscode(passphrase,{subtle:{digest(){throw Error('unavailable')}}}),false);
});
test('session marker is grant only; lock removes marker; storage denial permits in-memory document fallback',()=>{
  const data=new Map();
  const storage=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
  assert.equal(readGrant(storage),false);
  assert.equal(writeGrant(true,storage),true);
  assert.equal(data.size,1); assert.equal(data.get(SESSION_KEY),'granted');
  assert.equal(readGrant(storage),true);
  assert.equal(writeGrant(false,storage),true); assert.equal(readGrant(storage),false);
  const blocked=()=>{throw Error('blocked')};
  assert.equal(readGrant(blocked),null);
  assert.equal(writeGrant(true,blocked),false);
  assert.equal(writeGrant(false,blocked),false);
});
test('locked HTML has no media or catalogue preload, clear notice and noindex, no passcode form parameter',()=>{
  const folder='../public/music-videos/';
  const page=readFileSync(new URL(folder+'index.html',import.meta.url),'utf8');
  const module=readFileSync(new URL(folder+'library.mjs',import.meta.url),'utf8');
  const gate=readFileSync(new URL(folder+'gate.mjs',import.meta.url),'utf8');
  assert.match(page,/name="robots" content="noindex,nofollow,noarchive"/);
  assert.match(page,/UNDER CONSTRUCTION/);
  assert.match(page,/not secure access control/);
  assert.match(page,/K TERMINAL \/\/ ACCESS NOTICE: This passcode discourages casual browsing\./);
  assert.match(page,/clever operators may still reach site files directly\. 😏/u);
  assert.match(page,/id="screening-content"[^>]*hidden/);
  assert.match(page,/id="screening-passcode"[^>]*type="password"[^>]*disabled/);
  assert.doesNotMatch(page,/<(?:video|source|audio|iframe)\b|terminal-media|catalog\.mjs|name="passcode"/i);
  assert.doesNotMatch(module,/from\s+['"]\.\/catalog/);
  assert.match(module,/import\('.\/catalog\.mjs'\)/);
  const passphrase=String.fromCharCode(79,114,112,104,101,117,115);
  assert.equal(gate.includes(passphrase),false);
  assert.match(module,/video\.removeAttribute\('src'\)/);
  assert.match(module,/video\.removeAttribute\('poster'\)/);
});

test('source-only Easter egg provides the exact case-sensitive key in a single HTML comment',async()=>{
  const folder='../public/music-videos/';
  const page=readFileSync(new URL(folder+'index.html',import.meta.url),'utf8');
  const passphrase=String.fromCharCode(79,114,112,104,101,117,115);
  const comments=[...page.matchAll(/<!--[\s\S]*?-->/g)];
  const keyComments=comments.filter(match=>match[0].includes(passphrase));
  assert.equal(keyComments.length,1);
  assert.equal(page.split(passphrase).length-1,1);
  assert.ok(keyComments[0][0].includes('K TERMINAL :: ARCHIVIST NOTE'));
  assert.ok(keyComments[0][0].includes('case-sensitive screening key is '+passphrase+'.'));
  // Strip HTML comments: the value must not appear in visible copy, attributes,
  // inputs, inline code, resource locators or other client scripts/styles.
  assert.equal(page.replace(/<!--[\s\S]*?-->/g,'').includes(passphrase),false);
  for(const file of ['catalog.mjs','gate.mjs','library.mjs','library.css']){
    const source=readFileSync(new URL(folder+file,import.meta.url),'utf8');
    assert.equal(source.includes(passphrase),false);
  }
  assert.equal(await matchesPasscode(passphrase,webcrypto),true);
  assert.equal(await matchesPasscode(passphrase.toLowerCase(),webcrypto),false);
});

test('AeroTech CRT is a silent decorative overlay, with bounded reduced-motion-safe handoff',()=>{
  const folder='../public/music-videos/';
  const page=readFileSync(new URL(folder+'index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL(folder+'library.css',import.meta.url),'utf8');
  const module=readFileSync(new URL(folder+'flight-boot.mjs',import.meta.url),'utf8');
  assert.match(page,/<div class="flight-boot" aria-hidden="true">/);
  assert.equal((page.match(/class="flight-boot"/g)||[]).length,1);
  assert.match(page,/AERO<span>TECH<\/span>/);
  assert.match(page,/ONBOARD MEDIA TERMINAL/);
  assert.match(page,/src="\.\/flight-boot\.mjs"/);
  assert.match(css,/--phosphor:#b9ff32/);
  assert.match(css,/position:fixed;inset:0;z-index:4/);
  assert.match(css,/pointer-events:none;overflow:hidden/);
  assert.match(css,/animation:flight-handoff 2\.5s ease-out both/);
  assert.match(css,/100%\{opacity:0;visibility:hidden\}/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)\s*\{\s*\.flight-boot\s*\{display:none!important;animation:none!important\}/);
  assert.doesNotMatch(module,/\b(?:fetch|localStorage|sessionStorage|Audio|HTMLVideoElement)\b|https?:\/\//i);
});

test('boot watcher dismisses exactly once on normal interaction, completion or bounded fallback',async()=>{
  const {watchFlightBoot}=await import('../public/music-videos/flight-boot.mjs');
  function fixture(reduce=false){
    const target=()=>{const events=new Map();return {
      dataset:{},events,
      addEventListener:(type,fn)=>events.set(type,fn),
      removeEventListener:(type,fn)=>{if(events.get(type)===fn)events.delete(type)},
      fire:(type,event={})=>events.get(type)?.(event)
    }};
    const doc=target(),win=target(),boot=target();
    doc.querySelector=()=>boot;win.matchMedia=()=>({matches:reduce});
    let scheduled=null,clears=0;
    win.setTimeout=(fn,ms)=>{assert.equal(ms,2700);scheduled=fn;return 7};
    win.clearTimeout=id=>{assert.equal(id,7);clears++};
    const hide=watchFlightBoot(doc,win);
    return {doc,win,boot,hide,timeout:()=>scheduled?.(),clears:()=>clears};
  }
  const reduced=fixture(true);
  assert.equal(reduced.boot.dataset.dismissed,'true');assert.equal(reduced.doc.events.size,0);
  for(const fire of [
    f=>f.doc.fire('pointerdown'), f=>f.doc.fire('focusin'),
    f=>f.doc.fire('keydown',{key:'Escape'}), f=>f.win.fire('pagehide'),
    f=>f.boot.fire('animationend',{target:f.boot,animationName:'flight-handoff'}),
    f=>f.timeout()
  ]){
    const f=fixture();assert.equal(f.boot.dataset.dismissed,undefined);
    f.doc.fire('keydown',{key:'Tab'});assert.equal(f.boot.dataset.dismissed,undefined);
    f.boot.fire('animationend',{target:{},animationName:'flight-handoff'});
    assert.equal(f.boot.dataset.dismissed,undefined);
    fire(f);assert.equal(f.boot.dataset.dismissed,'true');assert.equal(f.clears(),1);
    assert.equal(f.doc.events.size,0);assert.equal(f.win.events.size,0);assert.equal(f.boot.events.size,0);
    f.hide();assert.equal(f.clears(),1);
  }
});

// Exact approved scope: absence of prospective titles is intentional until separately qualified.
test('exact selected review runtimes, revisions and media metadata; no private-source locators',()=>{
  assert.deepEqual(SCREENING_FILMS.map(({revision,runtimeSeconds})=>[revision,runtimeSeconds]),[["R5.41", 241.7], ["R5 (interim)", 104.8], ["R9.18", 63.151995], ["R5C", 93.374981], ["R6.1", 185.333323], ["R4", 82.64], ["R6", 282.166667], ["El R2", 96.4], ["R1 Promo", 20.25], ["R22", 127.633333], ["R2", 221.6], ["R8.8", 166.4], ["R46", 162.291667]]);
  assert.equal(new Set(SCREENING_FILMS.flatMap(f=>[f.media,f.poster])).size,26);
  assert.equal(SCREENING_FILMS.reduce((n,f)=>n+f.mediaBytes,0),516947265);
  assert.equal(SCREENING_FILMS.reduce((n,f)=>n+f.mediaBytes+f.posterBytes,0),517568785);
  assert.deepEqual(publicCatalogue([...PUBLIC_FILMS,...SCREENING_FILMS]),PUBLIC_FILMS);
  const data=JSON.stringify(SCREENING_FILMS);
  assert.doesNotMatch(data,/libfile_|sandbox:|PRIVATE-REVIEW|https?:\/\//i);
});

// Exact additional retained films and promo; content-addressed checks supplement source/dist CI.
test('retained additional films and Chariot promo match owner-approved byte and hash bindings',()=>{
  assert.deepEqual(SCREENING_FILMS.slice(6,11).map(({id,mediaBytes,mediaSha256,posterBytes,posterSha256})=>({id,mediaBytes,mediaSha256,posterBytes,posterSha256})),[{"id":"enough-time-r6","mediaBytes":65335391,"mediaSha256":"f763cdc62424083bd91cff42f78337b3974cf4984b6b9935fb7faf410dd37085","posterBytes":32868,"posterSha256":"3157a8c26b1ea08ed7e7a2773e50c1c2c3feb274d236167bd30439ce4b2e9822"},{"id":"chariot-el-r2","mediaBytes":75218739,"mediaSha256":"68e8d253baf2c3d4dc818daca7b5356e999f100291ee4919450eec0a2bf28cc2","posterBytes":52674,"posterSha256":"d9c280768c417cdb95e1b9905e73d4f233f673d4657bf432227d62572ceb7c88"},{"id":"chariot-el-r1-promo","mediaBytes":5417958,"mediaSha256":"7266db2d8c9ece17800c0d80c664c99b66771e54e1569527332267f220c8781e","posterBytes":31020,"posterSha256":"0e60875262702a6a6c2266b92f60477495c10220f693267c99c5390ec355a504"},{"id":"when-we-were-together-r22","mediaBytes":37418212,"mediaSha256":"0f28dd7a712bcb32816e1a5e24b92ee5d439eca979088d393ccbae456035cb2a","posterBytes":15370,"posterSha256":"76f89528dd33c940fb055f79d7e0e39c39db86da4626299a2094710b02abee3b"},{"id":"running-back-roads-r2","mediaBytes":75106682,"mediaSha256":"706606356b0932efcd5f49e522563c1eb405c8ae5483f699b00c1efc94605ec0","posterBytes":27482,"posterSha256":"b172d02342cf2dc318d2daed43883d2210c30fa3f78d8484d08d03b347b08e21"}]);
});

test('Memory Palace R8.8 uses the titled screening assets and leaves the trailer separate',()=>{
  const film=SCREENING_FILMS.find(f=>f.id==='memory-palace-r88');
  assert.equal(film.title,'Memory Palace');
  assert.equal(film.screeningEvidence,'creator-authorized-screening-2026-12-31-memory-palace');
  assert.equal(film.mediaBytes,61122734);
  assert.equal(film.mediaSha256,'38d3b43bd2e088d202661a18aa67778268825c3e88d1684af0fded758b1e6e81');
  assert.equal(film.posterBytes,36660);
  assert.equal(film.posterSha256,'5b27ce0cb3eb62abb10e705df77958c95a253446fa24f8b283ca6a89e117ec66');
  assert.ok(!PUBLIC_FILMS.some(f=>f.id===film.id));
});

test('withdrawn reused-clip cut cannot appear in either catalogue',()=>{
  assert.ok(!screeningCatalogue(PUBLIC_FILMS,SCREENING_FILMS).some(f=>f.id==='where-did-the-time-go-r1'));
  assert.doesNotMatch(JSON.stringify([...PUBLIC_FILMS,...SCREENING_FILMS]),/where-did-the-time-go-r1/);
});

import {previewBinding} from "../public/music-videos/preview.mjs";
test("all 13 authorized music screening rows have exact silent preview metadata; historical trailer falls back",()=>{assert.equal(SCREENING_FILMS.length,13);assert.equal(PUBLIC_FILMS.length,1);assert.equal(previewBinding(PUBLIC_FILMS[0]),null);assert.equal(SCREENING_FILMS.reduce((t,f)=>t+previewBinding(f).bytes,0),5374467);assert.equal(new Set(SCREENING_FILMS.map(f=>previewBinding(f).url)).size,13);});


// Exact owner-authorized R46 screening copies: no release master or other cut.
test('Agamemnon R46 exact screening and preview binding',()=>{
  const film=SCREENING_FILMS.find(f=>f.id==="agamemnon-ionas-revenge-r46");
  assert.deepEqual(film,{"id":"agamemnon-ionas-revenge-r46","title":"Agamemnon — Iona’s Revenge","kind":"Music video","state":"screening","media":"../terminal-media/agamemnon-ionas-revenge-r46.mp4","poster":"../terminal-media/agamemnon-ionas-revenge-r46.webp","description":"Creator-authorized under-construction R46 screening cut of Iona’s Revenge.","runtimeSeconds":162.291667,"chronology":null,"comicHref":"../#/comic","revision":"R46","screeningEvidence":"creator-authorized-screening-2027-01-01-agamemnon-r46","mediaBytes":44517917,"mediaSha256":"040b6f7d9d11d158baf20856e033f8372bcfa06493dff14827070ac54c4f7c07","posterBytes":27164,"posterSha256":"9c7e38838cc5320c0eb0d460aff7a3eec504848f206241af9fb848bc6ad15220","preview":"../terminal-media/agamemnon-ionas-revenge-r46-preview.mp4","previewBytes":601525,"previewSha256":"6ef332950d6a576ccb5c583f3aa7fe0b707435298710883f8ca61095f521559b"});
  assert.ok(!PUBLIC_FILMS.some(f=>f.id===film.id));
  assert.deepEqual(previewBinding(film),{url:film.preview,bytes:film.previewBytes,sha256:film.previewSha256});
});
