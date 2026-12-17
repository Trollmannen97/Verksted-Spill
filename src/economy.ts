// Økonomi: bokføring, lønn, faste og variable kostnader, skatt, bank og priser.

import { ADVISOR_WAGE, AGA, CONSUMABLES_PER_REPAIR, EQUIPMENT_COSTS, LEVELS, LOAN_RATE, LOCS, STAFF, STAFF_KEYS } from './data';
import { S, allBays } from './state';
import { customer } from './workshop';
import { growthStage } from './growth';
import type { Car, Mech } from './types';
import { toast, log } from './ui';
import { kr, pct, rnd, sum } from './util';

// ---------- bokføring ----------
export function income(cat: string, a: number): void {
  a = Math.round(a); S.money += a; S.life += a; S.led.inc[cat] = (S.led.inc[cat] || 0) + a;
}
export function expense(cat: string, a: number): void {
  a = Math.round(a); S.money -= a; S.led.exp[cat] = (S.led.exp[cat] || 0) + a;
}
/** Investeringer trekkes fra kassa, men ikke fra resultatet. */
export function invest(cat: string, a: number): void {
  a = Math.round(a); S.money -= a; S.led.inv[cat] = (S.led.inv[cat] || 0) + a;
}
/** Finansiering (lån/avdrag): påvirker kassa, ikke resultatet. */
export function fin(cat: string, a: number): void {
  a = Math.round(a); S.money += a; S.led.fin[cat] = (S.led.fin[cat] || 0) + a;
}

// ---------- omdømme ----------
export const addRep = (d: number): void => { S.rep = Math.max(0, Math.min(5, S.rep + d)); };
export const repLoss = (base: number): number => base * (S.up.laan ? 0.5 : 1) * (S.staff.leder ? 0.5 : 1);

// ---------- priser og vekst ----------
/** Flere kunder jo mer du har tjent totalt (ned til 40 % av normal ventetid mellom biler). */
export const growthF = (): number => Math.max(0.4, 1 / (1 + S.life / 40000));
export const taxRate = (): number => S.staff.regn ? 0.15 : 0.22;
/** Prisstigning: faste kostnader øker 1 % per dag (maks +60 %). */
export const inflation = (): number => Math.min(1.6, 1 + 0.01 * (S.day - 1));
export const partsRate = (): number => Math.max(0.20, (S.up.lager ? 0.33 : 0.38) - 0.02 * S.up.autodeler);
/** Timeprisen du har satt (1 = normal). */
export const price = (): number => S.price ?? 1;
/** Høy pris gir færre kunder: ventetiden mellom biler ganges med dette. */
export const demandF = (): number => Math.pow(price(), 1.6);
/** Sjansen for at kunden sier ja til en ekstra reparasjon du ringer om. */
export const acceptChance = (c?: Car): number => Math.max(0.2, Math.min(0.95, 0.8 - (price() - 1) * 0.9 + (S.rep - 3) * 0.05 + (c ? customer(c).acceptance : 0)));
export function payMult(): number {
  return price() * (0.7 + S.rep * 0.1) * (1 + 0.25 * growthStage()) * (S.staff.admin ? 1.08 : 1)
    * (S.up.valet ? 1.12 : 1) * (S.up.showroom ? 1.05 : 1) * (1 + 0.03 * S.up.premium);
}

// ---------- lønn og faste kostnader ----------
export const wageMult = (): number => 1 + 1.25 * growthStage();
/** Kvalifiserte mekanikere får et mildere veksttillegg; kontorlønn følger vanlig sats. */
export const wage = (m: Mech): number => Math.round(LEVELS[m.lvl].wage * (1 + (m.lvl >= 2 ? 0.6 : 1.25) * growthStage()));
/** Anslag per ansatt inkludert arbeidsgiveravgift, feriepenger og pensjon. */
export const employmentCost = (salary: number): number => Math.round(salary * (1 + AGA + 0.12 + 0.02));
export const wagesMech = (): number => allBays().reduce((s, b) => s + (b.mech ? wage(b.mech) : 0), 0);
export const wagesStaff = (): number =>
  STAFF_KEYS.filter(k => S.staff[k]).reduce((s, k) => s + Math.round(STAFF[k].wage * wageMult()), 0)
  + S.locs.filter(L => L.advisor).length * Math.round(ADVISOR_WAGE * wageMult());

