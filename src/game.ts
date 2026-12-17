// Kjernen i spillet: kunder kommer, biler fikses, tiden går.

import { ANGRY, ASK_LINES, BONUS, CARS, DAY_LEN, EXTRA_PAY_FACTOR, EXTRA_WORK_FACTOR, HARD_AT, JOBS, JOB_KEYS, LEVELS, MODELS, NAMES, PRICE_MAX, PRICE_MIN, type JobKey } from './data';
import { acceptChance, addRep, demandF, expense, growthF, income, partsRate, payMult, price, repLoss, wage } from './economy';
import { randomEvent, requeue } from './events';
import { checkMissions, milestones } from './missions';
import { endDay, goHard } from './screens';
import { S, cur, equity, markDirty, nextId, qMax, where } from './state';
import type { Ask, Bay, Car, Fault, Loc, Mech } from './types';
import { floatAt, log, toast } from './ui';
import { $, kr, pick, rnd } from './util';
import { acceptsBusinesses, acceptsFleet, acceptsVIP, offersJob, available, customer, MAINTENANCE_COST, MAINTENANCE_TIME, MODES, wear, workMode, warrantyRisk, specialistSpeed } from './workshop';
import type { CustomerKind, WorkMode } from './types';
import { growthStage } from './growth';

// ---------- kunder ----------
export function spawnCar(forceJob: JobKey | null, vip: boolean, L: Loc = cur()): Car | null {
  if (L.queue.length >= qMax(L)) { S.today.rejected++; log('🚫 Køen var full – en kunde kjørte videre.' + where(L)); return null; }
  const pool: JobKey[] = [];
  for (const k of JOB_KEYS) {
    const j = JOBS[k];
    if (!offersJob(L, k, S.up)) continue;
    const w = (k === 'dekk' && (S.rush || S.fx.snow > 0)) ? j.w * 4 : j.w;
    for (let i = 0; i < w; i++) pool.push(k);
  }
  const key = forceJob || pick(pool), j = JOBS[key];
  // Bare ordinære ankomster kan tilfeldig bli VIP, aldri startbilene eller snøværstilbudet.
  vip = acceptsVIP(L) && (vip || (!forceJob && Math.random() < (S.up.app ? 0.10 : 0.04)));
  let patience = (22 + S.up.coffee * 8 + rnd(0, 8)) * (1 + 0.15 * S.up.booking) * (S.up.valet ? 1.1 : 1) * (S.up.showroom ? 1.2 : 1);
  if (vip) patience *= 0.6;
  patience *= 1 - 0.3 * growthStage();
  const fleet = !vip && acceptsFleet(L) && S.up.firma && Math.random() < 0.25;
  const customerKind: CustomerKind = vip || !acceptsBusinesses(L) ? 'private' : fleet ? 'business' : pick(['private', 'private', 'private', 'taxi', 'business'] as const);
  const car: Car = {
    customer: customerKind,
    id: nextId(), job: key, emoji: vip ? '🚘' : pick(CARS), hue: vip ? 0 : Math.floor(rnd(0, 360)),
    model: vip ? 'Veteranbil' : pick(MODELS), owner: fleet ? 'Firmabil' : pick(NAMES), vip, fleet,
    work: j.work * rnd(0.8, 1.3), pay: rnd(...j.pay) * (vip ? 3 : 1), patience, maxP: patience, progress: 0,
    willAsk: Math.random() < 0.3, extraPay: 0, extra: [],
  };
  car.patience *= customer(car).patience; car.maxP = car.patience;
  car.pay *= customer(car).pay;
  L.queue.push(car);
  markDirty();
  return car;
}

function spawnInterval(): number {
  const repF = 0.5 + S.rep / 5;
  // Gi spilleren tid til å lære å prioritere med én lærling de første dagene.
  const dayF = [1.9, 1.5, 1.15][S.day - 1] ?? Math.max(0.45, 1 - (S.day - 1) * 0.05);
  const ad = S.up.ad ? (S.staff.marked ? 0.5 : 0.7) : 1;
  return rnd(4, 8) * dayF / repF * (S.rush ? 0.7 : 1) * (S.fx.snow > 0 ? 0.45 : 1)
    * (1 - 0.25 * growthStage()) * ad * (S.staff.marked ? 0.8 : 1) * growthF()
    / (1 + 0.03 * S.up.brand) / (1 + 0.05 * S.up.sponsor) * demandF();
}

