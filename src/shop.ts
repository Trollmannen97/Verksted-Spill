// Butikken: alt som kan kjøpes, og hva som skjer når du kjøper det.

import { ADVISOR_WAGE, EQUIPMENT_COSTS, LEVELS, LEVEL_KEYS, LOCS, MAX_BAYS, WORKSHOP_LEVELS, liftCost, NAMES, STAFF, STAFF_KEYS, type FlagKey, type LevelKey } from './data';
import { expense, invest, partsRate, wage, wageMult, employmentCost } from './economy';
import { openLoc } from './screens';
import { S, allBays, cur, markDirty, qMax } from './state';
import { floatAt, toast } from './ui';
import { kr, pick } from './util';
import { acceptsFleet, specialistSpeed, skillQuality } from './workshop';

export const CATS = ['🏗️ Verksted', '👷 Mekanikere', '🧑‍💼 Kontor', '☕ Kunder', '💰 Inntekt', '🤖 Smart', '🏆 Prestisje', '♾️ Forbedring', '📍 Ekspansjon'];

export let shopTab = 0;
export const setShopTab = (i: number): void => { shopTab = i; markDirty(); };

export interface ShopItem {
  cat: number; key: string; n: string; d: string; cost: number;
  /** Kan kjøpes nå (bortsett fra pris). */
  ok: boolean;
  /** Allerede kjøpt / maks nivå. */
  own?: boolean;
  /** Hvorfor den er låst. */
  why?: string;
  /** Gjelder bare lokasjonen du ser på. */
  local?: boolean;
}

const isLevel = (k: string): k is LevelKey => (LEVEL_KEYS as readonly string[]).includes(k);

