// Spilldata: konstanter, jobber, lokasjoner, ansatte. Ingen logikk her.

export const DAY_LEN = 90;
export const SAVE_KEY = 'verkstedsjef-v1';
export const HARD_AT = 10000;
export const AGA = 0.141; // arbeidsgiveravgift
export const MAX_BAYS = 10;
export const LOAN_RATE = 0.015;
export const ADVISOR_WAGE = 180;
export const BONUS = 300;
export const CONSUMABLES_PER_REPAIR = 20;
export const EXTRA_PAY_FACTOR = 0.75;
export const EXTRA_WORK_FACTOR = 1.25;
/** Daglig service, lisenser og drift per lokasjon som bruker utstyret. */
export const EQUIPMENT_COSTS = [
  { key: 'diag', name: 'Diagnoseverktøy', daily: 80 },
  { key: 'lakk', name: 'Lakkboks', daily: 240 },
  { key: 'vask', name: 'Vaskehall', daily: 100 },
  { key: 'dekkrobot', name: 'Dekkskiftrobot', daily: 160 },
  { key: 'vaskrobot', name: 'Vaskerobot', daily: 140 },
] as const;
export const PRICE_MIN = 0.7, PRICE_MAX = 1.5;

// ---------- jobber ----------
export type JobKey = 'service' | 'dekk' | 'brems' | 'feil' | 'glass' | 'lakk' | 'elbil';
export type UnlockKey = 'glass' | 'lakk' | 'elbil';
export interface Job { name: string; icon: string; work: number; pay: [number, number]; w: number; need?: UnlockKey }

export const JOBS: Record<JobKey, Job> = {
  service: { name: 'Service',       icon: '🔧', work: 8,  pay: [180, 260], w: 5 },
  dekk:    { name: 'Dekkskift',     icon: '🛞', work: 4,  pay: [90, 140],  w: 4 },
  brems:   { name: 'Bremser',       icon: '🛑', work: 10, pay: [250, 350], w: 3 },
  feil:    { name: 'Feilsøking',    icon: '💡', work: 13, pay: [300, 440], w: 2 },
  glass:   { name: 'Frontrute',     icon: '🪟', work: 7,  pay: [280, 380], w: 3, need: 'glass' },
  lakk:    { name: 'Skade & lakk',  icon: '🎨', work: 18, pay: [550, 800], w: 2, need: 'lakk' },
  elbil:   { name: 'Elbil-batteri', icon: '🔋', work: 11, pay: [380, 520], w: 3, need: 'elbil' },
};
export const JOB_KEYS = Object.keys(JOBS) as JobKey[];

// ---------- lokasjoner ----------
// Nye lokasjoner kjøpes i butikken i rekkefølge.
export interface LocDef { name: string; price?: number; rent?: number }
export const LOCS: LocDef[] = [
  { name: 'Hovedverkstedet' },
  { name: 'Lillestrøm', price: 30000, rent: 1000 },
  { name: 'Ryen', price: 75000, rent: 1500 },
  { name: 'Fornebu', price: 180000, rent: 2000 },
  { name: 'Økern', price: 400000, rent: 2500 },
];

// ---------- kunder ----------
export const CARS = ['🚗', '🚙', '🚐', '🏎️', '🚘', '🛻'];
export const MODELS = ['Stasjonsvogn', 'SUV', 'Elbil', 'Kombi', 'Varebil', 'Sportsbil', 'Ladehybrid', 'Pickup'];
export const NAMES = ['Ola', 'Kari', 'Ahmed', 'Ingrid', 'Per', 'Sofie', 'Jonas', 'Mona', 'Tor', 'Leila', 'Erik', 'Nina', 'Rune', 'Fatima', 'Kjetil', 'Hanne', 'Bjørn', 'Silje', 'Marius', 'Aisha', 'Geir', 'Thea'];
export const ANGRY = ['«Jeg har ventet i en evighet!»', '«Dette skal jeg skrive om på Facebook.»', '«Jeg drar til konkurrenten.»', '«Hallo? Er det noen her?»', '«Kaffen var ikke engang god.»'];
export const ASK_LINES = ['«Når dere først holder på – kan dere ta {j} også?»', '«Kona sa jeg måtte spørre om {j}…»', '«Det låter litt rart. Kan dere se på {j}?»', '«Jeg har litt tid. Ta gjerne {j} også!»'];

// ---------- ansatte ----------
export interface Level { title: string; speed: number; hire: number; wage: number }
/** Indeks = nivå (1–3). Indeks 0 er ubrukt. */
export const LEVELS: Level[] = [
  { title: '', speed: 0, hire: 0, wage: 0 },
  { title: 'Lærling',     speed: 1.0, hire: 150,  wage: 70 },
  { title: 'Fagarbeider', speed: 1.6, hire: 600,  wage: 210 },
  { title: 'Mester',      speed: 2.4, hire: 1500, wage: 400 },
];

export type StaffKey = 'admin' | 'regn' | 'marked' | 'verksm' | 'selger' | 'leder';
export interface StaffDef { n: string; icon: string; hire: number; wage: number; d: string }
export const STAFF: Record<StaffKey, StaffDef> = {
  admin:  { n: 'Kontormedarbeider', icon: '🗂️', hire: 800,  wage: 160, d: 'Fakturerer alt riktig: +8 % på alle jobber, −15 % administrasjonskostnader' },
  regn:   { n: 'Regnskapsfører',    icon: '🧾', hire: 1500, wage: 260, d: 'Skatteplanlegging: skatt 22 % → 15 %' },
  marked: { n: 'Markedsfører',      icon: '📣', hire: 1500, wage: 240, d: '25 % flere kunder, radioreklame virker dobbelt' },
  verksm: { n: 'Verksmester',       icon: '🦺', hire: 2500, wage: 420, d: '+15 poeng fartsbonus (avtakende samlet effekt), halvparten så lang sykdom, halve garantikostnader' },
  selger: { n: 'Bruktbilselger',    icon: '🤝', hire: 2000, wage: 300, d: 'Selger bruktbiler (krever bruktbilhall)' },
  leder:  { n: 'Daglig leder',      icon: '👔', hire: 5000, wage: 650, d: 'Halvt omdømmetap, færre dårlige hendelser, −15 % administrasjonskostnader' },
};
export const STAFF_KEYS = Object.keys(STAFF) as StaffKey[];

// ---------- oppgraderinger ----------
/** Oppgraderinger med nivåer (tall). */
export const LEVEL_KEYS = ['tools', 'coffee', 'hotel', 'lade', 'booking', 'ai', 'autodeler', 'leie', 'abo', 'sponsor', 'lean', 'premium', 'brand'] as const;
/** Oppgraderinger man enten har eller ikke har. */
export const FLAG_KEYS = ['glass', 'lakk', 'diag', 'elbil', 'aggregat', 'lager', 'vask', 'laan', 'ad', 'bilpleie', 'proff', 'firma', 'bruktbil',
  'pauserom', 'dekkrobot', 'vaskrobot', 'skole', 'app', 'sol', 'valet', 'racing', 'showroom', 'hytte', 'museum', 'ownHQ'] as const;
export type LevelKey = typeof LEVEL_KEYS[number];
export type FlagKey = typeof FLAG_KEYS[number];
export type Upgrades = Record<LevelKey, number> & Record<FlagKey, boolean> & { owned: Record<string, boolean> };
