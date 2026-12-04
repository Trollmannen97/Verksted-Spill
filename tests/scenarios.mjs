import assert from 'node:assert/strict';
import { fresh, setState, S, load, save } from '../src/state.ts';
import { spawnCar, assign, tick, maintain, setWorkMode, staffNight } from '../src/game.ts';
import { available, CUSTOMERS, warrantyRisk } from '../src/workshop.ts';
import { acceptChance, bookDayEnd, dayForecast } from '../src/economy.ts';
import { dayReport } from '../src/report.ts';
import { shopItems, buy } from '../src/shop.ts';
const element = () => ({ style: {}, classList: { toggle() {}, add() {} }, children: [], prepend() {}, querySelectorAll: () => [], innerHTML: '', getBoundingClientRect: () => ({left: 0, top: 0, width: 0}), appendChild() {}, remove() {} });
globalThis.document = { querySelector: () => element(), getElementById: () => null, createElement: element, body: element() };
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v) };
const originalRandom = Math.random;
Math.random = () => 0.99;
function reset() { setState(fresh()); S.hard = true; S.ev = 1e6; S.locs[0].spawn = 1e6; }
function step(seconds) { for (let t = 0; t < seconds; t += 0.25) tick(0.25); }
try {
  reset();
  const bay = S.locs[0].bays[0]; bay.wear = 100;
  const car = spawnCar('service', false); assign(car.id);
  assert.equal(bay.car, null, 'broken lift cannot accept cars');
  const cash = S.money; maintain(0); assert.equal(S.money, cash - 150);
  maintain(0); assert.equal(S.money, cash - 150, 'no duplicate charge');
  step(10); assert.equal(bay.wear, 0); assert.ok(available(bay));
  assign(car.id); assert.equal(bay.car, car);
  setWorkMode(0, 'quick'); assert.equal(bay.mode, undefined, 'mode locked while occupied');
  const progress = car.progress; maintain(0); // no wear yet, no charge
  assert.equal(bay.maintenance, 0);
  step(1); assert.ok(car.progress > progress); assert.ok(bay.wear > 0);
  maintain(0); const stopped = car.progress; step(5); assert.equal(car.progress, stopped, 'maintenance pauses work');
  step(5); assert.equal(bay.wear, 0);
  reset(); S.money = 0; S.locs[0].bays[0].wear = 90; maintain(0); assert.equal(S.locs[0].bays[0].maintenance, undefined);

  // Customer properties affect generated cars and quote acceptance.
  reset(); const business = spawnCar('service', false);
  assert.equal(business.customer, 'business');
  assert.equal(business.maxP, (22 + 0.99 * 8) * 0.7 * CUSTOMERS.business.patience);
  assert.ok(acceptChance({...business, customer:'private'}) > acceptChance(business));
  Math.random = () => 0.7;
  const taxi = spawnCar('service', false); assert.equal(taxi.customer, 'taxi');
  assert.ok(taxi.maxP < business.maxP); assert.ok(taxi.pay > business.pay);
  for (const fatigue of [0, 80, 100]) {
    const risk = mode => warrantyRisk({...business, mode}, fatigue);
    assert.ok(risk('careful') < risk('normal')); assert.ok(risk('normal') < risk('quick'));
  }
  const progressInMode = mode => {
    reset(); const b = S.locs[0].bays[0]; setWorkMode(0, mode);
    const c = spawnCar('service', false); c.work = 1000; c.checked = true; c.willAsk = false;
    assign(c.id); step(1); return c.progress;
  };
  assert.ok(progressInMode('careful') < progressInMode('normal'));
  assert.ok(progressInMode('quick') > progressInMode('normal'));

  // Chosen quality actually schedules a free return job, not just a different label.
  for (const mode of ['normal', 'quick', 'careful']) {
    reset(); Math.random = () => 0.05;
    setWorkMode(0, mode); const c = spawnCar('service', false);
    c.checked = true; c.willAsk = false; c.work = 0.01;
    assign(c.id); step(0.25);
    assert.equal(S.today.paidJobs, 1);
    assert.equal(S.locs[0].back?.length ?? 0, mode === 'quick' ? 1 : 0);
    if (mode === 'quick') {
      S.locs[0].back[0].t = 0; step(0.25);
      const warranty = S.locs[0].queue.find(x => x.warranty); assert.ok(warranty);
      warranty.work = 0.01; assign(warranty.id); step(0.25);
      assert.equal(S.today.warrantyJobs, 1); assert.ok(S.led.exp['Garantiarbeid (deler)'] > 0);
    }
  }

  // Forecast must match real settlement, including loans, rent, tax and passive income.
  Math.random = () => 0.99;
  for (const debt of [0, 100, 10000]) {
    reset(); S.money = 5000; S.debt = debt; S.up.hotel = 2; S.up.lade = 1; S.up.abo = 1;
    S.led.inc['Verksted'] = 2000; S.led.exp['Deler'] = 500; S.today.served = 7;
    const forecast = dayForecast(); bookDayEnd();
    assert.equal(S.money, forecast.cash, 'cash forecast matches settlement');
    assert.equal(S.led.tax, forecast.tax);
    assert.equal(dayReport().length >= 6, true);
  }
  reset(); S.money = 30000; step(1); assert.equal(S.locs.length, 1, 'no automatic location');
  assert.equal(shopItems().find(i => i.key === 'loc').cost, 30000);
  buy('loc'); assert.equal(S.locs.length, 2); assert.equal(S.money, 0);
  reset(); S.locs[0].bays[0].wear = 91; S.locs[0].bays[0].mode = 'careful'; save();
  const restored = load(); assert.equal(restored.locs[0].bays[0].wear, 91); assert.equal(restored.locs[0].bays[0].mode, 'careful');
  const legacy = fresh(); delete legacy.locs[0].bays[0].wear; delete legacy.today.workSeconds;
  setState(legacy); save(); const migrated = load(); assert.equal(migrated.locs[0].bays[0].wear, 0); assert.equal(migrated.today.workSeconds, 0);
  reset(); S.locs[0].bays[0].mech.fatigue = 75; staffNight(); assert.equal(S.locs[0].bays[0].mech.fatigue, 25);
  console.log('Bestått: vedlikehold, kundetyper, arbeidskvalitet, dagsoppgjør, rapporter, lokasjonskjøp og eldre lagringer.');
} finally { Math.random = originalRandom; }