// ---------- timepris ----------
export function setPrice(dir: number): void {
  const p = Math.round((price() + dir * 0.1) * 10) / 10;
  if (p < PRICE_MIN - 1e-9 || p > PRICE_MAX + 1e-9) return;
  S.price = p; markDirty();
}

// ---------- mekanikere ----------
/** Tretthet 0–100 (100 = helt utslitt). */
export const fatigue = (m: Mech): number => m.fatigue ?? 0;
/** Humør 0–100. */
export const morale = (m: Mech): number => m.morale ?? 70;
const clamp100 = (v: number): number => Math.max(0, Math.min(100, v));
/** Slitne mekanikere jobber tregere, glade jobber litt raskere. */
export const mechForm = (m: Mech): number => (1 - 0.45 * fatigue(m) / 100) * (0.85 + 0.3 * morale(m) / 100);
export const moodIcon = (m: Mech): string => { const v = morale(m); return v >= 80 ? '😄' : v >= 60 ? '🙂' : v >= 40 ? '😐' : v >= 20 ? '😟' : '😠'; };

/** Fartsbonuser summeres og flater gradvis ut mot +200 %. Grunnfart påvirkes ikke. */
export function upgradeSpeed(job?: JobKey): number {
  const bonus = 0.2 * S.up.tools + 0.1 * S.up.ai + 0.04 * S.up.lean
    + (S.fx.boost > 0 ? 0.5 : 0) + (S.staff.verksm ? 0.15 : 0)
    + (job === 'feil' && S.up.diag ? 1 : 0) + (job === 'dekk' && S.up.dekkrobot ? 2 : 0);
  return 1 + bonus / (1 + bonus / 2);
}
export function mechRate(m: Mech, job?: JobKey): number {
  return mechForm(m) * LEVELS[m.lvl].speed * specialistSpeed(m.lvl, job) * upgradeSpeed(job);
}
export const canWork = (b: Bay): boolean => available(b) && !!b.mech && !b.car && !(b.sick! > 0) && !(b.rest! > 0);

export const trainCost = (m: Mech): number => (m.lvl === 1 ? 9000 : 25000) * (S.up.skole ? 0.5 : 1);
export function train(idx: number): void {
  const m = cur().bays[idx]?.mech;
  if (!m || m.lvl >= 3 || S.money < trainCost(m)) return;
  expense('Kurs og opplæring', trainCost(m)); m.lvl++; m.morale = clamp100(morale(m) + 15);
  toast(`🎓 ${m.name} er nå ${LEVELS[m.lvl].title.toLowerCase()}! Husk at lønna også går opp.`, 'good');
  markDirty();
}

/** Gi mekanikeren en pause: kan ikke jobbe, men henter seg raskt inn. */
export function rest(idx: number): void {
  const b = cur().bays[idx];
  if (!b?.mech || b.car || b.sick! > 0 || b.rest! > 0) return;
  b.rest = 12; markDirty();
  log(`☕ ${b.mech.name} tar en pause.`);
}
export function bonus(idx: number): void {
  const m = cur().bays[idx]?.mech;
  if (!m || S.money < BONUS) return;
  expense('Bonus', BONUS);
  m.morale = clamp100(morale(m) + 25); m.fatigue = clamp100(fatigue(m) - 10);
  floatAt(document.querySelector(`[data-bay="${idx}"]`), '−' + kr(BONUS), true);
  toast(`💰 ${m.name} fikk bonus og smiler fra øre til øre.`, 'good');
  markDirty();
}

