// Regler for kundetyper, arbeidskvalitet og utstyr.
import { JOBS, type JobKey, type Upgrades } from './data';
import type { Bay, Car, CustomerKind, Loc, WorkMode } from './types';

export const acceptsBusinesses = (L: Loc) => L.bays.length >= 2;
export const acceptsFleet = (L: Loc) => L.bays.length >= 3;
export const acceptsVIP = (L: Loc) => L.bays.length >= 5;
export function offersJob(L: Loc, job: JobKey, upgrades: Upgrades): boolean {
  const need = JOBS[job].need;
  if (job === 'reim') return L.bays.length >= 4;
  return !need || upgrades[need];
}

export const CUSTOMERS: Record<CustomerKind, { label: string; patience: number; pay: number; acceptance: number; reputation: number }> = {
  private: { label: '👤 Privatkunde', patience: 1.1, pay: 1, acceptance: 0, reputation: 1 },
  taxi: { label: '🚕 Drosje · dårlig tid', patience: 0.7, pay: 1.15, acceptance: -0.05, reputation: 1.15 },
  business: { label: '🏢 Bedrift · prissensitiv', patience: 1.25, pay: 0.95, acceptance: -0.15, reputation: 1.25 },
};
export const MODES: Record<WorkMode, { label: string; speed: number; risk: number }> = {
  normal: { label: 'Normal', speed: 1, risk: 0.025 },
  careful: { label: 'Grundig', speed: 0.8, risk: 0.005 },
  quick: { label: 'Hurtigjobb', speed: 1.25, risk: 0.1 },
};
export const MAINTENANCE_COST = 150;
export const MAINTENANCE_TIME = 10;
export const wear = (b: Bay): number => b.wear ?? 0;
export const available = (b: Bay): boolean => !(b.maintenance! > 0) && wear(b) < 100;
export const customer = (c: Car) => CUSTOMERS[c.customer ?? (c.fleet ? 'business' : 'private')];
export const workMode = (c: Car) => MODES[c.mode ?? 'normal'];
/** Grundig arbeid reduserer også slurv fra tretthet. Ignorerte feil vurderes separat. */
export function warrantyRisk(c: Car, fatigue: number, level = 1): number {
  const m = workMode(c);
  return Math.min(0.6, (m.risk + Math.max(0, fatigue - 70) / 100) * (c.customer === 'business' ? 1.2 : 1) * (c.mode === 'careful' ? 0.5 : 1) * skillQuality(level));
}

/** Erfaring gir ekstra kapasitet på krevende reparasjoner, også under garantijobber. */
export function specialistSpeed(level: number, job?: JobKey): number {
  if (!job || !['brems', 'feil', 'lakk', 'elbil', 'reim'].includes(job)) return 1;
  return level >= 3 ? 1.3 : level === 2 ? 1.1 : 1;
}
export const skillQuality = (level: number): number => level >= 3 ? 0.35 : level === 2 ? 0.65 : 1;
