// Regler for kundetyper, arbeidskvalitet og utstyr.
import type { Bay, Car, CustomerKind, WorkMode } from './types';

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
export function warrantyRisk(c: Car, fatigue: number): number {
  const m = workMode(c);
  return Math.min(0.6, (m.risk + Math.max(0, fatigue - 70) / 100) * (c.customer === 'business' ? 1.2 : 1) * (c.mode === 'careful' ? 0.5 : 1));
}