/** Nattens hvile: tretthet går ned, humøret påvirkes, og misfornøyde kan si opp. Returnerer det som skjedde. */
export function staffNight(): string[] {
  const out: string[] = [];
  for (const L of S.locs) for (const b of L.bays) {
    const m = b.mech; if (!m) continue;
    const f = fatigue(m);
    if (f > 80) { m.morale = clamp100(morale(m) - 15); out.push(`😩 ${m.name} gikk hjem helt utslitt${where(L)}.`); }
    else if (f < 40) m.morale = clamp100(morale(m) + 5);
    if (S.up.hytte) m.morale = clamp100(morale(m) + 5);
    m.fatigue = Math.max(0, f - 50);
    if (morale(m) < 20 && Math.random() < (S.up.hytte ? 0.2 : 0.5)) {
      b.mech = null; b.rest = 0;
      out.push(`👋 ${m.name} har fått nok og sa opp${where(L)}. Løftebukken står tom.`);
    }
  }
  return out;
}

function takeCar(L: Loc, bay: Bay, index: number): void {
  bay.car = L.queue.splice(index, 1)[0];
  bay.car.mode = bay.mode ?? 'normal';
  if (bay.car.id === L.nextCar) delete L.nextCar;
  markDirty();
}

/** Ett forhåndsvalg per verksted. Kunden venter fortsatt i den vanlige køen. */
export function chooseCar(id: number): void {
  const L = cur();
  if (!L.queue.some(c => c.id === id)) return;
  if (L.bays.some(canWork)) return assign(id);
  L.nextCar = L.nextCar === id ? undefined : id;
  markDirty();
}

export function assign(id: number, target?: number): void {
  const L = cur(), i = L.queue.findIndex(c => c.id === id);
  const bay = target === undefined ? L.bays.find(canWork) : L.bays[target];
  if (i >= 0 && bay && canWork(bay)) takeCar(L, bay, i);
}

/** Første dag starter uten tidspress, med én enkel jobb og tre valg i køen. */
export function prepareOpening(): void {
  const L = cur();
  if (S.day !== 1 || S.time || S.served || L.queue.length || L.bays.some(b => b.car)) return;
  const first = spawnCar('service', false)!;
  Object.assign(first, { model: 'Sportsbil', hue: 0, customer: 'private', pay: 240, work: 8, willAsk: false, checked: true });
  assign(first.id);
  Object.assign(spawnCar('dekk', false)!, { model: 'SUV', hue: 60, customer: 'private', pay: 130, patience: 25, maxP: 25 });
  Object.assign(spawnCar('brems', false)!, { model: 'Kombi', hue: 120, customer: 'private', pay: 320, patience: 32, maxP: 32 });
  Object.assign(spawnCar('feil', false)!, { model: 'Pickup', hue: 180, customer: 'private', pay: 390, patience: 39, maxP: 39 });
  L.spawn = 24;
}

/** Bilen beholder sin arbeidsmåte. Nye valg gjelder fra neste jobb. */
export function setWorkMode(idx: number, mode: WorkMode): void {
  const b = cur().bays[idx];
  if (!b || !(mode in MODES)) return;
  b.mode = mode; markDirty();
}
export function maintain(idx: number): void {
  const b = cur().bays[idx];
  if (!b || b.maintenance! > 0 || wear(b) <= 0 || S.money < MAINTENANCE_COST) return;
  expense('Planlagt vedlikehold', MAINTENANCE_COST);
  b.maintenance = MAINTENANCE_TIME;
  log(`🛠️ Vedlikehold på løftebukk ${idx + 1}. Arbeidet stanser i ${MAINTENANCE_TIME} sekunder.`);
  markDirty();
}

// ---------- tid ----------
export function tick(dt: number): void {
  S.time += dt;
  for (const k of Object.keys(S.fx) as (keyof typeof S.fx)[]) {
    if (S.fx[k] > 0) { S.fx[k] -= dt; if (S.fx[k] <= 0) { S.fx[k] = 0; markDirty(); } }
  }
  for (const L of S.locs) tickLoc(L, dt);

  S.saleT -= dt;
  if (S.saleT <= 0) { S.saleT = rnd(25, 45); if (S.staff.selger && S.up.bruktbil) carSale(); }

  milestones();
  checkMissions(false);
  if (!S.hard && equity() >= HARD_AT) return goHard();
  if (S.time >= DAY_LEN) return endDay();
  S.ev -= dt;
  if (S.ev <= 0) {
    S.ev = rnd(25 - 10 * growthStage(), 45 - 15 * growthStage()) / Math.sqrt(S.locs.length);
    if (S.time > 5 && S.time < DAY_LEN - 6) randomEvent();
  }
}

