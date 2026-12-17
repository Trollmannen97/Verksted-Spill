// Modalvinduer: bank, regnskap, dagsoppgjør, storverksted, ny lokasjon, valg og hjelp.

import { BANKRUPTCY_LIMIT, HARD_AT, LOAN_RATE, NAMES, type LocDef } from './data';
import {
  bookDayEnd, dayForecast, borrow, creditLimit, fixedCosts, fixedIncome, inflation, installment,
  overheadRate, realCostEst, repay, taxRate,
} from './economy';
import { prepareOpening, staffNight } from './game';
import { checkMissions, makeLong, newDaily } from './missions';
import { openSaves } from './savePanel';
import { setSpeed } from './input';
import { S, allBays, clearSave, fresh, markDirty, newLed, newLoc, newToday, replaceSave, save, setState } from './state';
import type { Ledger } from './types';
import { bankOpen, hideModal, modalOpen, setBankOpen, showModal, toast } from './ui';
import { $, kr, pct, pick, sum } from './util';
import { dayReport, reportHtml } from './report';
import { averageRevenue, growthStage, operatingRevenue, GROWTH_START, GROWTH_FULL } from './growth';

const onOk = (fn: () => void = hideModal): void => { $('#mok').onclick = fn; };

// ---------- regnskap ----------
function ledgerHtml(led: Ledger, live: boolean): string {
  const inc = sum(led.inc), exp = sum(led.exp), drift = inc - exp, inv = sum(led.inv);
  const tax = live ? Math.round(Math.max(0, drift) * taxRate()) : led.tax;
  const rows = (o: Record<string, number>, cls: 'pos' | 'neg') => Object.entries(o).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<tr><td class="ind">${k}</td><td class="${cls}">${cls === 'neg' ? '−' : ''}${kr(v)}</td></tr>`).join('')
    || '<tr><td class="ind">Ingen ennå</td><td></td></tr>';
  return `<table class="acct">
    <tr class="h"><td>Driftsinntekter</td><td class="pos">${kr(inc)}</td></tr>${rows(led.inc, 'pos')}
    <tr class="h"><td>Driftskostnader</td><td class="neg">−${kr(exp)}</td></tr>${rows(led.exp, 'neg')}
    <tr class="tot"><td>Driftsresultat</td><td class="${drift >= 0 ? 'pos' : 'neg'}">${kr(drift)}</td></tr>
    <tr><td>Skatt ${Math.round(taxRate() * 100)} %${live ? ' (estimat)' : ''}</td><td class="neg">−${kr(tax)}</td></tr>
    <tr class="tot"><td>Resultat etter skatt</td><td class="${drift - tax >= 0 ? 'pos' : 'neg'}">${kr(drift - tax)}</td></tr>
    ${inv ? `<tr><td>Investeringer <span class="note">(trekkes fra kassa, ikke resultatet)</span></td><td class="neg">−${kr(inv)}</td></tr>` : ''}
    ${Object.entries(led.fin).map(([k, v]) => `<tr><td>${k} <span class="note">(finansiering)</span></td><td class="${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '+' : '−'}${kr(Math.abs(v))}</td></tr>`).join('')}
  </table>`;
}

export function openAccounts(): void {
  if (modalOpen) return;
  const forecast = dayForecast();
  const h = S.hist.slice(-14), max = Math.max(1, ...h.map(x => Math.abs(x.net)));
  showModal(`<h3>Regnskap</h3>
    <h4>Dag ${S.day} · hvis vi stenger nå</h4>
    <table>
      <tr><td>Resultat etter skatt</td><td class="${forecast.net >= 0 ? 'pos' : 'neg'}"><b>${kr(forecast.net)}</b></td></tr>
      <tr><td>Kasse etter oppgjør</td><td><b>${kr(forecast.cash)}</b></td></tr>
      <tr><td>Jobber igjen til overskudd</td><td>${forecast.repairsNeeded === null ? 'For lav margin' : forecast.repairsNeeded ? 'Ca. ' + forecast.repairsNeeded : '0'}</td></tr>
    </table>
    <details><summary>Slik beregnes estimatet</summary>
      <p>Vi regner med ${kr(fixedIncome())} i faste inntekter og ${kr(forecast.closingCosts + forecast.tax)} i gjenstående kostnader og skatt. Avdrag på ${kr(forecast.debtPayment)} trekkes fra kassa.</p>
      <p>Faste kostnader utgjør ${kr(fixedCosts())}. Andre driftskostnader er anslått til ${kr(realCostEst())}, inkludert administrasjon på ${pct(overheadRate(sum(S.led.inc) + fixedIncome()))} %. Prisstigningen er på ${Math.round((inflation() - 1) * 100)} %.</p>
      <p>Vekstnivået er ${Math.round(growthStage() * 100)} % ved en gjennomsnittlig dagsomsetning på ${kr(averageRevenue())}. Tilleggene øker gradvis fra ${kr(GROWTH_START)} til ${kr(GROWTH_FULL)} i omsetning.</p>
      <p class="note">Antall jobber bygger på dagens snitt eller en normaljobb før første reparasjon. Delesalg bruker gjennomsnittet. Nye kunder, hendelser, racing og kommende oppdragsbonuser er utelatt.</p>
    </details>
    <details><summary>Bokført så langt i dag</summary>${ledgerHtml(S.led, true)}</details>
    <h4>Historikk – resultat etter skatt</h4>
    ${h.length ? `<div class="bars">${h.map(x => `<div class="bc" title="Dag ${x.day}: ${kr(x.net)}"><i class="${x.net >= 0 ? 'p' : 'n'}" style="height:${Math.abs(x.net) / max * 100}%"></i></div>`).join('')}</div>
    <div class="barlbl">${h.map(x => `<span>${x.day}</span>`).join('')}</div>
    <div class="history"><table><tr><th>Dag</th><th>Inntekter</th><th>Kostnader</th><th>Skatt</th><th>Resultat</th><th>Kasse</th></tr>
    ${h.slice(-7).reverse().map(x => `<tr><td>${x.day}</td><td>${kr(x.inc)}</td><td>${kr(x.exp)}</td><td>${kr(x.tax)}</td><td class="${x.net >= 0 ? 'pos' : 'neg'}">${kr(x.net)}</td><td>${kr(x.cash)}</td></tr>`).join('')}</table></div>`
    : '<p class="note">Ingen dager avsluttet ennå.</p>'}
    ${h.at(-1)?.report ? `<details><summary>Siste dagsrapport</summary>${reportHtml(h.at(-1)!.report!)}</details>` : ''}
    <button class="btn" id="mok">Lukk</button>`, true, true);
  onOk();
}

// ---------- bank ----------
export function openBank(): void {
  if (modalOpen && !bankOpen) return;
  const lim = creditLimit(), free = Math.max(0, lim - S.debt);
  const loans = [5000, 15000, 40000, 100000].filter(a => a <= Math.max(5000, lim));
  showModal(`<h3>Bank</h3>
    <table>
      <tr><td>Gjeld</td><td class="${S.debt ? 'neg' : ''}"><b>${kr(S.debt)}</b></td></tr>
      <tr><td>Kredittramme</td><td>${kr(lim)}</td></tr>
      <tr><td>Ledig kreditt</td><td>${kr(free)}</td></tr>
      <tr><td>Rente per dag (1,5 %)</td><td>${kr(S.debt * LOAN_RATE)}</td></tr>
      <tr><td>Fast avdrag per dag (5 %, min. 500 kr)</td><td>${kr(installment())}</td></tr>
    </table>
    <p class="note">Kredittrammen øker jo mer du har tjent totalt, og med flere lokasjoner. Lånet er ikke inntekt, men rentene er en kostnad i regnskapet. Banken trekker renter og avdrag hver kveld – også om kassa ikke har dekning.</p>
    <h4>Ta opp lån</h4>
    <div class="bankrow">${loans.map(a => `<button class="btn" data-borrow="${a}" ${S.debt + a > lim ? 'disabled' : ''}>+${kr(a)}</button>`).join('')}</div>
    <h4>Betal ned</h4>
    <div class="bankrow">${[5000, 15000].map(a => `<button class="btn alt" data-repay="${a}" ${!S.debt || S.money < Math.min(a, S.debt) ? 'disabled' : ''}>−${kr(Math.min(a, S.debt || a))}</button>`).join('')}
      <button class="btn alt" data-repay="${S.debt}" ${!S.debt || S.money < S.debt ? 'disabled' : ''}>Alt (${kr(S.debt)})</button></div>
    <button class="btn" id="mok">Lukk</button>`, true, true);
  setBankOpen(true);
  $('#mbox').querySelectorAll<HTMLButtonElement>('[data-borrow]').forEach(b => b.onclick = () => { borrow(+b.dataset.borrow!); markDirty(); openBank(); });
  $('#mbox').querySelectorAll<HTMLButtonElement>('[data-repay]').forEach(b => b.onclick = () => { repay(+b.dataset.repay!); markDirty(); openBank(); });
  onOk();
}

// ---------- valg (brukes av hendelser) ----------
export interface ChoiceOpt { label: string; fn: () => void }
export function choice(title: string, text: string, opts: ChoiceOpt[]): void {
  showModal(`<h3>${title}</h3><p>${text}</p>` +
    opts.map((o, i) => `<button class="btn ${i ? 'alt' : ''}" data-ch="${i}">${o.label}</button>`).join('<div style="height:8px"></div>'));
  $('#mbox').querySelectorAll<HTMLButtonElement>('[data-ch]').forEach(b => b.onclick = () => { hideModal(); opts[+b.dataset.ch!].fn(); markDirty(); save(); });
}

// ---------- store øyeblikk ----------
export function goHard(): void {
  S.hard = true; markDirty(); save();
  showModal(`<h3>Verkstedet vokser!</h3>
    <p>Du har passert ${kr(HARD_AT)} i egenkapital. Kostnadene følger nå omsetningen gradvis.</p>
    <ul>
      <li>Ingen veksttillegg før gjennomsnittlig dagsomsetning passerer ${kr(GROWTH_START)}.</li>
      <li>Tilleggene øker jevnt frem til ${kr(GROWTH_FULL)} i gjennomsnittlig dagsomsetning.</li>
      <li>Ved full vekst: inntil +125 % lønn (+60 % for fagarbeidere og mestere), 1 500 kr i hovedleie og 11 % kjedeavgift og resultatbonus.</li>
      <li>Flere kunder, kundekrav, hendelser og inntil 25 % høyere betaling innføres i samme tempo.</li>
      <li>De siste tre avsluttede dagene bestemmer nivået. Oppdragsbonuser, tips, premiepenger og lån teller ikke.</li>
    </ul>
    <button class="btn" id="mok">Fortsett</button>`);
  onOk();
}

export function openLoc(def: LocDef): void {
  const used = allBays().filter(b => b.mech).map(b => b.mech!.name);
  const L = newLoc(def.name, pick(NAMES.filter(n => !used.includes(n))) || 'Nils');
  S.locs.push(L); markDirty(); save();
  const n = S.locs.length;
  showModal(`<h3>📍 Ny lokasjon: ${def.name}!</h3>
    <p>Du har kjøpt et nytt verksted for ${kr(def.price || 0)}. Nå driver du ${n} steder samtidig:</p>
    <ul>
      <li>🔀 Alle verkstedene går hele tiden – også det du ikke ser på. Bytt med fanene eller tastene 1–${n}.</li>
      <li>🔴 Fanen blir rød når kunder på det andre stedet holder på å gi opp.</li>
      <li>🏗️ ${def.name} starter med én løftebukk og lærlingen ${L.bays[0].mech!.name}.</li>
      <li>📋 Løftebukker, mekanikere, servicerådgiver og parkering må kjøpes per sted.</li>
      <li>🧰 Utstyr, kontor og inntektskilder gjelder for hele kjeden.</li>
      <li>🏢 Husleie for ${def.name}: ${kr(def.rent || 0)} per dag</li>
      <li>🎲 Hendelser kan ramme alle stedene – og kommer oftere</li>
    </ul>
    <button class="btn" id="mok">Klipp snora! ✂️</button>`);
  onOk();
}

// ---------- dagens slutt ----------
export function endDay(): void {
  checkMissions(true);
  bookDayEnd();
  S.up.ad = false;
  const night = staffNight();
  const led = S.led, inc = sum(led.inc), exp = sum(led.exp), net = inc - exp - led.tax;
  const report = dayReport();
  S.hist.push({ day: S.day, inc, exp, tax: led.tax, net, cash: S.money, operatingRevenue: operatingRevenue(), report });
  if (S.hist.length > 30) S.hist.shift();
  const t = S.today;
  const bankrupt = S.money < BANKRUPTCY_LIMIT;
  showModal(`
    <h3>${bankrupt ? '💸 Konkurs!' : `Dag ${S.day} ferdig`}</h3>
    <p>${t.served} ${t.served === 1 ? 'bil' : 'biler'} fikset · ${t.lost} ${t.lost === 1 ? 'kunde' : 'kunder'} dro</p>
    ${night.length ? `<ul>${night.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
    <div class="total">Resultat etter skatt <strong class="${net>=0?'pos':'neg'}">${kr(net)}</strong></div>
    <details><summary>Dagsrapport</summary>${reportHtml(report)}</details>
    <details><summary>Vis regnskap</summary>${ledgerHtml(led, false)}</details>
    <table><tr><td><b>Kasse</b></td><td class="${S.money >= 0 ? '' : 'neg'}"><b>${kr(S.money)}</b></td></tr>
    ${S.debt ? `<tr><td>Gjeld i banken</td><td class="neg">${kr(S.debt)}</td></tr>` : ''}</table>
    ${bankrupt ? `<p>Banken har stengt kontoen. Du klarte deg i ${S.day} dager.</p>` : ''}
    <button class="btn" id="mok">${bankrupt ? 'Start på nytt' : 'Neste dag →'}</button>`, true);
  // Gå videre til neste dag FØR vi lagrer, så en omlasting mens oppgjøret vises
  // ikke spiller samme dag om igjen (med kostnadene allerede trukket).
  if (bankrupt) clearSave(); // ingen vei utenom konkursen
  else { nextDay(); save(); }
  onOk(() => {
    hideModal();
    if (bankrupt) restart();
    else if (S.rush) toast('🛞 Dekksesong! Alle vil skifte dekk i dag.', 'good');
    markDirty();
  });
}

