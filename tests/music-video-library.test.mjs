import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {PUBLIC_FILMS,publicCatalogue,formatRuntime} from '../public/music-videos/catalog.mjs';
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
