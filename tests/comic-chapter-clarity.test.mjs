import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveGuidedCue, validateGuidedScore } from '../public/k-world/guided.js';
import { Sequencer } from '../public/k-world/audio.js';
import { GuidedPlayback } from '../public/k-world/guided-playback.js';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const source = json('publishing/migrations/ixiv-chapter-clarity-r2.json');
const current = json('src/data/comic-current-editions.json');
const book = current.books.ixiv;
const migration = json('src/data/comic-bookmark-migrations.json').ixiv;

test('the Clarity replacement keeps the published boundary and later volume order', () => {
  assert.equal(book.publisherRelease, 'ixiv-chapter-clarity-61a1d4c397a2-recovery');
  assert.equal(book.contentRevision, 'ixiv-chapter-clarity-61a1d4c397a2');
  assert.equal(book.mediaCommit, '6007f509a6b9607f2c97fe4be4ad9168a3912eb8');
  assert.equal(book.pdfSha256, 'd1927410a5ab2c459620ae66eb88d63b4d6c47f21d6e17e483848fa675ad5baf');
  assert.equal(book.pageCount, 552);
  assert.equal(current.imageCount, 1055);
  assert.deepEqual(book.sections[1], {start:5,end:95,label:'Chapter One',title:'Engineering the Human Connection',kind:'volume'});
  assert.equal(book.sections[2].start,96);
  assert.equal(book.sections.at(-1).start,548);
  assert.equal(book.sections.at(-1).end,552);
  assert.deepEqual(Object.entries(current.books).filter(([id])=>id!=='ixiv').map(([id,b])=>[id,b.pageCount]), [['g',318],['xiii-r',52],['xiv',133]]);
});

test('split scenes, reordered yard and all supported saved positions migrate exactly', () => {
  assert.equal(migration.fromRevision, 'ixiv-chapter-one-20261206');
  assert.equal(migration.toRevision, book.revision);
  assert.equal(Object.keys(migration.pages).length,511);
  assert.deepEqual(source.old_to_new_all['9'], [11,12,14]);
  assert.deepEqual(source.old_to_new_all['14'], [38]);
  assert.deepEqual(source.old_to_new_all['30'], [52,53]);
  assert.deepEqual(source.old_to_new_all['45'], [80,81]);
  assert.equal(migration.pages['14'],38);
  assert.equal(migration.pages['54'],95);
  for(let old=55;old<=511;old++) assert.equal(migration.pages[String(old)],old+41);
  for(const previous of migration.legacy) {
    assert.ok(Object.keys(previous.pages).length >= 510);
    for(const page of Object.values(previous.pages)) assert.ok(Number.isInteger(page) && page>=1 && page<=552);
  }
  assert.equal(migration.legacy.find(entry=>entry.fromRevision==='ixiv-opening-20261130').pages['21'],38);
});

test('chapter contents and 90 return links retain their exact destinations', () => {
  assert.deepEqual(book.links['6'].map(link=>link.page),[7,10,15,23,37,41,59,66,73,83,92]);
  const chapterLinks=Object.entries(book.links).filter(([page])=>Number(page)>=5 && Number(page)<=95);
  assert.equal(chapterLinks.reduce((sum,[,links])=>sum+links.length,0),101);
  assert.equal(chapterLinks.flatMap(([,links])=>links).filter(link=>link.page===6).length,90);
  assert.deepEqual(book.links['185'].map(link=>link.page),[186]);
  assert.deepEqual(book.links['263'].map(link=>link.page),[264,277,290,303,316,2]);
  for(const n of [28,49,64]) assert.deepEqual(book.pageDimensions[String(n)],[1800,2700]);
});

test('new transition pages and preserved coda are intentionally quiet', () => {
  const score=validateGuidedScore(json('public/k-world/guided-cues.json'));
  for(const page of source.quiet_pages) {
    assert.equal(resolveGuidedCue(score,{edition:'ixiv',page,revision:book.revision}),null);
    assert.ok(score.quietPages.some(entry=>entry.edition==='ixiv' && entry.number===page));
  }
  assert.equal(resolveGuidedCue(score,{edition:'ixiv',page:38,revision:book.revision}).url,'https://soundcloud.com/raikouno/watchman-what-of-the-night');
  assert.equal(resolveGuidedCue(score,{edition:'ixiv',page:52,revision:book.revision}).url,'https://soundcloud.com/raikouno/118a1');
});

test('Iona immediate cues follow their moved pages before the 30-second minimum', () => {
  const score=validateGuidedScore(json('public/k-world/guided-cues.json'));
  assert.deepEqual(score.immediateCuePages.filter(page=>page.edition==='ixiv').map(page=>page.number),[97,98,100,101]);
  const calls=[];
  const music=new Sequencer({load:track=>calls.push(track.id),play(){},pause(){}});
  const guided=new GuidedPlayback(music);
  const location=page=>({edition:'ixiv',page,revision:book.revision});
  guided.setScore(score);
  guided.setLocation(location(95));
  guided.setEnabled(true);
  guided.setLocation(location(96));
  assert.equal(guided.waitingForMinimum,true);
  for(const page of [97,98,99,100,101]) {
    guided.setLocation(location(page));
    assert.equal(music.state.current.url,resolveGuidedCue(score,location(page)).url);
    assert.equal(guided.waitingForMinimum,false);
  }
  assert.deepEqual(calls,['ixiv-g-49-down-there-again','ixiv-g-53-function-2','ixiv-iona-escape','ixiv-iona-dock-jump','ixiv-iona-escape-dawn']);
  for(const page of [102,103,104,105]) guided.setLocation(location(page));
  assert.equal(guided.waitingForMinimum,true);
  assert.equal(music.state.current.id,'ixiv-iona-escape-dawn');
  music.progress(music.generation,30000,180000);
  assert.equal(music.state.current.url,resolveGuidedCue(score,location(105)).url);
});
