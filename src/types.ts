import type { JobKey, StaffKey, Upgrades } from './data';

export interface Mech {
  name: string; lvl: number; jobs?: number;
  /** 0–100: stiger når mekanikeren jobber, synker ved hvile. Mangler = 0. */
  fatigue?: number;
  /** 0–100: humør. Mangler = 70. */
  morale?: number;
}

/** Mekanikeren har funnet en skjult feil: ring kunden eller ti stille. */
export interface Fault { job: JobKey; work: number; pay: number; t: number }

/** Kunden spør om tilleggsarbeid mens bilen står på løftebukken. */
export interface Ask { job: JobKey; work: number; pay: number; t: number; line: string }

export type CustomerKind = 'private' | 'taxi' | 'business';
export type WorkMode = 'normal' | 'careful' | 'quick';

export interface Car {
  customer?: CustomerKind; mode?: WorkMode;
  id: number; job: JobKey; emoji: string; hue: number; model: string; owner: string;
  vip: boolean; fleet: boolean;
  work: number; pay: number; progress: number;
  patience: number; maxP: number;
  willAsk: boolean; asked?: boolean; ask?: Ask | null;
  extraPay: number; extra: JobKey[];
  /** Sekunder igjen å vente på deler. */
  stuck?: number;
  /** Bilen er sjekket for skjulte feil. */
  checked?: boolean;
  /** Funnet feil som venter på svar (arbeidet står stille så lenge). */
  fault?: Fault | null;
  /** Feil du valgte å tie om – kan komme tilbake som garantijobb. */
  hidden?: { job: JobKey; work: number } | null;
  /** Garantijobb: kunden betaler ingenting. */
  warranty?: boolean;
}

export interface Bay { wear?: number; maintenance?: number; mode?: WorkMode; mech: Mech | null; car: Car | null; sick?: number; /** Sekunder igjen av pausen. */ rest?: number }

export interface Loc {
  nextCar?: number;
  /** Påbegynte jobber fra eldre lagringer venter på første ledige bukk. */
  transfers?: Car[];
  name: string; bays: Bay[]; queue: Car[]; spawn: number; advisor: boolean; queueUp: number;
  /** Biler som kommer tilbake med reklamasjon om t sekunder. */
  back?: { t: number; car: Car }[];
}

export interface Ledger {
  inc: Record<string, number>; exp: Record<string, number>;
  inv: Record<string, number>; fin: Record<string, number>; tax: number;
}

export interface Today { served: number; lost: number; jobs: Partial<Record<JobKey, number>>; asksYes: number; workSeconds: number; idleSeconds: number; blockedSeconds: number; maintenanceSeconds: number; warrantyJobs: number; paidJobs: number; repairRevenue: number; repairParts: number; rejected: number }

export interface Mission {
  type: string; text: string; target: number; reward: number;
  job?: JobKey; long?: boolean; done?: boolean; failed?: boolean;
}

export interface DayRecord { day: number; inc: number; exp: number; tax: number; net: number; cash: number; operatingRevenue?: number; report?: string[] }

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
  /** Timepris i forhold til normalt (0,7–1,5). Mangler = 1. */
  price?: number;
}
