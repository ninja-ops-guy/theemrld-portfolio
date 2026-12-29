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
  assert.deepEqual(SCREENING_FILMS,[]);
  const review={...f,id:'review-a',title:'Synthetic review A',state:'screening',screeningEvidence:'synthetic-test-only',runtimeSeconds:12,revision:'R1'};
  assert.deepEqual(publicCatalogue([review]),[]);
  assert.deepEqual(screeningCatalogue([f],[review]).map(x=>x.id),[f.id,review.id]);
  for(const bad of [
    {...review,state:'private'},{...review,state:'draft'},{...review,screeningEvidence:''},
    {...review,runtimeSeconds:null},{...review,revision:''},
    {...review,media:'https://private.example/a.mp4'},{...review,poster:'../terminal-media/../../private.webp'},
    {...review,id:f.id},
  ]) assert.deepEqual(screeningCatalogue([f],[bad]),[f]);
  const first={...review,chronology:1},second={...review,id:'second',chronology:1};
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