export function shopItems(): ShopItem[] {
  const L = cur(), bays = L.bays, u = S.up, wm = wageMult();
  const freeBay = bays.some(b => !b.mech);
  const nextLevel = WORKSHOP_LEVELS[bays.length];
  const starterLift = S.locs.length === 1 && bays.length === 1;
  const lvl = (k: LevelKey, max?: number) => max ? `nivå ${u[k]}/${max}` : `nivå ${u[k]} → ${u[k] + 1}`;
  const req = (cond: boolean, why: string): Partial<ShopItem> => cond ? {} : { ok: false, why, own: false };
  const items: ShopItem[] = [
    { cat: 0, key: 'lift', local: true, n: 'Ny løftebukk', d: nextLevel ? `${nextLevel.name} · ${nextLevel.benefit}. Ansett en mekaniker etter kjøpet.` : 'Storverksted · Alle seks bukkene er på plass.', cost: starterLift ? 2000 : liftCost(bays.length), ok: !!nextLevel },
    { cat: 0, key: 'tools', n: 'Bedre verktøy', d: `+20 poeng fartsbonus per nivå (avtakende samlet effekt) (nivå ${u.tools}/5)`, cost: 1200 * Math.pow(2.2, u.tools), ok: u.tools < 5 },
    { cat: 0, key: 'diag', n: 'Diagnoseverktøy', d: '+100 poeng fartsbonus på feilsøking (avtakende samlet effekt)', cost: 8000, ok: !u.diag },
    { cat: 0, key: 'lager', n: 'Eget delelager', d: 'Aldri forsinkede deler, varekost 38 % → 33 %', cost: 12000, ok: !u.lager },
    { cat: 0, key: 'aggregat', n: 'Strømaggregat', d: 'Strømbrudd stopper ikke verkstedet', cost: 15000, ok: !u.aggregat },
    { cat: 0, key: 'glass', n: 'Glassverksted', d: 'Låser opp frontrute-jobber', cost: 18000, ok: !u.glass },
    { cat: 0, key: 'elbil', n: 'Elbil-sertifisering', d: 'Låser opp batterijobber på elbil', cost: 30000, ok: !u.elbil },
    { cat: 0, key: 'lakk', n: 'Lakkboks', d: 'Låser opp skade & lakk – store jobber', cost: 60000, ok: !u.lakk },
  ];
  for (let l = 1; l <= 3; l++) items.push({ cat: 1, local: true, key: 'hire' + l, n: `Ansett ${LEVELS[l].title.toLowerCase()}`, d: `Fart ×${LEVELS[l].speed}${l >= 2 ? ` · +${Math.round((specialistSpeed(l,'brems')-1)*100)} % fart på bremser, feilsøking, registerreim, lakk og elbil · ${Math.round((1-skillQuality(l))*100)} % lavere risiko for slurv` : ''} · lønn ${kr(wage({name: '', lvl: l}))}/dag · totalt ca. ${kr(employmentCost(wage({name: '', lvl: l})))}/dag med arbeidsgiverkostnader`, cost: LEVELS[l].hire, ok: freeBay, why: 'Trenger ledig løftebukk' });
  items.push({ cat: 1, key: 'pauserom', n: '🛋️ Pauserom', d: 'Mekanikerne blir 25 % mindre slitne og henter seg inn dobbelt så fort når de er ledige', cost: 10000, ok: !u.pauserom, own: u.pauserom });
  items.push({ cat: 1, local: true, key: 'advisor', n: 'Servicerådgiver', d: `Kjører inn biler automatisk · lønn ${Math.round(ADVISOR_WAGE * wm)} kr/dag · totalt ca. ${kr(employmentCost(Math.round(ADVISOR_WAGE * wm)))}/dag med arbeidsgiverkostnader`, cost: 10000, ok: !L.advisor, own: L.advisor });
  for (const k of STAFF_KEYS) { const s = STAFF[k]; items.push({ cat: 2, key: 'staff:' + k, n: `${s.icon} ${s.n}`, d: `${s.d} · lønn ${Math.round(s.wage * wm)} kr/dag · totalt ca. ${kr(employmentCost(Math.round(s.wage * wm)))}/dag med arbeidsgiverkostnader`, cost: s.hire, ok: !S.staff[k], own: !!S.staff[k] }); }
  items.push(
    { cat: 3, key: 'coffee', n: 'Kaffemaskin & wifi', d: `Kundene venter lenger (nivå ${u.coffee}/3)`, cost: 750 * Math.pow(2, u.coffee), ok: u.coffee < 3 },
    { cat: 3, local: true, key: 'queue', n: 'Større kundeparkering', d: `+2 plasser i køen (${qMax()} av maks 20)`, cost: Math.round(3000 * Math.pow(1.8, L.queueUp)), ok: qMax() < 20 },
    { cat: 3, key: 'laan', n: 'Lånebiler', d: 'Halvt omdømmetap når kunder gir opp', cost: 15000, ok: !u.laan },
    { cat: 4, key: 'vask', n: 'Vaskehall', d: 'Selg vask til alle: +60 kr per bil', cost: 20000, ok: !u.vask },
    { cat: 4, key: 'bilpleie', n: 'Bilpleie & polering', d: '15 % av kundene kjøper polering: +350 kr', cost: 25000, ok: !u.bilpleie },
    { cat: 4, key: 'hotel', n: 'Dekkhotell', d: `+120 kr fast per dag (nivå ${u.hotel}/5)`, cost: Math.round(5000 * Math.pow(1.8, u.hotel)), ok: u.hotel < 5 },
    { cat: 4, key: 'lade', n: 'Hurtiglader for kunder', d: `+180 kr fast per dag (nivå ${u.lade}/3)`, cost: Math.round(12000 * Math.pow(1.7, u.lade)), ok: u.lade < 3 },
    { cat: 4, key: 'proff', n: 'Proff-senter (delesalg)', d: 'Selger deler til bedrifter: 250–550 kr per dag', cost: 35000, ok: !u.proff && u.lager, own: u.proff, why: 'Krever eget delelager' },
    { cat: 4, key: 'firma', n: 'Firmabilavtale', d: '+600 kr fast per dag og firmabiler på steder med minst tre bukker – 400 kr bot hvis en firmabil gir opp', cost: 25000, ok: !u.firma && S.locs.some(acceptsFleet), own: u.firma, why: 'Krever et lokalverksted (3 bukker)' },
    { cat: 4, key: 'bruktbil', n: 'Bruktbilhall', d: 'Selger bruktbiler jevnlig (krever bruktbilselger). Noen blir reklamert.', cost: 100000, ok: !u.bruktbil, own: u.bruktbil },
    { cat: 4, key: 'ad', n: 'Radioreklame', d: `${S.staff.marked ? '50' : '30'} % flere kunder resten av dagen`, cost: 1500, ok: !u.ad, own: u.ad },
    { cat: 3, key: 'valet', n: '🚚 Henting og levering', d: 'Vi henter og leverer bilen: +12 % pris og 10 % mer tålmodige kunder', cost: 60000, ok: !u.valet, own: u.valet },
    { cat: 4, key: 'abo', n: '🔁 Serviceavtaler (abonnement)', d: `+250 kr fast per dag per nivå (${lvl('abo', 5)})`, cost: Math.round(30000 * Math.pow(1.6, u.abo)), ok: u.abo < 5 },
    { cat: 4, key: 'leie', n: '🚗 Leiebilavdeling', d: `+500 kr fast per dag per nivå (${lvl('leie', 3)})`, cost: Math.round(80000 * Math.pow(1.7, u.leie)), ok: u.leie < 3 },

    // 🤖 Smart teknologi
    { cat: 5, key: 'booking', n: '📅 Digital timebestilling', d: `Kundene venter 15 % lenger per nivå (${lvl('booking', 3)})`, cost: 15000 * Math.pow(2, u.booking), ok: u.booking < 3 },
    { cat: 5, key: 'ai', n: '🧠 AI-diagnose', d: `+10 poeng fartsbonus per nivå (avtakende samlet effekt) (${lvl('ai', 3)})`, cost: 35000 * Math.pow(2, u.ai), ok: u.ai < 3, ...req(u.diag, 'Krever diagnoseverktøy') },
    { cat: 5, key: 'autodeler', n: '📦 Automatisk delebestilling', d: `Varekost −2 prosentpoeng per nivå, nå ${Math.round(partsRate() * 100)} % (${lvl('autodeler', 3)})`, cost: 15000 * Math.pow(2, u.autodeler), ok: u.autodeler < 3, ...req(u.lager, 'Krever eget delelager') },
    { cat: 5, key: 'dekkrobot', n: '🦾 Dekkskiftrobot', d: '+200 poeng fartsbonus på dekkskift (avtakende samlet effekt)', cost: 90000, ok: !u.dekkrobot, own: u.dekkrobot, ...req(u.hotel >= 1 || u.dekkrobot, 'Krever dekkhotell') },
    { cat: 5, key: 'vaskrobot', n: '🫧 Vaskerobot', d: 'Vask gir 130 kr per bil i stedet for 60', cost: 70000, ok: !u.vaskrobot, own: u.vaskrobot, ...req(u.vask || u.vaskrobot, 'Krever vaskehall') },
    { cat: 5, key: 'skole', n: '🎓 Opplæringssenter', d: 'Kurs 50 % billigere, og lærlinger blir fagarbeidere av seg selv etter 15 biler', cost: 50000, ok: !u.skole, own: u.skole },
    { cat: 5, key: 'app', n: '📱 Kundeapp', d: 'Flere VIP-kunder fra nivå 5 og mer omdømme per fornøyd kunde', cost: 65000, ok: !u.app, own: u.app, ...req(u.booking >= 1 || u.app, 'Krever digital timebestilling') },
    { cat: 5, key: 'sol', n: '☀️ Solcelleanlegg', d: '+300 kr/dag i strømsalg, og strømbrudd stopper ikke verkstedet', cost: 120000, ok: !u.sol, own: u.sol },

    // 🏆 Prestisje
    { cat: 6, key: 'sponsor', n: '⚽ Sponsor lokalt fotballag', d: `+5 % kunder og litt omdømme hver dag per nivå (${lvl('sponsor', 3)})`, cost: 20000 * Math.pow(2, u.sponsor), ok: u.sponsor < 3 },
    { cat: 6, key: 'racing', n: '🏎️ Racerteam', d: 'Kjører løp hver kveld: 35 % sjanse for 2 500–7 000 kr i premie – ellers 900 kr i driftskostnad', cost: 150000, ok: !u.racing, own: u.racing },
    { cat: 6, key: 'showroom', n: '🛋️ Showroom & kundelounge', d: 'Kundene venter 20 % lenger og betaler 5 % mer', cost: 180000, ok: !u.showroom, own: u.showroom },
    { cat: 6, key: 'hytte', n: '🏔️ Firmahytte', d: 'Gladere ansatte: færre sykdomsdager og færre som sier opp', cost: 250000, ok: !u.hytte, own: u.hytte },
    { cat: 6, key: 'museum', n: '🏛️ Veteranbilmuseum', d: '+1 000 kr/dag i billettinntekter', cost: 400000, ok: !u.museum, own: u.museum, ...req(S.locs.length >= 2 || u.museum, 'Krever to lokasjoner') },

    // ♾️ Uendelig forbedring
    { cat: 7, key: 'lean', n: '⚙️ Lean-effektivisering', d: `+4 poeng fartsbonus (avtakende samlet effekt) og −4 % administrasjonskostnader (${lvl('lean')})`, cost: Math.round(20000 * Math.pow(1.4, u.lean)), ok: true },
    { cat: 7, key: 'premium', n: '💎 Premiumservice', d: `+3 % pris på alle jobber (${lvl('premium')})`, cost: Math.round(30000 * Math.pow(1.4, u.premium)), ok: true },
    { cat: 7, key: 'brand', n: '📣 Merkevarebygging', d: `+3 % flere kunder (${lvl('brand')})`, cost: Math.round(25000 * Math.pow(1.4, u.brand)), ok: true },
  );

  // 📍 Ekspansjon: kjøp nye steder og egne lokaler
  const next = LOCS[S.locs.length];
  const newest = S.locs[S.locs.length - 1];
  if (next && next.price) items.push({ cat: 8, key: 'loc', n: `🏗️ Kjøp verksted på ${next.name}`, d: `Nytt sted med én løftebukk og en lærling · husleie ${kr(next.rent || 0)}/dag, i tillegg til lønn og øvrig drift`, cost: next.price, ok: newest.bays.length >= MAX_BAYS, why: `Krever storverksted på ${newest.name} (${newest.bays.length}/${MAX_BAYS} bukker)` });
  else items.push({ cat: 8, key: 'loc', n: '🏗️ Alle lokasjoner er åpnet', d: 'Du eier hele kjeden!', cost: 0, ok: false, own: true });
  if (S.hard) items.push({ cat: 8, key: 'ownHQ', n: '🔑 Kjøp hovedlokalet', d: 'Slipp gradvis hovedleie på inntil 1 500 kr/dag. Eiendomsdrift: 600 kr/dag før prisstigning', cost: 300000, ok: !u.ownHQ, own: u.ownHQ });
  S.locs.slice(1).forEach((Lc, i) => {
    const rent = LOCS[i + 1].rent || 0;
    items.push({ cat: 8, key: 'own:' + Lc.name, n: `🔑 Kjøp lokalene på ${Lc.name}`, d: `Slipp husleie på ${kr(rent)}/dag. Eiendomsdrift: 600 kr/dag før prisstigning`, cost: rent * 100, ok: !u.owned[Lc.name], own: !!u.owned[Lc.name] });
  });

  for (const equipment of EQUIPMENT_COSTS) {
    const item = items.find(it => it.key === equipment.key);
    if (item) item.d += ` · Drift: ${equipment.daily} kr per lokasjon/dag før prisstigning`;
  }
  for (const it of items) if (it.own === undefined) it.own = !it.ok && !it.why;
  return items;
}

