import assert from 'node:assert/strict';
import { fresh, setState, S, load, save } from '../src/state.ts';
import { prepareOpening, chooseCar, spawnCar, assign, tick, maintain, setWorkMode, staffNight, train, upgradeSpeed, answerAsk, answerFault } from '../src/game.ts';
import { offersJob, available, CUSTOMERS, warrantyRisk } from '../src/workshop.ts';
import { acceptChance, bookDayEnd, dayForecast, partsRate, wage, wagesStaff, employmentCost } from '../src/economy.ts';
import { averageRevenue, growthStage, operatingRevenue } from '../src/growth.ts';
import { dayReport } from '../src/report.ts';
import { JOBS, LEVELS, LOCS, STAFF, ADVISOR_WAGE, SAVE_KEY } from '../src/data.ts';
import { endDay } from '../src/screens.ts';
import { shopItems, buy } from '../src/shop.ts';
const element = () => ({ style: {}, classList: { toggle() {}, add() {} }, children: [], prepend() {}, querySelectorAll: () => [], innerHTML: '', getBoundingClientRect: () => ({left: 0, top: 0, width: 0}), appendChild() {}, remove() {} });
globalThis.document = { querySelector: () => element(), getElementById: () => null, createElement: element, body: element() };
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) };
const originalRandom = Math.random;
Math.random = () => 0.99;
function reset() { setState(fresh()); S.hard = true; S.hist = [{day:0,inc:60000,exp:0,tax:0,net:60000,cash:0}]; S.ev = 1e6; S.locs[0].spawn = 1e6; }
function step(seconds) { for (let t = 0; t < seconds; t += 0.25) tick(0.25); }
try {
  reset();
  S.money = 2000000;
  const site = S.locs[0];
  const unlocked = key => shopItems().find(item => item.key === key).ok;
  assert.equal(spawnCar('service', false).customer, 'private');
  buy('lift');
  assert.equal(spawnCar('service', false).customer, 'business');
  assert.equal(unlocked('firma'), false);
  buy('lift');
  assert.equal(unlocked('firma'), true);
  assert.equal(offersJob(site, 'reim', S.up), false);
  buy('lift');
  assert.equal(offersJob(site, 'reim', S.up), true);
  assert.equal(spawnCar('service', true).vip, false);
  buy('lift');
  assert.equal(spawnCar('service', true).vip, true);
  assert.equal(unlocked('loc'), false);
  buy('lift');
  const beforeSeventh = S.money;
  buy('lift');
  assert.equal(S.money, beforeSeventh);
  assert.equal(site.bays.length, 6);
  assert.equal(unlocked('loc'), true);
  buy('loc');
  assert.equal(offersJob(S.locs[1], 'reim', S.up), false);
  assert.equal(unlocked('loc'), false);

  // Real opening, reserving and cancelling the next job, and resuming mid-repair.
  setState(fresh()); prepareOpening(); prepareOpening();
  const opening = S.locs[0];
  assert.equal(opening.bays[0].car.job, 'service');
  assert.equal(opening.queue.length, 3);
  const [first, second] = opening.queue;
  chooseCar(first.id);
  chooseCar(first.id);
  assert.equal(opening.nextCar, undefined);
  chooseCar(first.id);
  chooseCar(second.id);
  assert.equal(opening.nextCar, second.id);
  step(4); save();
  const restoredOpening = load();
  assert.deepEqual(restoredOpening.locs[0].queue, opening.queue);
  assert.deepEqual(restoredOpening.locs[0].bays[0].car, opening.bays[0].car);
  assert.equal(restoredOpening.locs[0].nextCar, second.id);
  assert.equal(restoredOpening.time, 4);
  setState(restoredOpening);
  step(5);
  assert.equal(S.locs[0].bays[0].car.id, second.id);
  assert.equal(S.locs[0].nextCar, undefined);
  assert.equal(S.today.served, 1);
  chooseCar(first.id);
  S.locs[0].queue[0].patience = 0.1;
  step(.25);
  assert.equal(S.locs[0].nextCar, undefined, 'expired priority clears');

  reset();
  const short = spawnCar('dekk', false);
  Object.assign(short, {work: 1, progress: .9, checked: true, willAsk: true});
  assign(short.id); step(2);
  assert.equal(short.progress, short.work);
  assert.ok(short.ask, 'a short repair keeps the decision available');
  assert.equal(S.served, 0);
  answerAsk(0, false); step(.25);
  assert.equal(S.served, 1);

  reset();
  const bay = S.locs[0].bays[0]; bay.wear = 100;
  const car = spawnCar('service', false); assign(car.id);
  assert.equal(bay.car, null, 'broken lift cannot accept cars');
  const cash = S.money; maintain(0); assert.equal(S.money, cash - 150);
  maintain(0); assert.equal(S.money, cash - 150, 'no duplicate charge');
  step(10); assert.equal(bay.wear, 0); assert.ok(available(bay));
  assign(car.id); assert.equal(bay.car, car);
  setWorkMode(0, 'quick'); assert.equal(car.mode, 'normal', 'current repair stays locked');
  assert.equal(bay.mode, 'quick', 'mode prepared for the next car');
  const progress = car.progress; maintain(0); // no wear yet, no charge
  assert.equal(bay.maintenance, 0);
  step(1); assert.ok(car.progress > progress); assert.ok(bay.wear > 0);
  maintain(0); const stopped = car.progress; step(5); assert.equal(car.progress, stopped, 'maintenance pauses work');
  step(5); assert.equal(bay.wear, 0);
  reset(); S.money = 0; S.locs[0].bays[0].wear = 90; maintain(0); assert.equal(S.locs[0].bays[0].maintenance, undefined);

  // Customer properties affect generated cars and quote acceptance.
  reset(); S.money = 2000; buy('lift'); const business = spawnCar('service', false);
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

  // Experienced mechanics finish demanding work faster and prevent actual return jobs.
  const progressBySkill = (level,job) => {
    reset(); S.locs[0].bays[0].mech.lvl=level;
    const c=spawnCar(job,false);c.work=1000;c.checked=true;c.willAsk=false;
    assign(c.id);step(1);return c.progress;
  };
  assert.ok(progressBySkill(2,'service')>progressBySkill(1,'service'));
  assert.ok(progressBySkill(3,'service')>progressBySkill(2,'service'));
  for(const job of ['brems','feil','lakk','elbil']) {
    assert.ok(progressBySkill(2,job)>progressBySkill(2,'service'));
    assert.ok(progressBySkill(3,job)>progressBySkill(3,'service'));
  }
  for(const level of [1,2,3]) {
    reset();Math.random=()=>0.02;S.locs[0].bays[0].mech.lvl=level;
    const c=spawnCar('service',false);c.work=0.01;c.checked=true;c.willAsk=false;
    assign(c.id);step(.25);
    assert.equal(S.locs[0].back?.length??0,level===1?1:0,'skill must reduce return-job risk');
    reset();S.locs[0].bays[0].mech.lvl=level;
    const ignored=spawnCar('service',false);ignored.work=0.01;ignored.checked=true;ignored.willAsk=false;ignored.hidden={job:'brems',work:1};
    assign(ignored.id);step(.25);assert.equal(S.locs[0].back.length,1,'skill cannot cancel ignored faults');
  }
  assert.equal(employmentCost(3000),3843);

  // The cash milestone alone must not change a small workshop's costs or customers.
  setState(fresh()); S.money=10000; S.hist=[{day:1,inc:2000,exp:0,tax:0,net:2000,cash:10000}];
  const normalWage=wage({lvl:1}), normalForecast=dayForecast();
  tick(0.25); assert.equal(S.hard,true);assert.equal(growthStage(),0);
  assert.equal(wage({lvl:1}),normalWage);assert.equal(dayForecast().cash,normalForecast.cash);
  const record = value => ({day:1,inc:value,exp:0,tax:0,net:value,cash:0});
  for(const [revenue,expected] of [[0,0],[6000,0],[33000,0.5],[60000,1],[100000,1]]) {
    S.hist=[record(revenue)];assert.equal(growthStage(),expected);
    assert.equal(wage({lvl:3}),Math.round(3000*(1+0.6*expected)));
  }
  S.hist=[record(6000),record(33000),record(60000)];assert.equal(growthStage(),0.5);
  S.hist.unshift(record(1000000));assert.equal(growthStage(),0.5,'use only three most recent days');
  S.hist=[{...record(100000),operatingRevenue:2000}];assert.equal(growthStage(),0,'ignore historical bonuses');
  S.led.inc={Verksted:2000,Oppdragsbonus:50000,Tips:300,'Premiepenger racing':5000};assert.equal(operatingRevenue(),2000);
  const stage=growthStage();S.money=999999;S.debt=50000;S.led.inc.Verksted=500000;
  assert.equal(growthStage(),stage,'cash, debt and intraday revenue cannot alter wage rates');
  S.hist=[record(33000)];S.led.inc={Verksted:10000};
  const middle=dayForecast();bookDayEnd();assert.equal(S.money,middle.cash);assert.equal(S.led.tax,middle.tax);
  assert.equal(S.led.exp['Husleie hovedverksted'],750);
  save();setState(load());assert.equal(growthStage(),0.5,'growth survives reload');

  // Settlement stores operating revenue, excluding one-off rewards, for the next day.
  setState(fresh());S.money=100000;S.hard=true;S.hist=[record(2000)];
  S.led.inc={Verksted:60000,Oppdragsbonus:50000,Tips:300};endDay();
  assert.equal(S.hist.at(-1).operatingRevenue,60000);assert.equal(S.day,2);
  assert.ok(Math.abs(growthStage()-(31000-6000)/54000)<1e-10);
  setState(fresh());assert.equal(shopItems().find(i=>i.key==='lift').cost,2000);
  S.money=3000;buy('lift');buy('hire1');assert.equal(S.money,0);assert.equal(S.locs[0].bays.length,2);
  assert.equal(shopItems().find(i=>i.key==='lift').cost,8250,'later lift prices retained');

  // Both kinds of extra work take 25% longer and pay 25% less than before.
  reset(); Math.random = () => 0;
  let extraCar = spawnCar('service', false); extraCar.work = 100; extraCar.progress = 30; extraCar.checked = true;
  assign(extraCar.id); step(0.25);
  let extra = extraCar.ask; assert.ok(extra);
  assert.equal(extra.work, JOBS[extra.job].work * 0.5 * 1.25);
  assert.equal(extra.pay, JOBS[extra.job].pay[0] * 0.8 * 0.75);
  answerAsk(0, true); assert.equal(extraCar.work, 100 + extra.work); assert.equal(extraCar.extraPay, extra.pay);
  reset(); extraCar = spawnCar('service', false); extraCar.work = 100; extraCar.progress = 60; extraCar.willAsk = false;
  assign(extraCar.id); step(0.25);
  extra = extraCar.fault; assert.ok(extra);
  assert.equal(extra.work, JOBS[extra.job].work * 0.5 * 1.25);
  assert.equal(extra.pay, JOBS[extra.job].pay[0] * 0.9 * 0.75);
  answerFault(0, true); assert.equal(extraCar.work, 100 + extra.work); assert.equal(extraCar.extraPay, extra.pay);

  // Parts rise by five percentage points at every legal upgrade level.
  for (const lager of [false, true]) for (let level=0;level<=3;level++) {
    reset(); S.up.lager = lager; S.up.autodeler = level;
    const oldRate = Math.max(0.15, (lager ? 0.28 : 0.33) - 0.02 * level);
    assert.ok(Math.abs(partsRate() - oldRate - 0.05) < 1e-10);
  }
  reset(); S.hard = false;
  for(let level=1;level<=3;level++) assert.equal(wage({lvl:level}), LEVELS[level].wage);
  S.hard = true;
  for(let level=1;level<=3;level++) assert.equal(wage({lvl:level}), Math.round(LEVELS[level].wage * (level >= 2 ? 1.6 : 2.25)));
  S.staff.admin=true;S.locs[0].advisor=true;
  assert.equal(wagesStaff(),Math.round(STAFF.admin.wage*2.25)+Math.round(ADVISOR_WAGE*2.25));
  reset(); S.up.lean=0;const speed0=upgradeSpeed();S.up.lean=1;const speed1=upgradeSpeed();S.up.lean=2;const speed2=upgradeSpeed();
  assert.equal(speed0,1);assert.ok(speed2>speed1);assert.ok(speed2-speed1<speed1-speed0);
  S.up.tools=5;S.up.ai=3;S.up.lean=1000;S.up.diag=true;S.up.dekkrobot=true;S.staff.verksm=true;S.fx.boost=10;
  for(const job of ['service','feil','dekk']) assert.ok(upgradeSpeed(job)<3);
  assert.ok(upgradeSpeed('dekk')>upgradeSpeed('service'));

  // Operating fees scale by sites and inflation; consumables exclude warranty jobs.
  reset(); S.day=14;S.locs.push({...S.locs[0],name:'Lillestrøm'});S.up.diag=true;S.up.lakk=true;S.up.vask=true;S.up.dekkrobot=true;S.up.vaskrobot=true;
  S.today.paidJobs=3;S.today.served=5;
  const feesForecast=dayForecast();bookDayEnd();
  assert.equal(S.money,feesForecast.cash);
  assert.equal(S.led.exp['Forbruksmateriell'],60);
  assert.equal(S.led.exp['Utstyrsdrift – Diagnoseverktøy'],Math.round(100*2*1.13));
  assert.equal(S.led.exp['Utstyrsdrift – Lakkboks'],Math.round(600*2*1.13));
  assert.equal(S.led.exp['Utstyrsdrift – Vaskehall'],Math.round(400*2*1.13));
  assert.equal(S.led.exp['Utstyrsdrift – Dekkskiftrobot'],Math.round(650*2*1.13));
  assert.equal(S.led.exp['Utstyrsdrift – Vaskerobot'],Math.round(500*2*1.13));
  reset();bookDayEnd();assert.equal(S.led.exp['Forbruksmateriell'],undefined);assert.equal(S.led.exp['Utstyrsdrift – Diagnoseverktøy'],undefined);

  // Discounted investments charge the intended amount and keep the existing effects.
  reset();S.up.lager=true;S.money=105000;
  for(const cost of [15000,30000,60000]) {
    assert.equal(shopItems().find(i=>i.key==='autodeler').cost,cost);buy('autodeler');
  }
  assert.equal(S.money,0);assert.equal(S.up.autodeler,3);assert.equal(partsRate(),0.27);
  S.money=1000000;buy('autodeler');assert.equal(S.up.autodeler,3);assert.equal(S.money,1000000);
  reset();S.hard=false;S.money=10000;buy('advisor');assert.equal(S.money,0);assert.equal(S.locs[0].advisor,true);
  assert.equal(wagesStaff(),400);S.hard=true;assert.equal(wagesStaff(),900);
  const advisorForecast=dayForecast();bookDayEnd();assert.equal(S.led.exp['Lønn kontor og ledelse'],900);assert.equal(S.money,advisorForecast.cash);
  reset();S.money=50000;buy('skole');assert.equal(S.money,0);assert.equal(S.up.skole,true);
  const apprentice=S.locs[0].bays[0].mech;S.money=4500;train(0);assert.equal(apprentice.lvl,2);assert.equal(S.money,0);

  // Forecast must match real settlement, including loans, rent, tax and passive income.
  Math.random = () => 0.99;
  for (const debt of [0, 100, 10000]) {
    reset(); S.money = 5000; S.debt = debt; S.up.hotel = 2; S.up.lade = 1; S.up.abo = 1;
    S.led.inc['Verksted'] = 2000; S.led.exp['Deler'] = 500; S.today.served = 7; S.today.paidJobs = 5; S.up.diag=true; S.up.vask=true;
    const forecast = dayForecast(); bookDayEnd();
    assert.equal(S.money, forecast.cash, 'cash forecast matches settlement');
    assert.equal(S.led.tax, forecast.tax);
    assert.equal(dayReport().length >= 6, true);
  }
  reset(); S.money = 200000; buy('loc');
  assert.equal(S.locs.length,1,'cash alone must not unlock expansion');
  assert.equal(S.money,200000);
  for (let i = 1; i < 6; i++) buy('lift');
  assert.equal(S.locs[0].bays.length,6);
  S.money = 199999; step(1); assert.equal(S.locs.length, 1, 'no automatic location');
  assert.deepEqual(LOCS.slice(1).map(L=>L.price),[200000,400000,700000,1000000]);
  buy('loc'); assert.equal(S.locs.length,1,'cannot expand without enough cash'); assert.equal(S.money,199999);
  S.money=200000;assert.equal(shopItems().find(i => i.key === 'loc').cost, 200000);
  buy('loc'); assert.equal(S.locs.length, 2); assert.equal(S.money, 0);
  assert.equal(shopItems().find(i => i.key === 'loc').cost,400000);
  reset();S.hard=false;assert.equal(wage({lvl:3}),3000);S.hard=true;assert.equal(wage({lvl:3}),4800);
  reset();S.money=8999;train(0);assert.equal(S.locs[0].bays[0].mech.lvl,1);
  S.money=9000;train(0);assert.equal(S.locs[0].bays[0].mech.lvl,2);assert.equal(S.money,0);
  S.money=25000;train(0);assert.equal(S.locs[0].bays[0].mech.lvl,3);assert.equal(S.money,0);
  reset();S.locs[0].bays[0].mech=null;S.money=39999;buy('hire3');assert.equal(S.locs[0].bays[0].mech,null);
  S.money=40000;buy('hire3');assert.equal(S.locs[0].bays[0].mech.lvl,3);assert.equal(S.money,0);

  reset();S.day=14;S.up.ownHQ=true;
  const propertyForecast=dayForecast();bookDayEnd();assert.equal(S.money,propertyForecast.cash);
  assert.equal(S.led.exp['Husleie hovedverksted'],undefined);
  assert.equal(S.led.exp['Eiendomsdrift og kommunale avgifter'],Math.round(600*1.13));
  assert.equal(S.led.exp['Renhold og sikkerhet'],Math.round(500*1.13));
  assert.equal(S.led.exp['HMS, kontroll og sertifisering'],Math.round(750*1.13));
  reset(); S.locs[0].bays[0].wear = 91; S.locs[0].bays[0].mode = 'careful'; save();
  const restored = load(); assert.equal(restored.locs[0].bays[0].wear, 91); assert.equal(restored.locs[0].bays[0].mode, 'careful');
  const legacy = fresh(); delete legacy.locs[0].bays[0].wear; delete legacy.today.workSeconds;
  localStorage.setItem(SAVE_KEY, JSON.stringify(legacy)); const migrated = load(); assert.equal(migrated.locs[0].bays[0].wear, 0); assert.equal(migrated.today.workSeconds, 0);
  reset(); S.locs[0].bays[0].mech.fatigue = 75; staffNight(); assert.equal(S.locs[0].bays[0].mech.fatigue, 25);
  // Exercise the real day settlement and save handling at the bankruptcy boundary.
  for (const balance of [-3000, -10000, -10001]) {
    setState(fresh());
    S.money += balance - dayForecast().cash;
    save(); assert.ok(storage.has(SAVE_KEY));
    endDay(); assert.equal(S.money,balance);
    if (balance >= -10000) {
      assert.equal(S.day,2,'negative cash within the limit must allow another day');
      assert.equal(JSON.parse(storage.get(SAVE_KEY)).money,balance,'progress must be saved');
    } else {
      assert.equal(S.day,1,'bankruptcy stops day progression');
      assert.equal(load(),null,'bankruptcy clears the playable save');
      assert.equal(JSON.parse(storage.get(SAVE_KEY)).ended,true,'bankruptcy prevents reloading legacy saves');
    }
  }
  console.log('Bestått: åpning, køvalg, svarfrist, gjenopptak, vedlikehold, kundetyper, arbeidskvalitet, dagsoppgjør, rapporter, lokasjonskjøp og eldre lagringer.');
} finally { Math.random = originalRandom; }