function nextDay(): void {
  S.day++; S.time = 0; S.today = newToday(); S.led = newLed();
  const lm = S.missions.find(m => m.long);
  if (lm && lm.done) S.longLvl++;
  S.missions = [newDaily(), lm && !lm.done ? lm : makeLong()];
  S.rush = S.day > 2 && Math.random() < 0.22;
}

export function showHelp(): void {
  showModal(`<h3>Slik spiller du</h3>
    <p>Start dagen og velg neste bil i køen. Når en bukk blir ledig, kjører den valgte bilen inn. Trykk på bilen igjen for å angre. Tiden ved bilen viser hvor lenge kunden vil vente.</p>
    <p>Trykk på nivået for å se hva neste løftebukk låser opp. Trykk på mekanikeren for å velge arbeidsmåte, gi pause eller bonus, kjøpe kurs og vedlikeholde bukken. Ved 100 % slitasje stopper arbeidet.</p>
    <p>Høyere timepris gir mer per jobb, men færre kunder. Ring kunden om skjulte feil for å unngå gratis garantiarbeid. Følg dagsestimatet for å se om du går i pluss etter kostnader og skatt.</p>
    <p>Kassa må være på minst ${kr(BANKRUPTCY_LIMIT)} etter oppgjøret. Du kan låne penger i banken.</p>
    <p class="note">Mellomrom gir pause. B åpner banken, R regnskap og U butikken. Bytt sted med 1–5. Spillet lagres lokalt hvert tiende sekund mens du spiller. Åpne Lagring for å flytte spillet til en annen enhet.</p>
    <button class="btn" id="mok">Tilbake</button><button class="btn alt" id="helpSaves">Lagring og sikkerhetskopi</button><button class="btn alt" id="reset">Start på nytt</button>`, false, true);
  onOk();
  $('#helpSaves').onclick = openSaves;
  $('#reset').onclick = confirmReset;
}

function restart(): void {
  setState(fresh());
  prepareOpening();
  setSpeed(0, true);
  replaceSave(S);
  $('#log').innerHTML = '';
  $('#latest').textContent = '';
}
export function confirmReset(): void {
  showModal(`<h3>Starte på nytt?</h3><p>Du starter på dag 1 og mister all lagret fremgang. Dette kan ikke angres.</p><button class="btn alt" id="mno">Avbryt</button><button class="btn" id="mok">Ja, start på nytt</button>`, false, true);
  onOk(() => { restart(); hideModal(); });
  $('#mno').onclick = hideModal;
}
