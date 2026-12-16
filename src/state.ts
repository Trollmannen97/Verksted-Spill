// Spilltilstanden S, lagring og små oppslag på tilstanden.
// S eksporteres som «live binding»: andre moduler ser alltid gjeldende verdi, men bare
// denne modulen kan bytte den ut (via setState).

import { decode, encode, FORMAT, parseData } from './saveFormat';
import { FLAG_KEYS, LEVEL_KEYS, LOCS, LEGACY_SAVE_KEY, SAVE_KEY, type Upgrades } from './data';
import type { Bay, Ledger, Loc, State, Today } from './types';

export let S: State;
export function setState(s: State): void {
  S = s;
  // Tildel aldri en ny bil samme ID som en bil på vei tilbake på garanti.
  for (const L of S.locs) {
    const cars = [...L.queue, ...L.bays.map(b => b.car), ...(L.back ?? []).map(r => r.car)];
    for (const c of cars) if (c) idCounter = Math.max(idCounter, c.id + 1);
  }
}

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

export type SaveStatus = 'ok' | 'conflict' | 'unavailable' | 'invalid';
export let saveStatus: SaveStatus = 'ok';
export let savedAt = 0;
let notify: (() => void) | undefined;
export function onSaveStatus(fn: () => void) { notify = fn; }
function status(next: SaveStatus) {
  saveStatus = next;
  notify?.();
}

// Sammenlign med det vi faktisk leste, ikke dagnummer eller maskinens klokke.
// En bevisst omstart eller import kan ha lavere dagnummer.
let expected: string | null = null;
let lastSnapshot = '';
let writable = true;
export function allowWrites(value: boolean) { writable = value; }
function readRaw() {
  return localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(LEGACY_SAVE_KEY);
}
export function checkCurrent(): boolean {
  if (saveStatus === 'conflict') return false;
  try {
    if (readRaw() === expected) return true;
    status('conflict');
  } catch { if (saveStatus !== 'invalid') status('unavailable'); }
  return false;
}

export function load(): State | null {
  savedAt = 0;
  lastSnapshot = '';
  try {
    expected = readRaw();
  } catch { status('unavailable'); return null; }
  try {
    status('ok');
    if (expected === null) return null;
    const s = parseData(expected);
    if (s.version === FORMAT && s.game === 'verkstedsjef' && s.ended === true) return null;
    if (s.version === FORMAT || s.version === 2) {
      if (s.version === 2) {
        s.today = Object.assign(newToday(), s.today);
        s.up = Object.assign(freshUpgrades(), s.up);
      }
      const state = decode(s);
      savedAt = s.savedAt ?? 0;
      return state;
    }
    if (s.version != null && s.version !== 1) throw new Error('Ukjent format');
    // Eldre lagringer starter ved dagens begynnelse.
    if (!s.locs) {
      s.locs = [{ name: LOCS[0].name, bays: s.bays, advisor: !!s.up?.advisor, queueUp: s.up?.queue || 0 }];
      delete s.bays; delete s.queue;
    }
    s.time = 0; s.cur = 0;
    s.locs.forEach((L: Loc) => {
      L.queue = []; L.spawn = 2; L.back ??= []; L.advisor ??= false; L.queueUp ??= 0;
      for (const b of L.bays) {
        b.car = null; b.sick = 0; b.rest = 0;
        b.wear = Math.max(0, Math.min(100, b.wear ?? 0));
        b.maintenance = Math.max(0, b.maintenance ?? 0);
      }
    });
    s.fx = freshFx(); s.ev = 30; s.saleT = 30;
    s.up = Object.assign(freshUpgrades(), s.up);
    s.hard = !!s.hard; s.rush = !!s.rush; s.done ??= {};
    s.staff ??= {}; s.led = newLed(); s.hist ??= []; s.today = newToday();
    s.life ??= 0; s.debt ??= 0; s.longLvl ??= 0;
    s.missions = (s.missions || []).filter((m: { long?: boolean; done?: boolean }) => m.long && !m.done);
    return decode({ ...s, version: 2 });
  } catch {
    // La ukjente eller ødelagte lagringer ligge til brukeren bekrefter en erstatning.
    status('invalid');
    return null;
  }
}

export function rememberSnapshot() { lastSnapshot = JSON.stringify(S); }
export function hasChanges() { return lastSnapshot !== JSON.stringify(S); }

function commit(state: State | null, replace: boolean): boolean {
  if (!writable || (saveStatus === 'invalid' && !replace) || !checkCurrent()) return false;
  try {
    const now = Date.now();
    // Et konkursmerke hindrer en tidligere versjon i å gjenopplive spillet.
    const raw = state ? encode(state, now) : JSON.stringify({ game: 'verkstedsjef', version: FORMAT, ended: true });
    localStorage.setItem(SAVE_KEY, raw);
    expected = raw;
    savedAt = state ? now : 0;
    lastSnapshot = JSON.stringify(state);
    status('ok');
    return true;
  } catch {
    if (saveStatus !== 'invalid') status('unavailable');
    return false;
  }
}

export const save = () => commit(S, false);
export const replaceSave = (s: State) => commit(s, true);
export const clearSave = () => commit(null, false);
