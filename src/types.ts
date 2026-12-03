import type { JobKey, StaffKey, Upgrades } from './data';

export interface Mech { name: string; lvl: number; jobs?: number }

/** Kunden spør om tilleggsarbeid mens bilen står på løftebukken. */
export interface Ask { job: JobKey; work: number; pay: number; t: number; line: string }

export interface Car {
  id: number; job: JobKey; emoji: string; hue: number; model: string; owner: string;
  vip: boolean; fleet: boolean;
  work: number; pay: number; progress: number;
  patience: number; maxP: number;
  willAsk: boolean; asked?: boolean; ask?: Ask | null;
  extraPay: number; extra: JobKey[];
  /** Sekunder igjen å vente på deler. */
  stuck?: number;
}

export interface Bay { mech: Mech | null; car: Car | null; sick?: number }

export interface Loc { name: string; bays: Bay[]; queue: Car[]; spawn: number; advisor: boolean; queueUp: number }

export interface Ledger {
  inc: Record<string, number>; exp: Record<string, number>;
  inv: Record<string, number>; fin: Record<string, number>; tax: number;
}

export interface Today { served: number; lost: number; jobs: Partial<Record<JobKey, number>>; asksYes: number }

export interface Mission {
  type: string; text: string; target: number; reward: number;
  job?: JobKey; long?: boolean; done?: boolean; failed?: boolean;
}

export interface DayRecord { day: number; inc: number; exp: number; tax: number; net: number; cash: number }

export interface Effects { blackout: number; grumpy: number; boost: number; snow: number }

export interface State {
  money: number; debt: number; life: number;
  day: number; time: number; rep: number; rush: boolean; hard: boolean;
  locs: Loc[]; cur: number;
  up: Upgrades; staff: Partial<Record<StaffKey, boolean>>;
  served: number; today: Today; led: Ledger; hist: DayRecord[];
  missions: Mission[]; longLvl: number;
  done: Record<string, number>;
  saleT: number; fx: Effects; ev: number;
  /** Strømpris i kr/kWh (settes ved dagens slutt). */
  spot?: number;
}
