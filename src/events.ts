// Tilfeldige hendelser: strømbrudd, sykdom, influencere, bokettersyn …

import { addRep, expense, income } from './economy';
import { spawnCar } from './game';
import { choice } from './screens';
import { S, markDirty, qMax, where } from './state';
import type { Car, Loc } from './types';
import { log, toast } from './ui';
import { kr, pick, rnd } from './util';
import { acceptsVIP } from './workshop';
import { growthStage } from './growth';

interface GameEvent {
  /** Relativ sannsynlighet. */
  w: number;
  /** Dårlige hendelser kommer oftere i storverksted og sjeldnere med daglig leder. */
  bad?: boolean;
  ok: (L: Loc) => boolean;
  run: (L: Loc) => void;
}

const sickTime = (): number => S.staff.verksm ? 10 : 20;
/** Endre humøret til alle mekanikere. */
const cheer = (d: number): void => { for (const L of S.locs) for (const b of L.bays) if (b.mech) b.mech.morale = Math.max(0, Math.min(100, (b.mech.morale ?? 70) + d)); };

/** Sett en påbegynt bil tilbake først i køen. Er køen full, henter kunden bilen og drar. */
export function requeue(L: Loc, car: Car): boolean {
  if (L.queue.length < qMax(L)) { car.patience = car.maxP; L.queue.unshift(car); return true; }
  log(`🚗 Køen var full, så ${car.owner} hentet bilen og kjørte til et annet verksted.${where(L)}`);
  return false;
}

