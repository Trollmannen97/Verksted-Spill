// Spilltilstanden S, lagring og små oppslag på tilstanden.
// S eksporteres som «live binding»: andre moduler ser alltid gjeldende verdi, men bare
// denne modulen kan bytte den ut (via setState).

import { FLAG_KEYS, LEVEL_KEYS, LOCS, SAVE_KEY, type Upgrades } from './data';
import type { Bay, Ledger, Loc, State, Today } from './types';

export let S: State;
export function setState(s: State): void { S = s; }

// «dirty» = noe har endret seg som krever at hele skjermen tegnes på nytt.
let dirty = true;
export const isDirty = (): boolean => dirty;
let requestRender: (() => void) | undefined;
export const onDirty = (fn: () => void): void => { requestRender = fn; };
export const markDirty = (): void => { dirty = true; requestRender?.(); };
export const clearDirty = (): void => { dirty = false; };

export let speed = 1;
export function setSpeedValue(v: number): void { speed = v; }

let idCounter = 1;
export const nextId = (): number => idCounter++;

export const cur = (): Loc => S.locs[S.cur];
export const qMax = (L: Loc = cur()): number => 6 + 2 * L.queueUp;
export const allBays = (): Bay[] => S.locs.flatMap(L => L.bays);
/** « [Ryen]» når du har flere lokasjoner, ellers tom. */
export const where = (L: Loc): string => S.locs.length > 1 ? ` [${L.name}]` : '';
/** Egenkapital = kasse minus gjeld. Brukes til terskler og mål, så lånte penger ikke teller som opptjent. */
export const equity = (): number => S.money - S.debt;

export const newLoc = (name: string, mechName: string): Loc =>
  ({ name, bays: [{ mech: { name: mechName, lvl: 1 }, car: null }], queue: [], spawn: 2, advisor: false, queueUp: 0 });
export const newLed = (): Ledger => ({ inc: {}, exp: {}, inv: {}, fin: {}, tax: 0 });
export const newToday = (): Today => ({ served: 0, lost: 0, jobs: {}, asksYes: 0, workSeconds: 0, idleSeconds: 0, blockedSeconds: 0, maintenanceSeconds: 0, warrantyJobs: 0, paidJobs: 0, repairRevenue: 0, repairParts: 0, rejected: 0 });
const freshFx = () => ({ blackout: 0, grumpy: 0, boost: 0, snow: 0 });

function freshUpgrades(): Upgrades {
  const u = { owned: {} } as Upgrades;
  for (const k of LEVEL_KEYS) u[k] = 0;
  for (const k of FLAG_KEYS) u[k] = false;
  return u;
}

export function fresh(): State {
  return {
    money: 600, debt: 0, life: 0,
    day: 1, time: 0, rep: 3, rush: false, hard: false,
    locs: [newLoc(LOCS[0].name, 'Ola')], cur: 0,
    up: freshUpgrades(), staff: {},
    served: 0, today: newToday(), led: newLed(), hist: [],
    missions: [], longLvl: 0, done: {},
    saleT: 30, fx: freshFx(), ev: 30,
  };
}

export function load(): State | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const s: any = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (!s || !(s.locs || s.bays)) return null;
    if (!s.locs) { // gammelt lagringsformat (før flere lokasjoner)
      s.locs = [{ name: LOCS[0].name, bays: s.bays, queue: [], spawn: 2, advisor: !!(s.up && s.up.advisor), queueUp: (s.up && s.up.queue) || 0 }];
      delete s.bays; delete s.queue;
    }
    // Nye lagringer tar vare på hele dagen, også køen og påbegynte jobber.
    // En garantibil som er på vei tilbake må også ha en unik ID.
    for (const L of s.locs as Loc[]) {
      for (const b of L.bays) {
        b.wear = Math.max(0, Math.min(100, b.wear ?? 0));
        b.maintenance = Math.max(0, b.maintenance ?? 0);
      }
      const cars = [...L.queue, ...L.bays.map(b => b.car), ...(L.back ?? []).map(r => r.car)];
      for (const c of cars) if (c) idCounter = Math.max(idCounter, c.id + 1);
    }
    if (s.version === 2) {
      s.today = Object.assign(newToday(), s.today);
      s.up = Object.assign(freshUpgrades(), s.up);
      return s as State;
    }
    // Eldre lagringer starter ved dagens begynnelse.
    s.time = 0; s.cur = 0;
    s.locs.forEach((L: Loc) => { L.queue = []; L.spawn = 2; L.bays.forEach(b => { b.car = null; b.sick = 0; b.rest = 0; }); L.back = L.back || []; });
    s.fx = freshFx(); s.ev = 30; s.saleT = 30;
    s.up = Object.assign(freshUpgrades(), s.up);
    s.hard = !!s.hard; s.done = s.done || {};
    s.staff = s.staff || {}; s.led = newLed(); s.hist = s.hist || []; s.today = newToday();
    s.life = s.life || 0; s.debt = s.debt || 0; s.longLvl = s.longLvl || 0;
    s.missions = (s.missions || []).filter((m: { long?: boolean; done?: boolean }) => m.long && !m.done); // ny dagsoppgave lages ved start
    return s as State;
  } catch {
    return null;
  }
}

export function save(): void { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...S, version: 2 })); } catch { /* privat modus o.l. */ } }
export function clearSave(): void { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignorer */ } }
