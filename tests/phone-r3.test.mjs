import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateRequest, hash } from '../scripts/publisher-control.mjs';

const reader = JSON.parse(readFileSync(new URL('../publishing/migrations/ixiv-phone-r3.json', import.meta.url)));
test('Phone R3 accepts status only until the iPhone hold is explicitly removed', () => {
  const manifest = {id: reader.revision};
  const raw = JSON.stringify(manifest);
  const run = action => validateRequest({
    release_id: manifest.id, action, request_id: 'offline', expected_head: '1'.repeat(40),
    manifest_sha256: hash(raw),
  }, manifest, raw, 'owner', 'owner');
  assert.equal(run('status').action, 'status');
  for (const action of ['prepare','stage','publish','resume']) assert.throws(() => run(action), /PHONE_R3_IPHONE_HOLD/);
});

test('Phone R3 has a continuous public cut and in-range reader links', () => {
  let next = 1;
  for (const section of reader.sections) {
    assert.equal(section.start, next);
    assert.ok(section.end >= section.start);
    next = section.end + 1;
  }
  assert.equal(next, 578);
  assert.equal(reader.sections.at(-1).start, 548);
  assert.equal(reader.scenes.at(-1).title,'To be continued');
  assert.deepEqual(reader.links[364].map(link => link.page), [365,366,369,373,392,399,406]);
  assert.equal(reader.links[577][0].page,1);
  for (const {page,rect:[x,y,X,Y]} of Object.values(reader.links).flat()) {
    assert.ok(page >= 1 && page <= 577);
    assert.ok(0 <= x && x < X && X <= 100 && 0 <= y && y < Y && Y <= 100);
  }
});