const EVENTS: GameEvent[] = [
  { w: 3, bad: true, ok: () => true, run() {
    if (S.up.aggregat || S.up.sol) { toast(`⚡ Strømbrudd i nabolaget – men ${S.up.sol ? 'solcellene og batteriet' : 'aggregatet'} holder oss i gang! 🔋`, 'good'); return; }
    S.fx.blackout = 10; toast('⚡ Strømbrudd! Alle løftebukker står stille i 10 sekunder.', 'bad'); } },

  { w: 3, bad: true, ok: L => L.bays.some(b => b.car && !(b.car.stuck! > 0)), run(L) {
    const car = pick(L.bays.filter(b => b.car && !(b.car.stuck! > 0))).car!;
    if (S.up.lager) { toast(`📦 Leverandøren er forsinket – men delene til ${car.owner}s bil lå på eget lager.${where(L)}`, 'good'); return; }
    car.stuck = 12; toast(`📦 Delene til ${car.owner}s bil er forsinket. Løftebukken er opptatt i 12 sek.${where(L)}`, 'bad'); } },

  { w: 2, bad: true, ok: L => L.bays.filter(b => b.mech && !(b.sick! > 0)).length > 1, run(L) {
    const b = pick(L.bays.filter(b => b.mech && !(b.sick! > 0))), m = b.mech!;
    if (S.up.hytte && Math.random() < 0.6) { toast(`🏔️ ${m.name} kjente en forkjølelse komme, men helgen på firmahytta ga ny energi.${where(L)}`, 'good'); return; }
    b.sick = sickTime();
    const had = b.car, back = had && requeue(L, had); b.car = null;
    toast(`🤒 ${m.name} ble dårlig og må hvile i ${sickTime()} sek.${had ? (back ? ' Bilen ble satt tilbake i køen.' : ' Køen var full, så kunden dro.') : ''}${where(L)}`, 'bad'); } },

  { w: 2, bad: true, ok: () => S.locs.some(L => L.queue.length > 0), run() {
    S.fx.grumpy = 20; toast('☕ Kaffemaskinen streiker! Kundene blir dobbelt så fort sure i 20 sek.', 'bad'); } },

  { w: 1, bad: true, ok: () => S.day >= 4, run() {
    const a = Math.round(rnd(800, 2000));
    expense('Uforutsett: vannlekkasje', a);
    toast(`💧 Vannlekkasje i garderoben! Rørleggeren kostet ${kr(a)}.`, 'bad'); } },

  { w: 3, ok: () => true, run() {
    const t = Math.round(rnd(100, 300)); income('Tips', t);
    toast(`💌 En fornøyd kunde kom innom med ${kr(t)} i tips og en bløtkake!`, 'good'); } },

  { w: 2, ok: () => S.day >= 2, run() {
    S.fx.snow = 25; toast('❄️ Første snøfall! Folk strømmer til for vinterdekk.', 'good');
    for (const L of S.locs) { spawnCar('dekk', false, L); spawnCar('dekk', false, L); } } },

  { w: 2, ok: L => acceptsVIP(L) && L.queue.length < qMax(L) && S.served >= 3, run(L) {
    const c = spawnCar(null, true, L);
    if (c) toast(`⭐ VIP! ${c.owner} kom inn med en sjelden veteranbil. Betaler tre ganger så mye, men har dårlig tid!${where(L)}`, 'good'); } },

  { w: 2, ok: () => S.money >= 250, run() {
    choice('🍕 Lunsj?', 'Mekanikerne er sultne og begynner å se lengselsfullt mot pizzeriaen over gata.', [
      { label: 'Spander pizza (250 kr) – +50 poeng fartsbonus i 25 sek (avtakende effekt)', fn() { expense('Velferd (pizza)', 250); S.fx.boost = 25; cheer(8); toast('🍕 Pizza! Mekanikerne jobber som lyn – og humøret steg.', 'good'); } },
      { label: 'Matpakke i dag', fn() { cheer(-3); toast('🥪 Brødskive med brunost. Stemningen er… grei.'); } },
    ]); } },

  { w: 2, ok: L => L.queue.length > 0 && S.money >= 200, run(L) {
    const c = pick(L.queue);
    choice('🔑 Nøkkelen er borte', `${c.owner} har mistet bilnøkkelen og står fortvilet i resepsjonen${S.locs.length > 1 ? ' på ' + L.name : ''}.`, [
      { label: 'Ring låsesmed (200 kr) – kunden blir glad', fn() { expense('Kundeservice (låsesmed)', 200); addRep(0.3); c.patience = c.maxP; toast(`🙏 ${c.owner} er evig takknemlig og venter gjerne.`, 'good'); } },
      { label: '«Det er ikke vårt problem»', fn() { L.queue = L.queue.filter(x => x !== c); addRep(-0.3); toast(`😤 ${c.owner} tok taxi hjem og ga deg én stjerne på nett.`, 'bad'); } },
    ]); } },

  { w: 2, ok: () => true, run() {
    choice('📸 Influencer på besøk', 'En bilinfluencer vil filme verkstedet. Det betyr rydding – alt arbeid stopper i 8 sekunder.', [
      { label: 'Ja! Rydd og smil (+omdømme)', fn() { S.fx.blackout = 8; addRep(0.6); toast('🎬 Videoen gikk viralt! Nye kunder er på vei.', 'good'); } },
      { label: 'Nei, vi har biler å fikse', fn() { toast('Influenceren dro til konkurrenten i stedet. Deres tap.'); } },
    ]); } },

  { w: 1, ok: () => S.day >= 3, run() {
    choice('📋 Uanmeldt kontroll', 'Importøren står i døra og vil gå gjennom verkstedet.', [
      { label: 'Ta imot dem skikkelig (stopp 10 sek, +omdømme)', fn() { S.fx.blackout = 10; addRep(0.4); toast('✅ Bestått med glans!', 'good'); } },
      { label: 'Si at sjefen er på kurs', fn() {
        if (Math.random() < 0.5) { addRep(-0.5); toast('❌ De så deg gjennom vinduet. Omdømmet tok en smell.', 'bad'); }
        else toast('😅 Det gikk… denne gangen.'); } },
    ]); } },

  { w: 1, ok: () => S.day >= 3 && S.money >= 600, run() {
    choice('🧾 Brev fra Skatteetaten', 'Skatteetaten varsler bokettersyn. Regnskapet bør være i orden…', [
      { label: S.staff.regn ? 'Regnskapsføreren tar seg av det' : 'Betal revisor for å rydde (600 kr)', fn() {
        if (S.staff.regn) toast('🧾 Alt var i skjønneste orden. Godt å ha regnskapsfører!', 'good');
        else { expense('Revisor', 600); toast('🧾 Revisoren ryddet opp. Bokettersynet gikk fint.', 'good'); } } },
      { label: 'Det går nok bra', fn() {
        if (Math.random() < 0.5) { const f = Math.round(Math.max(1000, S.money * 0.05)); expense('Tilleggsskatt', f); toast(`💸 Feil i bilagene. Tilleggsskatt: ${kr(f)}.`, 'bad'); }
        else toast('😅 De fant ingenting. Puh.'); } },
    ]); } },

  { w: 1, ok: L => S.money >= 400 && L.bays.some(b => b.mech), run(L) {
    const m = L.bays.filter(b => b.mech).map(b => b.mech!).sort((a, z) => (a.morale ?? 70) - (z.morale ?? 70) + rnd(-15, 15))[0];
    choice('💬 Lønnsprat', `${m.name}${S.locs.length > 1 ? ' på ' + L.name : ''} banker på døra: «Jeg har fått et tilbud fra et annet verksted…»`, [
      { label: 'Gi en bonus (400 kr)', fn() { expense('Bonus', 400); S.fx.boost = 20; m.morale = Math.min(100, (m.morale ?? 70) + 25); toast(`😊 ${m.name} blir, og hele kjeden jobber ekstra hardt en stund.`, 'good'); } },
      { label: '«Lykke til der borte»', fn() {
        const b = L.bays.find(b => b.mech === m);
        if (b && Math.random() < (1 - (m.morale ?? 70) / 100) * (S.up.hytte ? 0.3 : 0.9)) {
          if (b.car) requeue(L, b.car);
          b.mech = null; b.car = null; b.sick = 0;
          toast(`👋 ${m.name} sa opp på dagen. Løftebukken står uten mekaniker.${where(L)}`, 'bad');
        } else { m.morale = Math.max(0, (m.morale ?? 70) - 15); toast(`🤷 ${m.name} ble likevel, men er ikke fornøyd.`); } } },
    ]); } },
];

export function randomEvent(): void {
  const L = pick(S.locs), pool: [GameEvent, number][] = [];
  let total = 0;
  for (const e of EVENTS) {
    if (!e.ok(L)) continue;
    let w = e.w;
    if (e.bad) w *= (1 + growthStage()) * (S.staff.leder ? 0.5 : 1);
    pool.push([e, w]); total += w; // desimalvekter, så halvering virker også på sjeldne hendelser
  }
  let r = Math.random() * total;
  for (const [e, w] of pool) if ((r -= w) < 0) { e.run(L); break; }
  markDirty();
}