export function rents(): [string, number][] {
  const r: [string, number][] = [];
  if (growthStage() > 0 && !S.up.ownHQ) r.push(['hovedverksted', 1500 * growthStage()]);
  S.locs.slice(1).forEach((L, i) => { if (!S.up.owned[L.name]) r.push([L.name, LOCS[i + 1].rent || 0]); });
  return r.map(([n, a]) => [n, Math.round(a * inflation())]);
}
export function fixedCosts(): number {
  const w = wagesMech() + wagesStaff();
  return w + Math.round(w * AGA) + rents().reduce((s, r) => s + r[1], 0);
}
export function fixedIncome(): number {
  const u = S.up;
  return u.hotel * 120 + (u.firma ? 600 : 0) + u.lade * 180 + (u.proff ? 400 : 0)
    + (u.sol ? 300 : 0) + u.abo * 250 + u.leie * 500 + (u.museum ? 1000 : 0);
}

// ---------- driftskostnader ----------
/** Overhead vokser med størrelsen: små verksted merker lite, store kjeder betaler mye. */
export function overheadRate(rev: number): number {
  let r = 0.35 * rev / (rev + 500000);
  if (S.staff.admin) r *= 0.85;
  if (S.staff.leder) r *= 0.85;
  if (S.up.lean) r *= Math.max(0.6, 1 - 0.04 * S.up.lean);
  return r;
}

function realCostItems(rev: number, wages: number): [string, number][] {
  const inf = inflation(), bays = allBays().length, lok = S.locs.length, out: [string, number][] = [];
  const people = allBays().filter(b => b.mech).length + STAFF_KEYS.filter(k => S.staff[k]).length + S.locs.filter(L => L.advisor).length;
  // Lønnsrelatert
  if (wages) {
    out.push(['Feriepenger (12 %)', wages * 0.12]);
    out.push(['Pensjon OTP (2 %)', wages * 0.02]);
  }
  // Prosent av omsetning
  if (rev > 0) {
    out.push(['Kortgebyrer og betaling (1,5 %)', rev * 0.015]);
    out.push([`Garanti og reklamasjoner (${S.staff.verksm ? 1 : 2} %)`, rev * (S.staff.verksm ? 0.01 : 0.02)]);
    const stage = growthStage();
    if (stage > 0) {
      out.push([`Kjedeavgift og merkevarekrav (${pct(0.03 * stage)} %)`, rev * 0.03 * stage]);
      out.push([`Resultatbonus ansatte (${pct(0.08 * stage)} %)`, rev * 0.08 * stage]);
    }
    const oh = overheadRate(rev);
    if (oh * rev >= 1) out.push([`Administrasjon, IT og ledelse (${pct(oh)} %)`, rev * oh]);
  }
  for (const equipment of EQUIPMENT_COSTS) {
    if (S.up[equipment.key]) out.push(['Utstyrsdrift – ' + equipment.name, equipment.daily * lok * inf]);
  }
  // Faste driftskostnader (stiger med prisstigning)
  const sp = S.spot || 1;
  out.push([`Strøm og oppvarming (${sp.toFixed(2).replace('.', ',')} kr/kWh)`, bays * 20 * sp * inf * (S.up.sol ? 0.5 : 1)]);
  out.push(['Renhold og sikkerhet', (40 + 460 * growthStage()) * lok * inf]);
  out.push(['HMS, kontroll og sertifisering', (50 + 700 * growthStage()) * lok * inf]);
  const owned = (S.up.ownHQ ? 1 : 0) + S.locs.slice(1).filter(L => S.up.owned[L.name]).length;
  if (owned) out.push(['Eiendomsdrift og kommunale avgifter', owned * 600 * inf]);
  out.push(['Forsikring', (40 * lok + 10 * bays) * inf]);
  if (people) out.push(['IT-systemer og lisenser', people * 40 * inf]);
  out.push(['Vedlikehold av løftebukker', bays * 10 * inf]);
  if (S.today.served) out.push(['Avfall og miljøgebyr', S.today.served * 12]);
  if (S.today.paidJobs) out.push(['Forbruksmateriell', S.today.paidJobs * CONSUMABLES_PER_REPAIR]);
  return out;
}
export function realCostEst(): number {
  const w = wagesMech() + wagesStaff();
  return realCostItems(sum(S.led.inc) + fixedIncome(), w).reduce((s, x) => s + Math.round(x[1]), 0);
}
function bookRealCosts(wages: number): void {
  for (const [n, a] of realCostItems(sum(S.led.inc), wages)) expense(n, a);
  // Ny strømpris for i morgen
  S.spot = Math.round((0.4 + Math.random() * 2.2) * 100) / 100;
  if (S.spot > 2) log(`⚡ Strømprisen stiger til ${S.spot.toFixed(2).replace('.', ',')} kr/kWh i morgen.`);
}