function tickLoc(L: Loc, dt: number): void {
  L.spawn -= dt;
  if (L.spawn <= 0) { spawnCar(null, false, L); L.spawn = spawnInterval(); }

  // Reklamasjoner: biler du fikset (eller lot være å fikse) kommer tilbake
  if (L.back?.length) for (let i = L.back.length - 1; i >= 0; i--) {
    const r = L.back[i];
    if ((r.t -= dt) > 0) continue;
    L.back.splice(i, 1);
    comeBack(L, r.car);
  }

  // Kundene i køen mister tålmodigheten
  for (let i = L.queue.length - 1; i >= 0; i--) {
    const c = L.queue[i];
    c.patience -= dt * (S.fx.grumpy > 0 ? 2 : 1);
    if (c.patience <= 0) {
      L.queue.splice(i, 1);
      S.rep = Math.max(0, S.rep - repLoss(0.25 + 0.15 * growthStage()) * customer(c).reputation * (c.warranty ? 2 : 1));
      S.today.lost++;
      if (c.warranty) toast(`😡 ${c.owner} ventet forgjeves på garantireparasjonen og skal anmelde dere.${where(L)}`, 'bad');
      else if (c.fleet) { expense('Kontraktsbot firmaavtale', 400); toast(`🏢 En firmabil ga opp${where(L)}. Kontraktsbot: 400 kr.`, 'bad'); }
      else toast(`😠 ${c.owner} ga opp og dro${where(L)}. ${S.up.laan ? 'Lånebilen dempet skuffelsen litt.' : pick(ANGRY)}`, 'bad');
      markDirty();
    }
  }

  L.bays.forEach((b, idx) => {
    const m = b.mech;
    if (b.maintenance! > 0) {
      const elapsed = Math.min(dt, b.maintenance!);
      S.today.maintenanceSeconds += elapsed;
      if (m) S.today.blockedSeconds += elapsed;
      b.maintenance = Math.max(0, b.maintenance! - dt);
      if (b.maintenance === 0) { b.wear = 0; markDirty(); }
      return;
    }
    if (!available(b)) { if (m) S.today.blockedSeconds += dt; return; }
    if (m) {
      if (b.sick! > 0 || b.rest! > 0 || S.fx.blackout > 0 || b.car?.stuck! > 0 || b.car?.fault) S.today.blockedSeconds += dt;
      else if (!b.car) S.today.idleSeconds += dt;
    }
    if (m && !(b.sick! > 0)) tire(L, b, m, dt);
    if (b.rest! > 0) {
      b.rest! -= dt;
      if (b.rest! <= 0) { b.rest = 0; markDirty(); }
      return;
    }
    if (b.sick! > 0) {
      b.sick! -= dt;
      if (b.sick! <= 0) { b.sick = 0; markDirty(); if (b.mech) toast(`💪 ${b.mech.name} er frisk og tilbake på jobb!`, 'good'); }
      return;
    }
    if (!b.car || !b.mech || S.fx.blackout > 0) return;
    const c = b.car;
    if (c.stuck! > 0) { c.stuck! -= dt; if (c.stuck! <= 0) { c.stuck = 0; markDirty(); } return; }
    if (c.fault) {
      c.fault.t -= dt;
      if (c.fault.t <= 0) keepQuiet(L, c);
      return; // mekanikeren venter på beskjed
    }
    if (!c.ask && !c.checked && !c.warranty && c.progress / c.work > 0.5) findFault(L, b, c);
    if (c.fault) return;
    if (c.ask) {
      c.ask.t -= dt;
      if (c.ask.t <= 0) { c.ask = null; addRep(-0.05); toast(`🤷 ${c.owner} fikk ikke svar på spørsmålet sitt og ble irritert.${where(L)}`, 'bad'); markDirty(); }
    } else if (c.willAsk && !c.asked && c.progress / c.work > 0.25) askExtra(L, c);
    // La spilleren bruke den viste svarfristen også på korte jobber.
    if (c.ask && c.progress >= c.work) { S.today.blockedSeconds += dt; return; }
    S.today.workSeconds += dt;
    const previousWear = wear(b);
    b.wear = Math.min(100, previousWear + dt * 0.22 * (c.mode === 'quick' ? 1.3 : 1));
    if (previousWear === 0 || Math.floor(previousWear / 10) !== Math.floor(b.wear / 10)) markDirty();
    if (b.wear >= 100) { log(`⚠️ Løftebukk ${idx + 1} er utslitt og må vedlikeholdes.${where(L)}`); markDirty(); return; }
    c.progress = Math.min(c.work, c.progress + dt * workMode(c).speed * mechRate(b.mech, c.job));
    if (!c.ask && c.progress >= c.work) finishCar(L, b, idx, c, b.mech);
  });

  if (L.transfers?.length) {
    for (const b of L.bays) {
      if (!canWork(b)) continue;
      b.car = L.transfers.shift()!;
      markDirty();
      if (!L.transfers.length) { delete L.transfers; break; }
    }
  }

  if (L.nextCar !== undefined) {
    const index = L.queue.findIndex(c => c.id === L.nextCar);
    const bay = L.bays.find(canWork);
    if (index < 0) delete L.nextCar;
    else if (bay) takeCar(L, bay, index);
  }

  // Servicerådgiveren kjører inn den mest utålmodige kunden
  if (L.advisor) {
    for (const b of L.bays) {
      if (canWork(b) && L.queue.length) {
        L.queue.sort((a, z) => a.patience - z.patience);
        takeCar(L, b, 0);
      }
    }
  }
}

