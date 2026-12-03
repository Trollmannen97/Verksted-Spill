// Kjernen i spillet: kunder kommer, biler fikses, tiden går.

import { ANGRY, ASK_LINES, CARS, DAY_LEN, HARD_AT, JOBS, JOB_KEYS, LEVELS, LOCS, MODELS, NAMES, type JobKey } from './data';
import { addRep, expense, growthF, income, partsRate, payMult, repLoss } from './economy';
import { randomEvent } from './events';
import { checkMissions, milestones } from './missions';
import { endDay, goHard, openLoc } from './screens';
import { S, cur, equity, markDirty, nextId, qMax, where } from './state';
import type { Ask, Bay, Car, Loc, Mech } from './types';
import { floatAt, log, toast } from './ui';
import { $, kr, pick, rnd } from './util';

// ---------- kunder ----------
export function spawnCar(forceJob: JobKey | null, vip: boolean, L: Loc = cur()): Car | null {
  if (L.queue.length >= qMax(L)) { log('🚫 Køen var full – en kunde kjørte videre.' + where(L)); return null; }
  const pool: JobKey[] = [];
  for (const k of JOB_KEYS) {
    const j = JOBS[k];
    if (j.need && !S.up[j.need]) continue;
    const w = (k === 'dekk' && (S.rush || S.fx.snow > 0)) ? j.w * 4 : j.w;
    for (let i = 0; i < w; i++) pool.push(k);
  }
  const key = forceJob || pick(pool), j = JOBS[key];
  if (!vip && S.up.app && Math.random() < 0.06) vip = true;
  let patience = (24 + S.up.coffee * 8 + rnd(0, 8)) * (1 + 0.15 * S.up.booking) * (S.up.valet ? 1.1 : 1) * (S.up.showroom ? 1.2 : 1);
  if (vip) patience *= 0.6;
  if (S.hard) patience *= 0.7;
  const fleet = !vip && S.up.firma && Math.random() < 0.25;
  const car: Car = {
    id: nextId(), job: key, emoji: vip ? '🚘' : pick(CARS), hue: vip ? 0 : Math.floor(rnd(0, 360)),
    model: vip ? 'Veteranbil' : pick(MODELS), owner: fleet ? 'Firmabil' : pick(NAMES), vip, fleet,
    work: j.work * rnd(0.8, 1.3), pay: rnd(...j.pay) * (vip ? 3 : 1), patience, maxP: patience, progress: 0,
    willAsk: Math.random() < 0.3, extraPay: 0, extra: [],
  };
  L.queue.push(car);
  markDirty();
  return car;
}

function spawnInterval(): number {
  const repF = 0.5 + S.rep / 5;
  const dayF = Math.max(0.45, 1 - (S.day - 1) * 0.05);
  const ad = S.up.ad ? (S.staff.marked ? 0.5 : 0.7) : 1;
  return rnd(4, 8) * dayF / repF * (S.rush ? 0.7 : 1) * (S.fx.snow > 0 ? 0.45 : 1)
    * (S.hard ? 0.75 : 1) * ad * (S.staff.marked ? 0.8 : 1) * growthF()
    / (1 + 0.03 * S.up.brand) / (1 + 0.05 * S.up.sponsor);
}

// ---------- mekanikere ----------
export function mechRate(m: Mech): number {
  return LEVELS[m.lvl].speed * (1 + 0.2 * S.up.tools) * (S.fx.boost > 0 ? 1.5 : 1) * (S.staff.verksm ? 1.15 : 1)
    * (1 + 0.1 * S.up.ai) * (1 + 0.04 * S.up.lean);
}
const canWork = (b: Bay): boolean => !!b.mech && !b.car && !(b.sick! > 0);

export const trainCost = (m: Mech): number => m.lvl * 600 * (S.up.skole ? 0.5 : 1);
export function train(idx: number): void {
  const m = cur().bays[idx]?.mech;
  if (!m || m.lvl >= 3 || S.money < trainCost(m)) return;
  expense('Kurs og opplæring', trainCost(m)); m.lvl++;
  toast(`🎓 ${m.name} er nå ${LEVELS[m.lvl].title.toLowerCase()}! Husk at lønna også går opp.`, 'good');
  markDirty();
}

/** Kjør en bil fra køen inn på første ledige løftebukk. */
export function assign(id: number): void {
  const L = cur(), i = L.queue.findIndex(c => c.id === id);
  if (i < 0) return;
  const bay = L.bays.find(canWork);
  if (!bay) { toast(L.bays.some(b => !b.mech) ? 'Alle mekanikere er opptatt. Ansett flere i butikken!' : 'Alle løftebukker er opptatt.', 'bad'); return; }
  bay.car = L.queue.splice(i, 1)[0];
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
  const next = LOCS[S.locs.length];
  if (next && next.at && equity() >= next.at) return openLoc(next);
  if (S.time >= DAY_LEN) return endDay();
  S.ev -= dt;
  if (S.ev <= 0) {
    S.ev = (S.hard ? rnd(15, 30) : rnd(25, 45)) / Math.sqrt(S.locs.length);
    if (S.time > 5 && S.time < DAY_LEN - 6) randomEvent();
  }
}

