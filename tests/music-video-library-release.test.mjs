import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm,symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inspectScreeningRelease,PAGE_LIMIT_BYTES } from '../scripts/music-video-screening-release-check.mjs';
import {previewBinding,MAX_PREVIEW_BYTES} from '../public/music-videos/preview.mjs';
const baseline=['despair-nights-dried-cover.webp','despair-nights-dried.mp4','despair-nights-dried.webp'];

async function fixture(t) {
  const tmp=await mkdtemp(path.join(tmpdir(),'screening-release-contract-'));
  t.after(()=>rm(tmp,{recursive:true,force:true}));
  const publicRoot=path.join(tmp,'public'),distRoot=path.join(tmp,'dist');
  const media=Buffer.from('synthetic video bytes; not music'),poster=Buffer.from('synthetic poster bytes');
  const sha=b=>createHash('sha256').update(b).digest('hex');
  const film={id:'fixture-a',title:'Synthetic',description:'Synthetic screening contract only',state:'screening',kind:'Music video',
    revision:'QA',screeningEvidence:'fixture-only',runtimeSeconds:12,chronology:null,comicHref:null,
    media:'../terminal-media/fixture-a.mp4',poster:'../terminal-media/fixture-a.webp',
    mediaBytes:media.length,mediaSha256:sha(media),posterBytes:poster.length,posterSha256:sha(poster)};
  for (const root of [publicRoot,distRoot]) {
    const dir=path.join(root,'terminal-media');
    await mkdir(dir,{recursive:true});
    for (const name of baseline) await writeFile(path.join(dir,name),'synthetic baseline');
    await writeFile(path.join(dir,'fixture-a.mp4'),media);
    await writeFile(path.join(dir,'fixture-a.webp'),poster);
  }
  await writeFile(path.join(distRoot,'index.html'),'synthetic index');
  return {publicRoot,distRoot,entries:[film],published:[],media,poster};
}
test('counts actual uncompressed regular files and binds both source and built exact hashes',async t=>{
  const q=await fixture(t),result=await inspectScreeningRelease(q);
  assert.equal(result.status,'PASS');
  assert.equal(result.regularBuildFileCount,6);
  assert.equal(result.screeningFiles,2);
  assert.equal(result.screeningBytes,q.media.length+q.poster.length);
  assert.equal(result.uncompressedDistBytes,result.screeningBytes+3*Buffer.byteLength('synthetic baseline')+Buffer.byteLength('synthetic index'));
  assert.equal(result.remainingBytes,PAGE_LIMIT_BYTES-result.uncompressedDistBytes);
  assert.deepEqual(result.sourceFiles,result.deployedFiles);
});
test('reject built or source asset even if substitution preserves byte size',async t=>{
  const q=await fixture(t);
  let changed=Buffer.from(q.media);changed[0]^=1;
  const target=path.join(q.distRoot,'terminal-media','fixture-a.mp4');
  await writeFile(target,changed);
  await assert.rejects(inspectScreeningRelease(q),/SHA-256 mismatch/);
  await writeFile(target,q.media);
  await writeFile(path.join(q.publicRoot,'terminal-media','fixture-a.webp'),Buffer.alloc(q.poster.length,3));
  await assert.rejects(inspectScreeningRelease(q),/SHA-256 mismatch/);
});
test('reject missing, extra, unapproved, wrong-sized or non-regular assets',async t=>{
  const q=await fixture(t),dir=path.join(q.distRoot,'terminal-media');
  await rm(path.join(dir,'fixture-a.webp'));
  await assert.rejects(inspectScreeningRelease(q),/inventory/);
  await writeFile(path.join(dir,'fixture-a.webp'),q.poster);
  await writeFile(path.join(dir,'hidden-original.mp4'),'unapproved bytes');
  await assert.rejects(inspectScreeningRelease(q),/inventory/);
  await rm(path.join(dir,'hidden-original.mp4'));
  await writeFile(path.join(dir,'fixture-a.webp'),'wrong size');
  await assert.rejects(inspectScreeningRelease(q),/byte size mismatch/);
  await writeFile(path.join(dir,'fixture-a.webp'),q.poster);
  await symlink(path.join(q.publicRoot,'terminal-media','fixture-a.mp4'),path.join(q.distRoot,'not-regular'));
  await assert.rejects(inspectScreeningRelease(q),/Non-regular/);
});
test('reject cumulative uncompressed bytes at or above bound, no archive-size approximation',async t=>{
  const q=await fixture(t),good=await inspectScreeningRelease(q);
  await assert.rejects(inspectScreeningRelease({...q,limitBytes:good.uncompressedDistBytes}),/uncompressed site size/i);
  await assert.rejects(inspectScreeningRelease({...q,limitBytes:PAGE_LIMIT_BYTES+1}),/invalid build capacity limit/i);
  const padded=await inspectScreeningRelease({...q,limitBytes:good.uncompressedDistBytes+1});
  assert.equal(padded.remainingBytes,1);
});
test('rejected or duplicate review metadata cannot qualify the build',async t=>{
  const q=await fixture(t);
  await assert.rejects(inspectScreeningRelease({...q,entries:[{...q.entries[0],state:'private'}]}),/rejected|unbound/);
  await assert.rejects(inspectScreeningRelease({...q,entries:[q.entries[0],q.entries[0]]}),/duplicate|rejected/);
  await assert.rejects(inspectScreeningRelease({...q,entries:[]}),/No screening derivatives/);
});