/** Alt som bokføres når dagen er over: lønn, husleie, faste inntekter, driftskostnader, lån og skatt. */
export function bookDayEnd(): void {
  const wm = wagesMech(), ws = wagesStaff();
  if (wm) expense('Lønn mekanikere', wm);
  if (ws) expense('Lønn kontor og ledelse', ws);
  const aga = Math.round((wm + ws) * AGA); if (aga) expense('Arbeidsgiveravgift (14,1 %)', aga);
  for (const [n, r] of rents()) expense('Husleie ' + n, r);
  const u = S.up;
  if (u.hotel) income('Dekkhotell', 120 * u.hotel);
  if (u.proff) income('Delesalg Proff-senter', rnd(250, 550));
  if (u.firma) income('Firmabilavtale (fast)', 600);
  if (u.lade) income('Kundelading', 180 * u.lade);
  if (u.sol) income('Strømsalg solceller', 300);
  if (u.abo) income('Serviceavtaler', 250 * u.abo);
  if (u.leie) income('Leiebilutleie', 500 * u.leie);
  if (u.museum) income('Museumsbilletter', 1000);
  if (u.sponsor) addRep(0.05 * u.sponsor);
  if (u.racing) {
    if (Math.random() < 0.35) { const p = rnd(2500, 7000); income('Premiepenger racing', p); addRep(0.1); toast(`🏁 Racerteamet vant kveldens løp! Premie: ${kr(p)}.`, 'good'); }
    else { expense('Racing-drift', 900); log('🏎️ Racerteamet kom ikke på pallen i kveld.'); }
  }
  bookRealCosts(wm + ws);
  if (S.debt > 0) {
    expense('Renter på lån (1,5 %)', S.debt * LOAN_RATE);
    const inst = installment();
    S.debt -= inst; fin('Avdrag (automatisk)', -inst);
    if (S.debt === 0) toast('🎉 Lånet er nedbetalt – du er gjeldfri!', 'good');
  }
  const drift = sum(S.led.inc) - sum(S.led.exp);
  S.led.tax = drift > 0 ? Math.round(drift * taxRate()) : 0;
  S.money -= S.led.tax;
}

// ---------- bank ----------
export const installment = (): number => Math.min(S.debt, Math.max(500, Math.round(S.debt * 0.05)));
export const creditLimit = (): number =>
  Math.min(250000, Math.round((10000 + 0.2 * S.life + 5000 * (S.locs.length - 1)) / 1000) * 1000);

export function borrow(a: number): void {
  if (S.debt + a > creditLimit()) return;
  S.debt += a; fin('Låneopptak', a);
  toast(`🏦 Lånte ${kr(a)}. Renter og avdrag trekkes hver kveld.`, 'good');
}
export function repay(a: number): void {
  a = Math.min(a, S.debt, Math.floor(Math.max(0, S.money)));
  if (a <= 0) return;
  S.debt -= a; fin('Ekstra nedbetaling', -a);
  toast(S.debt === 0 ? '🎉 Lånet er nedbetalt – du er gjeldfri!' : `🏦 Betalte ned ${kr(a)}.`, 'good');
}

/** Hvis dagen avsluttes nå, uten flere kunder eller tilfeldige hendelser. */
export function dayForecast() {
  const revenue = sum(S.led.inc) + fixedIncome();
  const closingCosts = fixedCosts() + realCostEst() + Math.round(S.debt * LOAN_RATE);
  const beforeTax = revenue - sum(S.led.exp) - closingCosts;
  const tax = Math.round(Math.max(0, beforeTax) * taxRate());
  const debtPayment = installment();
  // Observerte reparasjoner gir et bedre estimat enn normalprisen når det finnes data.
  const averageRevenue = S.today.paidJobs ? S.today.repairRevenue / S.today.paidJobs : 240 * payMult();
  const averageParts = S.today.paidJobs ? S.today.repairParts / S.today.paidJobs : averageRevenue * partsRate();
  const contribution = averageRevenue * (1 - 0.015 - (S.staff.verksm ? 0.01 : 0.02)
    - (0.11 * growthStage()) - overheadRate(revenue)) - averageParts - 12 - CONSUMABLES_PER_REPAIR;
  return { closingCosts, tax, debtPayment, beforeTax, net: beforeTax - tax,
    cash: S.money + fixedIncome() - closingCosts - tax - debtPayment,
    repairsNeeded: contribution > 0 ? Math.ceil(Math.max(0, -beforeTax) / contribution) : null };
}