export function buy(key: string): void {
  const it = shopItems().find(i => i.key === key);
  if (!it || !it.ok || S.money < it.cost) return;
  if (key.startsWith('hire') || key.startsWith('staff:') || key === 'advisor') expense('Rekruttering', it.cost);
  else if (key === 'ad') expense('Reklame', it.cost);
  else invest('Investeringer', it.cost);

  if (key === 'ad') toast('📻 «Trenger bilen service? Ring oss!» Reklamen går på lufta.', 'good');
  if (key === 'loc') { markDirty(); return openLoc(LOCS[S.locs.length]); }

  const L = cur();
  if (key.startsWith('own:')) { S.up.owned[key.slice(4)] = true; toast(`🔑 Lokalene på ${key.slice(4)} er nå dine. Ingen mer husleie der!`, 'good'); }
  else if (key === 'lift') {
    L.bays.push({ mech: null, car: null });
    const level = WORKSHOP_LEVELS[L.bays.length - 1];
    toast(`${level.name} · ${level.benefit}`, 'good');
  }
  else if (key === 'advisor') L.advisor = true;
  else if (key === 'queue') L.queueUp++;
  else if (key.startsWith('staff:')) {
    const k = key.slice(6) as keyof typeof STAFF;
    S.staff[k] = true; toast(`👋 ${STAFF[k].icon} Ny ${STAFF[k].n.toLowerCase()} er på plass!`, 'good');
  }
  else if (key.startsWith('hire')) {
    const used = allBays().filter(b => b.mech).map(b => b.mech!.name);
    const name = pick(NAMES.filter(n => !used.includes(n))) || pick(NAMES);
    L.bays.find(b => !b.mech)!.mech = { name, lvl: +key.slice(4) };
    toast(`👋 ${name} begynner i dag!`, 'good');
  }
  else if (isLevel(key)) S.up[key]++;
  else S.up[key as FlagKey] = true;
  floatAt(document.querySelector(`[data-buy="${key}"]`), '−' + kr(it.cost), true);
  markDirty();
}
