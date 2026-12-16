import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campaigns, modes } from '../src/war/modes.js';

const samples = JSON.parse(readFileSync(new URL('./fixtures/legacy-saves.json', import.meta.url)));
const baseline = JSON.parse(readFileSync(new URL('./fixtures/legacy-ids.json', import.meta.url)));
const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
let generation = 0;

// Each module evaluation reads the same two keys as a new tab. Never use a real profile.
async function load(t, data, blocked = false) {
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (blocked) throw new DOMException('Storage disabled', 'SecurityError');
      return {
        getItem: key => data[key] ?? null,
        setItem: (key, value) => { data[key] = String(value); }
      };
    }
  });
  return import('../src/state.js?legacy=' + ++generation);
}

test('A1 baseline keeps the old modes, chapters and 112 saved IDs', async t => {
  const { modes: oldModes, chapters, found, ...groups } = baseline;
  for (const mode of oldModes) assert.ok(Object.hasOwn(modes, mode), mode);
  assert.deepEqual(campaigns.slice(0, chapters.length).map(c => c.id), chapters);
  const { museum, prefs, migrate } = await load(t, {});
  assert.deepEqual(museum(), { got: 0, total: 112, percent: '0.0', finished: false });
  // A renamed ID must fail even if the number of items stays unchanged.
  migrate({ version: 3, found: Object.fromEntries(found.map(id => [id, {}])), ...groups });
  assert.deepEqual(new Set(Object.keys(prefs.found)), new Set(found));
  for (const [key, ids] of Object.entries(groups)) assert.deepEqual(prefs[key], ids);
  assert.equal(museum().got, 112);
  assert.ok(museum().finished);
});

for (const [name, source] of Object.entries(samples)) {
  test('A1 isolated dual-key load, save and reload / ' + name, async t => {
    const data = { ...source };
    const { store, prefs, save, museum } = await load(t, data);
    assert.deepEqual(data, source);
    if (name === 'legacy') {
      assert.equal(store.token, 3210);
      assert.deepEqual([...store.clearedLevels], [1, 3]);
      assert.equal(prefs.last.run, 9);
      assert.deepEqual(prefs.events, ['cubk 正在撰写文章']);
      assert.equal(prefs.found.sleep.t, 20);
      assert.equal(museum().got, 3);
    } else {
      assert.equal(store.token, 8000);
      assert.equal(prefs.runs, 0);
      assert.equal(museum().got, name === 'clean' ? 0 : 1);
      if (name === 'damaged') {
        assert.equal(prefs.stars[1], 3);
        assert.deepEqual(prefs.photos, ['cat']);
        assert.deepEqual(prefs.last.hp, [0, 0]);
      }
    }
    store.spendToken(10);
    prefs.runs++;
    save();
    assert.deepEqual(Object.keys(data).sort(), Object.keys(samples.legacy).sort());
    const again = await load(t, data);
    assert.equal(again.store.token, store.token);
    assert.equal(again.prefs.runs, prefs.runs);
    assert.equal(again.prefs.version, 3);
    assert.deepEqual(again.museum(), museum());
    for (const { id } of campaigns) assert.equal(again.prefs.stars[id], prefs.stars[id] ?? 0);
  });
}

test('A1 denied storage remains playable in memory and leaves both keys untouched', async t => {
  const data = { ...samples.legacy };
  const { store, prefs, save } = await load(t, data, true);
  store.spendToken(50);
  prefs.runs++;
  save();
  assert.equal(store.token, 7950);
  assert.equal(prefs.runs, 1);
  assert.deepEqual(data, samples.legacy);
  const again = await load(t, data);
  assert.equal(again.store.token, 3210);
  assert.equal(again.prefs.runs, 9);
});
