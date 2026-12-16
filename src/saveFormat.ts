// Samme filformat på disk og i nettleseren. Innhold fra en fil er ikke betrodd.
import { DAY_LEN, FLAG_KEYS, JOB_KEYS, LEVEL_KEYS, LOCS, MAX_BAYS, PRICE_MAX, PRICE_MIN, STAFF_KEYS } from './data';
import type { Car, State } from './types';

export const MAX_FILE_SIZE = 2 * 1024 * 1024;
export const FORMAT = 3;
export const GAME_ID = 'garasjekongen';
export const isGameSave = (data: { version?: unknown; game?: unknown }) =>
  data.version === FORMAT && (data.game === GAME_ID || data.game === 'verkstedsjef');

export function encode(state: State, savedAt = Date.now()): string {
  return JSON.stringify({ ...state, game: GAME_ID, version: FORMAT, savedAt });
}

function check(valid: unknown): asserts valid {
  if (!valid) throw new Error('Ugyldig lagringsfil');
}
const record = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
const amount = (n: number) => Number.isFinite(n) && n >= 0;
const label = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 1000;

// Tekst i oppdrag, navn og rapporter settes inn i HTML. Avvis også utrygge
// feltnavn, ugyldige tall og urimelig dype strukturer før migrering.
function inspect(value: unknown, depth = 0): void {
  check(depth < 16);
  if (typeof value === 'string') check(!/[<>"']/.test(value));
  if (typeof value === 'number') check(Number.isFinite(value));
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      check(!/[<>"']/.test(key) && !Object.hasOwn(Object.prototype, key));
      inspect(child, depth + 1);
    }
  }
}

export function parseData(raw: string) {
  check(raw.length <= MAX_FILE_SIZE);
  const data = JSON.parse(raw);
  check(record(data));
  inspect(data);
  return data;
}

function checkState(s: State): void {
  check(count(s.day) && s.day > 0 && amount(s.time) && s.time <= DAY_LEN + 1);
  check(Number.isFinite(s.money) && amount(s.debt) && amount(s.life) && amount(s.rep) && s.rep <= 5);
  check(count(s.served) && count(s.longLvl) && Number.isFinite(s.saleT) && Number.isFinite(s.ev));
  check(typeof s.hard === 'boolean' && typeof s.rush === 'boolean');
  check(s.price === undefined || (s.price >= PRICE_MIN && s.price <= PRICE_MAX && Number.isFinite(s.price)));
  check(s.spot === undefined || amount(s.spot));
  check(record(s.up) && record(s.up.owned) && record(s.staff));
  check(LEVEL_KEYS.every(k => count(s.up[k]) && s.up[k] < 1000));
  check(FLAG_KEYS.every(k => typeof s.up[k] === 'boolean'));
  check(Object.keys(s.staff).every(k => STAFF_KEYS.some(key => key === k)));
  check([...Object.values(s.staff), ...Object.values(s.up.owned)].every(v => typeof v === 'boolean'));
  check(record(s.fx) && [s.fx.blackout,s.fx.grumpy,s.fx.boost,s.fx.snow].every(amount));
  check(record(s.today) && record(s.today.jobs) && record(s.done) && record(s.led));
  const { jobs } = s.today;
  check([s.today.served,s.today.lost,s.today.asksYes,s.today.paidJobs,s.today.repairRevenue,
    s.today.workSeconds,s.today.idleSeconds,s.today.blockedSeconds,s.today.maintenanceSeconds,
    s.today.warrantyJobs,s.today.repairParts,s.today.rejected].every(amount));
  check(amount(s.led.tax));
  for (const map of [jobs,s.done,s.led.inc,s.led.exp,s.led.inv,s.led.fin]) {
    check(record(map) && Object.values(map).every(Number.isFinite));
  }
  check(Array.isArray(s.hist) && s.hist.length <= 30);
  for (const d of s.hist) {
    check(count(d.day) && [d.inc,d.exp,d.tax,d.net,d.cash].every(Number.isFinite));
    check(d.operatingRevenue === undefined || amount(d.operatingRevenue));
    check(d.report === undefined || (Array.isArray(d.report) && d.report.every(label)));
  }
  check(Array.isArray(s.missions) && s.missions.length <= 2);
  check(new Set(s.missions.map(m => !!m.long)).size === s.missions.length);
  for (const m of s.missions) {
    check([m.long,m.done,m.failed].every(v => v === undefined || typeof v === 'boolean'));
    const types = m.long ? ['mester','bays','staff','cash','served'] : ['serve','rev','job','nolost','asks'];
    check(types.includes(m.type) && label(m.text) && amount(m.target) && m.target > 0 && amount(m.reward));
    if (m.type === 'job') check(m.job && JOB_KEYS.includes(m.job));
  }

  const ids = new Set<number>();
  const mode = (v: string | undefined) => v === undefined || ['normal','quick','careful'].includes(v);
  function car(c: Car) {
    check(count(c.id) && c.id < Number.MAX_SAFE_INTEGER && !ids.has(c.id));
    ids.add(c.id);
    check(label(c.model) && label(c.owner) && amount(c.hue) && c.hue <= 360);
    check(JOB_KEYS.includes(c.job) && Array.isArray(c.extra) && c.extra.every(k => JOB_KEYS.includes(k)));
    check(mode(c.mode) && (c.customer === undefined || ['private','business','taxi'].includes(c.customer)));
    check([c.pay,c.work,c.progress,c.extraPay,c.maxP,c.patience].every(amount) && c.work > 0 && c.maxP > 0);
    check(c.stuck === undefined || amount(c.stuck));
    for (const job of [c.fault,c.ask,c.hidden]) {
      if (job != null) check(JOB_KEYS.includes(job.job) && amount(job.work));
    }
    for (const job of [c.fault,c.ask]) if (job != null) check(amount(job.t) && amount(job.pay));
    if (c.ask) check(label(c.ask.line));
  }
  check(Array.isArray(s.locs) && s.locs.length > 0 && s.locs.length <= LOCS.length);
  check(count(s.cur) && s.cur < s.locs.length);
  for (const loc of s.locs) {
    check(typeof loc.advisor === 'boolean' && (loc.nextCar === undefined || count(loc.nextCar)));
    check(label(loc.name) && amount(loc.spawn) && count(loc.queueUp) && loc.queueUp <= 7);
    check(Array.isArray(loc.queue) && loc.queue.length <= 6 + loc.queueUp * 2);
    check(Array.isArray(loc.bays) && loc.bays.length > 0 && loc.bays.length <= MAX_BAYS);
    check(loc.back === undefined || Array.isArray(loc.back));
    for (const b of loc.bays) {
      check(mode(b.mode) && [b.rest,b.sick,b.wear,b.maintenance].every(v => v === undefined || amount(v)));
      if (b.mech !== null) {
        const m = b.mech;
        check(label(m.name) && [1,2,3].includes(m.lvl));
        check([m.fatigue,m.morale,m.jobs].every(v => v === undefined || amount(v)));
      }
      if (b.car !== null) car(b.car);
    }
    loc.queue.forEach(car);
    for (const r of loc.back ?? []) { check(amount(r.t)); car(r.car); }
  }
}

export function decode(data: ReturnType<typeof parseData>): State {
  check(data.version === 2 || isGameSave(data));
  check(data.ended === undefined);
  const { game, version, savedAt, ...state } = data;
  check(savedAt === undefined || count(savedAt));
  checkState(state as State);
  return state as State;
}

export const importSave = (raw: string): State => decode(parseData(raw));