function tickLoc(L: Loc, dt: number): void {
  L.spawn -= dt;
  if (L.spawn <= 0) { spawnCar(null, false, L); L.spawn = spawnInterval(); }

  // Kundene i køen mister tålmodigheten
  for (let i = L.queue.length - 1; i >= 0; i--) {
    const c = L.queue[i];
    c.patience -= dt * (S.fx.grumpy > 0 ? 2 : 1);
    if (c.patience <= 0) {
      L.queue.splice(i, 1);
      S.rep = Math.max(0, S.rep - repLoss(S.hard ? 0.4 : 0.25));
      S.today.lost++;
      if (c.fleet) { expense('Kontraktsbot firmaavtale', 400); toast(`🏢 En firmabil ga opp${where(L)}. Kontraktsbot: 400 kr.`, 'bad'); }
      else toast(`😠 ${c.owner} ga opp og dro${where(L)}. ${S.up.laan ? 'Lånebilen dempet skuffelsen litt.' : pick(ANGRY)}`, 'bad');
      markDirty();
    }
  }

  L.bays.forEach((b, idx) => {
    if (b.sick! > 0) {
      b.sick! -= dt;
      if (b.sick! <= 0) { b.sick = 0; markDirty(); if (b.mech) toast(`💪 ${b.mech.name} er frisk og tilbake på jobb!`, 'good'); }
      return;
    }
    if (!b.car || !b.mech || S.fx.blackout > 0) return;
    const c = b.car;
    if (c.stuck! > 0) { c.stuck! -= dt; if (c.stuck! <= 0) { c.stuck = 0; markDirty(); } return; }
    if (c.ask) {
      c.ask.t -= dt;
      if (c.ask.t <= 0) { c.ask = null; addRep(-0.05); toast(`🤷 ${c.owner} fikk ikke svar på spørsmålet sitt og ble irritert.${where(L)}`, 'bad'); markDirty(); }
    } else if (c.willAsk && !c.asked && c.progress / c.work > 0.25) askExtra(L, c);
    c.progress += dt * mechRate(b.mech) * (c.job === 'feil' && S.up.diag ? 2 : 1) * (c.job === 'dekk' && S.up.dekkrobot ? 3 : 1);
    if (c.progress >= c.work) finishCar(L, b, idx, c, b.mech);
  });

  // Servicerådgiveren kjører inn den mest utålmodige kunden
  if (L.advisor) {
    for (const b of L.bays) {
      if (canWork(b) && L.queue.length) {
        L.queue.sort((a, z) => a.patience - z.patience);
        b.car = L.queue.shift()!; markDirty();
      }
    }
  }
}

function finishCar(L: Loc, b: Bay, idx: number, c: Car, m: Mech): void {
  const base = c.pay * payMult(), extra = (c.extraPay || 0) * payMult();
  c.ask = null; // jobben ble ferdig før kunden fikk svar
  let total = base + extra;
  income(`Verksted – ${JOBS[c.job].name}`, base);
  if (extra) income('Tilleggsarbeid (kundeønsker)', extra);
  expense('Deler (varekost)', total * partsRate());
  S.today.jobs[c.job] = (S.today.jobs[c.job] || 0) + 1;
  if (S.up.vask) { const v = S.up.vaskrobot ? 130 : 60; income('Vask', v); total += v; }
  m.jobs = (m.jobs || 0) + 1;
  if (S.up.skole && m.lvl === 1 && m.jobs >= 15) { m.lvl = 2; toast(`🎓 ${m.name} har lært nok på opplæringssenteret og er nå fagarbeider!${where(L)}`, 'good'); }
  if (S.up.app) S.rep = Math.min(5, S.rep + 0.02);
  if (S.up.bilpleie && Math.random() < 0.15) { income('Bilpleie & polering', 350); total += 350; log(`✨ ${c.owner} kjøpte polering i tillegg.${where(L)}`); }
  S.served++; S.today.served++;
  S.rep = Math.min(5, S.rep + 0.06);
  if (L === cur()) floatAt(document.querySelector(`[data-bay="${idx}"]`), '+' + kr(total));
  else floatAt(document.getElementById('tab-' + S.locs.indexOf(L)), '+' + kr(total));
  if (Math.random() < 0.12) log(`⭐ ${c.owner} var fornøyd med ${JOBS[c.job].name.toLowerCase()} på ${c.model.toLowerCase()}en.${where(L)}`);
  b.car = null; markDirty();
}

// ---------- kundeønsker ----------
function askExtra(L: Loc, c: Car): void {
  c.asked = true;
  const keys = JOB_KEYS.filter(k => { const n = JOBS[k].need; return k !== c.job && k !== 'lakk' && k !== 'dekk' && (!n || S.up[n]); });
  if (!keys.length) return;
  const k = pick(keys), j = JOBS[k];
  const ask: Ask = { job: k, work: j.work * rnd(0.5, 0.8), pay: rnd(...j.pay) * 0.8, t: 10, line: pick(ASK_LINES).replace('{j}', j.name.toLowerCase()) };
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
    const p = rnd(500, 1800) * (S.hard ? 1.2 : 1);
    income('Bruktbilsalg (margin)', p);
    toast(`🤝 Solgte en brukt ${model} med ${kr(p)} i fortjeneste!`, 'good');
    S.done.sold = (S.done.sold || 0) + 1;
  }
}
