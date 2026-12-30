import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm,symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { inspectScreeningRelease,PAGE_LIMIT_BYTES } from '../scripts/music-video-screening-release-check.mjs';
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
  return {publicRoot,distRoot,entries:[film],media,poster};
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
