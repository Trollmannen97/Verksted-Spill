// Spilldata: konstanter, jobber, lokasjoner, ansatte. Ingen logikk her.

export const DAY_LEN = 90;
// Eldre spill ligger urørt når vi lagrer med den nye grensen på seks bukker.
export const LEGACY_SAVE_KEY = 'verkstedsjef-v1';
export const PREVIOUS_SAVE_KEY = 'verkstedsjef-v3';
export const SAVE_KEY = 'garasjekongen-v4';
export const HARD_AT = 10000;
export const BANKRUPTCY_LIMIT = -10000;
export const AGA = 0.141; // arbeidsgiveravgift
// Én løftebukk per nivå. Nivået følger alltid den enkelte lokasjonen.
export const WORKSHOP_LEVELS = [
  { name: 'Garasje', benefit: 'Vanlige reparasjoner for privatkunder' },
  { name: 'Lite verksted', benefit: 'Drosjer og bedriftskunder' },
  { name: 'Lokalverksted', benefit: 'Firmabilavtale i butikken' },
  { name: 'Fagverksted', benefit: 'Bedre betalte registerreimjobber' },
  { name: 'Premiumverksted', benefit: 'Eksklusive VIP-biler med tredobbel betaling' },
  { name: 'Storverksted', benefit: 'Mulighet til å kjøpe neste verksted' },
] as const;
export const MAX_BAYS = WORKSHOP_LEVELS.length;
export const liftCost = (current: number) => Math.round(5000 * Math.pow(1.65, current - 1));
export const LOAN_RATE = 0.015;
export const ADVISOR_WAGE = 400;
export const BONUS = 300;
export const CONSUMABLES_PER_REPAIR = 20;
export const EXTRA_PAY_FACTOR = 0.75;
export const EXTRA_WORK_FACTOR = 1.25;
/** Daglig service, lisenser og drift per lokasjon som bruker utstyret. */
export const EQUIPMENT_COSTS = [
  { key: 'diag', name: 'Diagnoseverktøy', daily: 100 },
  { key: 'lakk', name: 'Lakkboks', daily: 600 },
  { key: 'vask', name: 'Vaskehall', daily: 400 },
  { key: 'dekkrobot', name: 'Dekkskiftrobot', daily: 650 },
  { key: 'vaskrobot', name: 'Vaskerobot', daily: 500 },
] as const;
export const PRICE_MIN = 0.7, PRICE_MAX = 1.5;

// ---------- jobber ----------
export type JobKey = 'service' | 'dekk' | 'brems' | 'feil' | 'glass' | 'lakk' | 'elbil' | 'reim';
export type UnlockKey = 'glass' | 'lakk' | 'elbil';
export interface Job { name: string; icon: string; work: number; pay: [number, number]; w: number; need?: UnlockKey }

export const JOBS: Record<JobKey, Job> = {
  service: { name: 'Service',       icon: '🔧', work: 8,  pay: [180, 260], w: 5 },
  dekk:    { name: 'Dekkskift',     icon: '🛞', work: 4,  pay: [90, 140],  w: 4 },
  brems:   { name: 'Bremser',       icon: '🛑', work: 10, pay: [250, 350], w: 3 },
  feil:    { name: 'Feilsøking',    icon: '💡', work: 13, pay: [300, 440], w: 2 },
  reim:    { name: 'Registerreim',  icon: '⚙️', work: 15, pay: [610, 790], w: 3 },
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
  { name: 'Lillestrøm', price: 200000, rent: 3500 },
  { name: 'Ryen', price: 400000, rent: 5000 },
  { name: 'Fornebu', price: 700000, rent: 6500 },
  { name: 'Økern', price: 1000000, rent: 8000 },
];

export const MAX_CHAIN_BAYS = MAX_BAYS * LOCS.length;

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
  { title: 'Lærling',     speed: 1.0, hire: 1000,  wage: 150 },
  { title: 'Fagarbeider', speed: 2.0, hire: 10000, wage: 600 },
  { title: 'Mester',      speed: 3.2, hire: 40000, wage: 3000 },
];

export type StaffKey = 'admin' | 'regn' | 'marked' | 'verksm' | 'selger' | 'leder';
export interface StaffDef { n: string; icon: string; hire: number; wage: number; d: string }
export const STAFF: Record<StaffKey, StaffDef> = {
  admin:  { n: 'Kontormedarbeider', icon: '🗂️', hire: 5000, wage: 400, d: 'Fakturerer alt riktig: +8 % på alle jobber, −15 % administrasjonskostnader' },
  regn:   { n: 'Regnskapsfører',    icon: '🧾', hire: 10000, wage: 650, d: 'Skatteplanlegging: skatt 22 % → 15 %' },
  marked: { n: 'Markedsfører',      icon: '📣', hire: 10000, wage: 600, d: '25 % flere kunder, radioreklame virker dobbelt' },
  verksm: { n: 'Verksmester',       icon: '🦺', hire: 25000, wage: 1500, d: '+15 poeng fartsbonus (avtakende samlet effekt), halvparten så lang sykdom, halve garantikostnader' },
  selger: { n: 'Bruktbilselger',    icon: '🤝', hire: 20000, wage: 1000, d: 'Selger bruktbiler (krever bruktbilhall)' },
  leder:  { n: 'Daglig leder',      icon: '👔', hire: 50000, wage: 2000, d: 'Halvt omdømmetap, færre dårlige hendelser, −15 % administrasjonskostnader' },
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