// ---------- tretthet ----------
const isWorking = (b: Bay): boolean => !!b.car && !(b.car.stuck! > 0) && !b.car.fault && b.car.progress < b.car.work && S.fx.blackout <= 0;
function tire(L: Loc, b: Bay, m: Mech, dt: number): void {
  const f = fatigue(m);
  if (b.rest! > 0) m.fatigue = clamp100(f - dt * 6);
  else if (isWorking(b)) m.fatigue = clamp100(f + dt * 0.85 * (1 + 0.2 * growthStage()) * (S.up.pauserom ? 0.75 : 1));
  else m.fatigue = clamp100(f - dt * 0.6 * (S.up.pauserom ? 2 : 1));
  // Helt utslitte mekanikere kan bli syke
  if (f > 85 && Math.random() < dt * 0.006 * (S.up.hytte ? 0.5 : 1)) {
    b.sick = S.staff.verksm ? 10 : 20; m.fatigue = 40;
    const had = b.car, back = had && requeue(L, had); b.car = null;
    toast(`🤒 ${m.name} har slitt seg ut og må hvile.${had ? (back ? ' Bilen ble satt tilbake i køen.' : ' Køen var full, så kunden dro.') : ''}${where(L)}`, 'bad');
    markDirty();
  }
}

// ---------- skjulte feil ----------
function findFault(L: Loc, b: Bay, c: Car): void {
  c.checked = true;
  const chance = (S.up.diag ? 0.3 : 0.18) + 0.03 * S.up.ai;
  if (Math.random() >= chance) return;
  const keys = (['service', 'brems', 'feil', 'glass', 'elbil'] as JobKey[]).filter(k => {
    const n = JOBS[k].need;
    return k !== c.job && !c.extra.includes(k) && (!n || S.up[n]) && (k !== 'elbil' || c.model === 'Elbil' || c.model === 'Ladehybrid');
  });
  if (!keys.length) return;
  const k = pick(keys), j = JOBS[k];
  const f: Fault = { job: k, work: j.work * rnd(0.5, 0.8) * EXTRA_WORK_FACTOR, pay: rnd(...j.pay) * 0.9 * EXTRA_PAY_FACTOR, t: 12 };
  if (L.advisor) { c.fault = f; callCustomer(L, c, true); return; }
  c.fault = f; markDirty();
  if (L !== cur()) log(`🔍 ${b.mech!.name} fant en skjult feil på ${c.owner}s bil.${where(L)}`);
}
const FAULT_TEXT: Partial<Record<JobKey, string>> = {
  service: 'at oljen er svart og filteret tett', brems: 'slitte bremseklosser', feil: 'en feilkode i motorstyringen',
  glass: 'en steinsprut som sprer seg i frontruta', elbil: 'en svak battericelle',
};
export const faultText = (k: JobKey): string => FAULT_TEXT[k] || JOBS[k].name.toLowerCase();

