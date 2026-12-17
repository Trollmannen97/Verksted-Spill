// Oppdrag (daglige og langsiktige) og milepæler.

import { JOBS, JOB_KEYS, MAX_BAYS, MAX_CHAIN_BAYS, STAFF_KEYS } from './data';
import { addRep, income } from './economy';
import { S, allBays, equity, markDirty } from './state';
import type { Mission } from './types';
import { floatAt, toast } from './ui';
import { $, kr, pick, sum } from './util';

import { offersJob } from './workshop';

const unlockedJobs = () => JOB_KEYS.filter(k => S.locs.some(L => offersJob(L, k, S.up)));

interface DailyDef {
  type: string;
  make: (day: number) => Omit<Mission, 'type'>;
  prog: (m: Mission) => number;
  /** Feiler oppdraget med en gang dette blir sant. */
  fail?: () => boolean;
  /** Sjekkes først ved dagens slutt. */
  atEnd?: boolean;
}

const DAILY: DailyDef[] = [
  { type: 'serve',
    make: d => { const t = Math.min(45, Math.round((4 + d) * Math.sqrt(S.locs.length))); return { text: `Fiks ${t} biler i dag`, target: t, reward: 120 * t }; },
    prog: () => S.today.served },
  { type: 'rev',
    make: d => { const t = Math.round((1500 + d * 500) * Math.sqrt(S.locs.length) / 100) * 100; return { text: `Få ${kr(t)} i driftsinntekter i dag`, target: t, reward: Math.round(t * 0.25 / 50) * 50 }; },
    prog: () => sum(S.led.inc) - (S.led.inc['Oppdragsbonus'] || 0) },
  { type: 'job',
    make: d => { const k = pick(unlockedJobs()), t = 3 + Math.floor(d / 3); return { text: `Fullfør ${t} × ${JOBS[k].name.toLowerCase()} i dag`, target: t, reward: 250 * t, job: k }; },
    prog: m => (m.job && S.today.jobs[m.job]) || 0 },
  { type: 'nolost',
    make: d => ({ text: 'Ingen kunder skal gi opp i dag (og minst 5 biler fikset)', target: 5, reward: 800 + d * 100 }),
    prog: () => S.today.served, fail: () => S.today.lost > 0, atEnd: true },
  { type: 'asks',
    make: () => ({ text: 'Si ja til 3 kundeønsker i dag', target: 3, reward: 900 }),
    prog: () => S.today.asksYes },
];

const LONGP: Record<string, () => number> = {
  mester: () => allBays().filter(b => b.mech && b.mech.lvl === 3).length,
  bays: () => allBays().length,
  staff: () => STAFF_KEYS.filter(k => S.staff[k]).length,
  cash: () => Math.max(0, Math.round(equity())),
  served: () => S.served,
};

export function newDaily(): Mission {
  const t = S.day === 1 ? DAILY[0] : pick(DAILY);
  const mission = t.make(S.day);
  return { type: t.type, ...mission, reward: Math.round(mission.reward * 0.8) };
}

export function makeLong(): Mission {
  const l = S.longLvl, st = Math.min(6, 1 + l);
  const opts: Mission[] = [
    { type: 'mester', target: 1 + l, text: l ? `Ha ${1 + l} mestere samtidig` : 'Få din første mester på laget', reward: 1500 + 800 * l },
    { type: 'bays', target: 3 + 2 * l, text: `Ha ${3 + 2 * l} løftebukker totalt`, reward: 1200 + 900 * l },
    { type: 'staff', target: st, text: `Ha ${st} ansatt${st > 1 ? 'e' : ''} i kontor og ledelse`, reward: 1500 + 700 * l },
    { type: 'cash', target: 5000 * (1 + l) * (1 + l), text: `Ha ${kr(5000 * (1 + l) * (1 + l))} i egenkapital (kasse minus gjeld)`, reward: 1000 + 1000 * l },
    { type: 'served', target: 25 * (1 + l), text: `Fiks ${25 * (1 + l)} biler totalt`, reward: 1000 + 800 * l },
  ].filter(o => LONGP[o.type]() < o.target &&
    (!['bays', 'mester'].includes(o.type) || o.target <= MAX_CHAIN_BAYS));
  const first = S.day === 1 && !l && opts.find(o => o.type === 'served');
  const o = first || (opts.length ? pick(opts) : { type: 'served', target: S.served + 50, text: `Fiks ${S.served + 50} biler totalt`, reward: 3000 });
  return { ...o, long: true };
}

export function mProg(m: Mission): number {
  if (m.long) return LONGP[m.type]();
  const d = DAILY.find(x => x.type === m.type);
  return d ? d.prog(m) : 0;
}

/** final = true ved dagens slutt (da sjekkes også «atEnd»-oppdrag). */
export function checkMissions(final: boolean): void {
  for (const m of S.missions) {
    if (m.done || m.failed) continue;
    const d = m.long ? undefined : DAILY.find(x => x.type === m.type);
    if (d?.fail?.()) { m.failed = true; toast(`🎯 Oppdrag feilet: ${m.text}`, 'bad'); markDirty(); continue; }
    if (d?.atEnd && !final) continue;
    if (mProg(m) >= m.target) {
      m.done = true; income('Oppdragsbonus', m.reward); addRep(0.1);
      S.done.missions = (S.done.missions || 0) + 1;
      toast(`🎯 Oppdrag fullført: ${m.text}! +${kr(m.reward)}`, 'good');
      floatAt($('#missions'), '+' + kr(m.reward)); markDirty();
    }
  }
  const i = S.missions.findIndex(m => m.long && m.done);
  if (i >= 0 && !final) { S.longLvl++; S.missions[i] = makeLong(); markDirty(); }
}

// ---------- milepæler ----------
const GOALS: [string, string, () => boolean][] = [
  ['first', 'Første bil fikset! 🎉', () => S.served >= 1],
  ['ten', '10 biler fikset – ryktet sprer seg.', () => S.served >= 10],
  ['fifty', '50 biler! Du er et etablert verksted.', () => S.served >= 50],
  ['k10', '10 000 kr i egenkapital 💰', () => equity() >= 10000],
  ['k50', '50 000 kr – tid for julebord? 🎄', () => equity() >= 50000],
  ['five', '5 stjerner! Kundene elsker deg. ⭐', () => S.rep >= 4.95],
  ['full', 'Storverksted! Seks løftebukker på samme sted.', () => S.locs.some(L => L.bays.length >= MAX_BAYS)],
  ['m5', '5 oppdrag fullført 🎯', () => (S.done.missions || 0) >= 5],
  ['m20', '20 oppdrag fullført – konsernets favoritt 🏅', () => (S.done.missions || 0) >= 20],
  ['master', 'Første mester på laget 🎓', () => allBays().some(b => b.mech && b.mech.lvl === 3)],
  ['office', 'Første kontoransatt – nå er du en ordentlig bedrift 🗂️', () => STAFF_KEYS.some(k => S.staff[k])],
  ['boss', 'Hele ledergruppa på plass 👔', () => STAFF_KEYS.every(k => S.staff[k])],
  ['sale', 'Første bruktbil solgt 🤝', () => (S.done.sold || 0) >= 1],
  ['chain', 'Du er nå en kjede! 📍', () => S.locs.length >= 2],
  ['k100', '100 000 kr – konsernsjefen ringer 📞', () => equity() >= 100000],
];

export function milestones(): void {
  for (const [k, msg, test] of GOALS) if (!S.done[k] && test()) { S.done[k] = 1; toast('🏆 ' + msg, 'good'); }
}