test('optional preview binding requires separate same-origin slug, bounded bytes and exact hash',()=>{
  const film={id:'clip',media:'../terminal-media/clip.mp4'};
  assert.equal(previewBinding(film),null);
  const good={...film,preview:'../terminal-media/clip-preview.mp4',previewBytes:100,previewSha256:'a'.repeat(64)};
  assert.deepEqual(previewBinding(good),{url:good.preview,bytes:100,sha256:good.previewSha256});
  for(const bad of [{...film,preview:good.preview},{...good,preview:film.media},{...good,preview:'../terminal-media/other-preview.mp4'},
    {...good,previewBytes:MAX_PREVIEW_BYTES+1},{...good,previewSha256:'x'.repeat(64)},{...good,preview:'https://external.example/clip.mp4'}])
    assert.throws(()=>previewBinding(bad),/Invalid screening preview binding/);
});
test('approved preview participates in strict source and finished payload inventory and hash gate',async t=>{
  const q=await fixture(t),clip=Buffer.from('synthetic muted fixture preview');
  const preview={preview:'../terminal-media/fixture-a-preview.mp4',previewBytes:clip.length,previewSha256:createHash('sha256').update(clip).digest('hex')};
  q.entries=[{...q.entries[0],...preview}];
  for(const root of [q.publicRoot,q.distRoot]) await writeFile(path.join(root,'terminal-media','fixture-a-preview.mp4'),clip);
  const good=await inspectScreeningRelease(q);
  assert.equal(good.screeningFiles,3);
  assert.equal(good.screeningBytes,q.media.length+q.poster.length+clip.length);
  await assert.rejects(inspectScreeningRelease({...q,entries:[{...q.entries[0],previewSha256:'b'.repeat(64)}]}),/SHA-256 mismatch/);
  await assert.rejects(inspectScreeningRelease({...q,entries:[{...q.entries[0],previewBytes:null}]}),/Invalid screening preview binding/);
  await rm(path.join(q.distRoot,'terminal-media','fixture-a-preview.mp4'));
  await assert.rejects(inspectScreeningRelease(q),/inventory/);
});
test('gallery mode UI uses actual buttons, default Gallery, reduced motion and explicit preview-only source',()=>{
  const base=new URL('../public/music-videos/',import.meta.url);
  // Tests remain detached from actual media; no soundtrack access.
  return import('node:fs/promises').then(async fs=>{
    const html=await fs.readFile(new URL('index.html',base),'utf8'), js=await fs.readFile(new URL('library.mjs',base),'utf8');
    assert.match(html,/id="view-gallery"[^>]*aria-pressed="true"/);
    assert.match(html,/id="view-list"[^>]*aria-pressed="false"/);
    assert.match(html,/id="preview-toggle"/);
    assert.match(js,/setView\('gallery'\)/);
    assert.match(js,/new IntersectionObserver/);
    assert.match(js,/reduceMotion\.matches/);
    assert.match(js,/previewBinding\(film\)/);
    assert.match(js,/clip\.loop=true/);
    assert.match(js,/clip\.muted=true/);
    assert.match(js,/observer\?\.disconnect\(\)/);
  });
});