function callCustomer(L: Loc, c: Car, advisor = false): void {
  const f = c.fault; if (!f) return;
  c.fault = null;
  if (Math.random() < acceptChance(c)) {
    c.work += f.work; c.extraPay = (c.extraPay || 0) + f.pay; c.extra = c.extra.concat(f.job);
    addRep(0.04); S.today.asksYes++;
    toast(`📞 ${c.owner} sa ja til ${JOBS[f.job].name.toLowerCase()}: +${kr(f.pay * payMult())}.${advisor ? ' (servicerådgiveren ringte)' : ''}${where(L)}`, 'good');
  } else {
    addRep(-0.02);
    log(`📞 ${c.owner} takket nei til ${JOBS[f.job].name.toLowerCase()}${price() > 1.1 ? ' – «Altfor dyrt!»' : '.'}${where(L)}`);
  }
  markDirty();
}
function keepQuiet(L: Loc, c: Car): void {
  const f = c.fault; if (!f) return;
  c.fault = null; c.hidden = { job: f.job, work: f.work };
  log(`🤫 Dere sa ikke noe om ${JOBS[f.job].name.toLowerCase()} til ${c.owner}.${where(L)}`);
  markDirty();
}
export function answerFault(idx: number, call: boolean): void {
  const L = cur(), c = L.bays[idx]?.car;
  if (!c?.fault) return;
  if (call) callCustomer(L, c); else keepQuiet(L, c);
}

/** Planlegg at kunden kommer tilbake med en garantijobb. */
function scheduleBack(L: Loc, c: Car, job: JobKey, work: number, why: string): void {
  const car: Car = {
    customer: c.customer, mode: c.mode,
    id: nextId(), job, emoji: c.emoji, hue: c.hue, model: c.model, owner: c.owner, vip: false, fleet: c.fleet,
    work, pay: 0, progress: 0, patience: 0, maxP: 0, willAsk: false, extraPay: 0, extra: [], checked: true, warranty: true,
  };
  car.patience = car.maxP = 30 + S.up.coffee * 6;
  (L.back ||= []).push({ t: rnd(15, 35), car });
  car.model = car.model + ' · ' + why;
}
function comeBack(L: Loc, car: Car): void {
  addRep(-0.15);
  if (L.queue.length >= qMax(L)) {
    addRep(-0.25);
    toast(`😡 ${car.owner} kom tilbake med reklamasjon, men køen var full. Det ble en sint anmeldelse.${where(L)}`, 'bad');
    return;
  }
  L.queue.unshift(car);
  toast(`🔁 ${car.owner} er tilbake: ${JOBS[car.job].name.toLowerCase()} må fikses gratis på garanti.${where(L)}`, 'bad');
  markDirty();
}

