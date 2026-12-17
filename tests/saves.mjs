import assert from 'node:assert/strict';
import { liftCost, PREVIOUS_SAVE_KEY, SAVE_KEY, LEGACY_SAVE_KEY } from '../src/data.ts';
import { encode, importSave, MAX_FILE_SIZE } from '../src/saveFormat.ts';
import { S, allowWrites, clearSave, fresh, hasChanges, load, nextId, replaceSave, save,
  savedAt, saveStatus, setState } from '../src/state.ts';
import { prepareOpening } from '../src/game.ts';

const storage = new Map();
let blocked = false, full = false;
globalThis.localStorage = {
  getItem(key) {
    if (blocked) throw new Error('Storage blocked');
    return storage.get(key) ?? null;
  },
  setItem(key, value) {
    if (full) throw new Error('Quota exceeded');
    storage.set(key, value);
  },
};

assert.equal(load(), null);
setState(fresh());
prepareOpening();
const loc = S.locs[0];
loc.back = [{ t: 15, car: { ...loc.queue[0], id: 1000, warranty: true } }];
loc.nextCar = loc.queue[1].id;
const legacy = JSON.stringify({ ...S, version: 2 });
storage.set(LEGACY_SAVE_KEY, legacy);
setState(load());
assert.equal(nextId(), 1001);
assert.equal(save(), true);
assert.equal(storage.get(LEGACY_SAVE_KEY), legacy);
assert.ok(savedAt > 0);
assert.equal(hasChanges(), false);
S.time++;
assert.equal(hasChanges(), true);
assert.deepEqual(importSave(encode(S)), S);
assert.equal(JSON.parse(encode(S)).game, 'garasjekongen');

// Existing saves and exported files from before the name change must still load.
const previous = JSON.stringify({ ...S, game: 'verkstedsjef', version: 3, savedAt: 100 });
storage.delete(SAVE_KEY);
storage.set('verkstedsjef-v3', previous);
assert.deepEqual(load(), S);
assert.deepEqual(importSave(previous), S);
assert.equal(save(), true);
assert.equal(JSON.parse(storage.get(SAVE_KEY)).game, 'garasjekongen');
assert.throws(() => importSave(JSON.stringify({ ...S, game: 'other', version: 3 })));

// A stale page must never overwrite a new day, an intentional reset or a deletion.
for (const other of [encode({ ...S, day: 2 }), encode(fresh()), null]) {
  if (other === null) storage.clear();
  else storage.set(SAVE_KEY, other);
  assert.equal(save(), false);
  assert.equal(saveStatus, 'conflict');
  assert.equal(replaceSave(S), false);
  assert.equal(clearSave(), false);
  assert.equal(localStorage.getItem(SAVE_KEY), other);
  setState(load() ?? fresh());
  assert.equal(saveStatus, 'ok');
}
allowWrites(false);
assert.equal(save(), false);
allowWrites(true);
assert.equal(save(), true);

const original = storage.get(SAVE_KEY);
const priorTime = savedAt;
full = true;
S.money++;
assert.equal(save(), false);
assert.equal(saveStatus, 'unavailable');
assert.equal(savedAt, priorTime);
assert.equal(hasChanges(), true);
assert.equal(replaceSave(fresh()), false);
assert.equal(storage.get(SAVE_KEY), original);
assert.equal(importSave(encode(S)).money, S.money);
full = false;
assert.equal(save(), true);
assert.equal(saveStatus, 'ok');
blocked = true;
assert.equal(load(), null);
assert.equal(saveStatus, 'unavailable');
assert.equal(save(), false);
blocked = false;
assert.equal(load().money, S.money);

for (const raw of ['{', 'null', '{"__proto__":{}}', ' '.repeat(MAX_FILE_SIZE + 1),
  encode({ ...S, locs: [] }), encode({ ...S, cur: 8 }), encode({ ...S, ended: true }),
  JSON.stringify({ ...S, version: 42 }), encode({ ...S, money: '500' }),
  encode({ ...S, locs: [{ ...loc, name: '<b>Ryen</b>' }] }),
  encode({ ...S, locs: [{ ...loc, queue: [loc.queue[0], loc.queue[0]] }] }),
]) assert.throws(() => importSave(raw));

storage.set(SAVE_KEY, '{');
storage.set(LEGACY_SAVE_KEY, legacy);
assert.equal(load(), null);
assert.equal(saveStatus, 'invalid');
assert.equal(save(), false);
assert.equal(clearSave(), false);
assert.equal(storage.get(SAVE_KEY), '{');
assert.equal(replaceSave(S), true);
assert.equal(clearSave(), true);
assert.equal(load(), null, 'never revive the older game after bankruptcy');
assert.equal(saveStatus, 'ok');
// A full queue must not displace any of the ten ongoing jobs.
const large = fresh();
const car = id => ({ ...loc.queue[0], id, progress: 1 });
large.locs[0].queue = Array.from({ length: 6 }, (_, i) => car(i + 1));
large.locs[0].bays = Array.from({ length: 10 }, (_, i) => ({
  mech: { name: 'Jon', lvl: i === 9 ? 3 : 1 }, car: car(100 + i)
}));
assert.throws(() => importSave(encode(large)));
const previousLarge = JSON.stringify({ ...large, version: 3, game: 'garasjekongen' });
storage.delete(SAVE_KEY);
storage.set(PREVIOUS_SAVE_KEY, previousLarge);
setState(load());
const converted = S.locs[0];
assert.equal(converted.bays.length, 6);
assert.ok(converted.bays.some(b => b.mech.lvl === 3));
assert.equal(converted.queue.length, 6);
assert.equal(converted.transfers.length, 4);
assert.equal(new Set([...converted.bays.map(b => b.car), ...converted.transfers].map(c => c.id)).size, 10);
const expected = large.money + [6,7,8,9].reduce((sum, i) => sum + liftCost(i) + 1000, 0);
assert.equal(S.money, expected);
assert.equal(save(), true);
assert.equal(load().money, expected);
assert.equal(storage.get(PREVIOUS_SAVE_KEY), previousLarge);

console.log('Bestått lagringstester for migrering, fanebytte, lagringsfeil, import og konkurs.');