function finishCar(L: Loc, b: Bay, idx: number, c: Car, m: Mech): void {
  if (c.warranty) {
    expense('Garantiarbeid (deler)', rnd(...JOBS[c.job].pay) * partsRate());
    S.today.warrantyJobs++;
    addRep(0.05); S.served++; S.today.served++; m.jobs = (m.jobs || 0) + 1;
    log(`🔧 Garantijobben for ${c.owner} er ferdig. Kunden er litt blidere igjen.${where(L)}`);
    b.car = null; markDirty();
    return;
  }
  // Slurv og stillhet kan straffe seg senere
  if (c.hidden && Math.random() < 0.5) scheduleBack(L, c, c.hidden.job, c.hidden.work, 'ignorert feil');
  else if (Math.random() < warrantyRisk(c, fatigue(m), m.lvl)) scheduleBack(L, c, c.job, JOBS[c.job].work * 0.5, `slurv av ${m.name}`);
  const base = c.pay * payMult(), extra = (c.extraPay || 0) * payMult();
  let total = base + extra;
  income(`Verksted – ${JOBS[c.job].name}`, base);
  if (extra) income('Tilleggsarbeid (kundeønsker)', extra);
  expense('Deler (varekost)', total * partsRate());
  S.today.paidJobs++; S.today.repairRevenue += Math.round(base) + Math.round(extra);
  S.today.repairParts += Math.round(total * partsRate());
  S.today.jobs[c.job] = (S.today.jobs[c.job] || 0) + 1;
  if (S.up.vask) { const v = S.up.vaskrobot ? 130 : 60; income('Vask', v); total += v; }
  m.jobs = (m.jobs || 0) + 1;
  if (S.up.skole && m.lvl === 1 && m.jobs >= 15) { m.lvl = 2; toast(`🎓 ${m.name} har lært nok på opplæringssenteret og er nå fagarbeider! Ny lønn: ${kr(wage(m))}/dag.${where(L)}`, 'good'); }
  if (S.up.app) S.rep = Math.min(5, S.rep + 0.02);
  if (S.up.bilpleie && Math.random() < 0.15) { income('Bilpleie & polering', 350); total += 350; log(`✨ ${c.owner} kjøpte polering i tillegg.${where(L)}`); }
  S.served++; S.today.served++;
  S.rep = Math.min(5, S.rep + 0.06 * Math.max(0.15, (1.6 - price()) / 0.6));
  if (L === cur()) floatAt(document.querySelector(`[data-bay="${idx}"]`), '+' + kr(total));
  else floatAt(document.getElementById('tab-' + S.locs.indexOf(L)), '+' + kr(total));
  if (Math.random() < 0.12) log(`⭐ ${c.owner} var fornøyd med ${JOBS[c.job].name.toLowerCase()} på ${c.model.toLowerCase()}en.${where(L)}`);
  b.car = null; markDirty();
}

// ---------- kundeønsker ----------
function askExtra(L: Loc, c: Car): void {
  c.asked = true;
  const keys = JOB_KEYS.filter(k => k !== c.job && k !== 'lakk' && k !== 'dekk' && offersJob(L, k, S.up));
  if (!keys.length) return;
  const k = pick(keys), j = JOBS[k];
  const ask: Ask = { job: k, work: j.work * rnd(0.5, 0.8) * EXTRA_WORK_FACTOR, pay: rnd(...j.pay) * 0.8 * EXTRA_PAY_FACTOR, t: 10, line: pick(ASK_LINES).replace('{j}', j.name.toLowerCase()) };
  if (L.advisor) { acceptAsk(c, ask); log(`🧑‍🔧 Servicerådgiveren solgte inn ${j.name.toLowerCase()} til ${c.owner}.${where(L)}`); return; }
  c.ask = ask; markDirty();
}
function acceptAsk(c: Car, a: Ask): void {
  c.work += a.work; c.extraPay = (c.extraPay || 0) + a.pay; c.extra = (c.extra || []).concat(a.job);
  c.ask = null; S.today.asksYes++; addRep(0.03); markDirty();
}
export function answerAsk(idx: number, yes: boolean): void {
  const b = cur().bays[idx]; if (!b || !b.car || !b.car.ask) return;
  const c = b.car, a = b.car.ask;
  if (yes) { acceptAsk(c, a); floatAt($(`[data-bay="${idx}"]`), `+${kr(a.pay * payMult())}`); }
  else { c.ask = null; markDirty(); log(`🙅 ${c.owner} fikk nei til ${JOBS[a.job].name.toLowerCase()}. Bilen blir ferdig fortere.`); }
}

// ---------- bruktbil ----------
function carSale(): void {
  const model = pick(MODELS).toLowerCase();
  if (Math.random() < 0.15) {
    const loss = rnd(400, 1200);
    expense('Reklamasjon bruktbil', loss);
    toast(`🤝 Reklamasjon! Kunden fant feil på ${model}en vi solgte. Det kostet ${kr(loss)}.`, 'bad');
  } else {
    const p = rnd(500, 1800) * (1 + 0.2 * growthStage());
    income('Bruktbilsalg (margin)', p);
    toast(`🤝 Solgte en brukt ${model} med ${kr(p)} i fortjeneste!`, 'good');
    S.done.sold = (S.done.sold || 0) + 1;
  }
}
