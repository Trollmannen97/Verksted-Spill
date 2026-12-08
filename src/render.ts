// Tegner skjermen. render() bygger HTML-en på nytt (når noe er endret),
// update() oppdaterer tall og progresjonsbarer hver frame.

import { BONUS, DAY_LEN, JOBS, LEVELS, PRICE_MAX, PRICE_MIN, STAFF, STAFF_KEYS } from './data';
import { acceptChance, demandF, fixedIncome, growthF, payMult, price, wage, employmentCost } from './economy';
import { dayForecast } from './economy';
import { customer, MAINTENANCE_COST, MODES, wear, workMode } from './workshop';
import { fatigue, faultText, mechRate, moodIcon, morale, trainCost } from './game';
import { makeLong, mProg, newDaily } from './missions';
import { CATS, shopItems, shopTab, type ShopItem } from './shop';
import { S, clearDirty, cur, qMax } from './state';
import { $, kr } from './util';
import { growthStage } from './growth';

function stars(r: number): string {
  const full = Math.round(r * 2) / 2;
  let s = '';
  for (let i = 1; i <= 5; i++) s += full >= i ? '★' : (full >= i - 0.5 ? '⯪' : '☆');
  return s;
}

/** Endrer seg når noe i butikken blir/ikke blir råd til, så butikken tegnes på nytt. */
let lastShopKey = '';
function shopKey(): string {
  return shopItems().map(i => S.money >= i.cost ? 1 : 0).join('')
    + cur().bays.map(b => b.mech ? +(S.money >= trainCost(b.mech)) : 0).join('') + +(S.money >= BONUS) + +(S.money >= MAINTENANCE_COST);
}
export const shopChanged = (): boolean => shopKey() !== lastShopKey;

export function render(): void {
  const L = cur();
  if (!S.missions.some(m => !m.long)) S.missions.unshift(newDaily());
  if (!S.missions.some(m => m.long)) S.missions.push(makeLong());

  $('#missions').innerHTML = S.missions.map((m, i) => `
    <div class="mission ${m.done ? 'ok' : ''} ${m.failed ? 'fail' : ''}">
      <div class="mt"><span>${m.long ? '🏁 Langsiktig oppdrag' : '🎯 Dagens oppdrag'}</span><span id="mc-${i}"></span></div>
      <div class="mx">${m.text}</div>
      <div class="bar"><i id="mp-${i}"></i></div>
      <div class="mr">${m.done ? '✓ Fullført – ' + kr(m.reward) + ' utbetalt' : m.failed ? '✗ Feilet – nytt oppdrag i morgen' : 'Belønning: ' + kr(m.reward) + ' + omdømme'}</div>
    </div>`).join('');

  const p = price(), pp = Math.round(p * 100), demand = 1 / demandF();
  $('#price').innerHTML = `<span title="Høy pris: mer betalt per bil, men færre kunder, mindre omdømme per jobb og færre som sier ja til ekstra reparasjoner.">💰 Timepris</span>
    <button class="btn" data-price="-1" ${p <= PRICE_MIN + 1e-9 ? 'disabled' : ''} aria-label="Senk prisen">−</button>
    <b class="${pp > 100 ? 'pos' : pp < 100 ? 'neg' : ''}">${pp} %</b>
    <button class="btn" data-price="1" ${p >= PRICE_MAX - 1e-9 ? 'disabled' : ''} aria-label="Øk prisen">+</button>
    <span class="pn">${pp === 100 ? 'Normalpris' : `Kunder ×${demand.toFixed(1).replace('.', ',')}`}</span>`;

  $('#queue').innerHTML = L.queue.length ? L.queue.map(c => `
    <div class="car ${c.vip ? 'vip' : ''} ${c.fleet ? 'fleet' : ''} ${c.warranty ? 'back' : ''}" data-qid="${c.id}" title="Klikk for å kjøre inn">
      <div class="ico" style="filter:hue-rotate(${c.hue}deg)">${c.emoji}</div>
      <div><div class="t">${c.warranty ? '🔁 Garanti · ' : ''}${c.vip ? '⭐ VIP · ' : ''}${c.fleet ? '🏢 ' : ''}${JOBS[c.job].icon} ${JOBS[c.job].name}</div>
      <div class="s">${customer(c).label} · ${c.owner} · ${c.model} · ${c.warranty ? 'gratis' : '~' + kr(c.pay * payMult())}</div>
      <div class="bar"><i id="pb-${c.id}"></i></div></div>
    </div>`).join('') : '<div class="empty">Ingen biler i kø.<br>Hent deg en kaffe ☕</div>';
  $('#qcount').textContent = `${L.queue.length}/${qMax()}`;

  const office = STAFF_KEYS.filter(k => S.staff[k]).map(k => `<span class="chip" title="${STAFF[k].d}">${STAFF[k].icon} ${STAFF[k].n}</span>`);
  if (L.advisor) office.unshift('<span class="chip">🧑‍🔧 Servicerådgiver</span>');
  $('#office').innerHTML = office.length ? 'Kontoret: ' + office.join('') : '';

  $('#bays').innerHTML = L.bays.map((b, i) => {
    const m = b.mech, c = b.car;
    return `<div class="bay" data-bay="${i}">
      <div class="no">Løftebukk ${i + 1}</div>
      <div class="equipment"><span class="${wear(b) >= 80 ? 'neg' : ''}">Slitasje: ${Math.floor(wear(b))} %${wear(b) >= 100 ? ' · Ute av drift' : wear(b) >= 80 ? ' · Vedlikehold anbefalt' : ''}</span>
        <button class="btn mini" data-maintain="${i}" ${b.maintenance! > 0 || wear(b) <= 0 || S.money < MAINTENANCE_COST ? 'disabled' : ''} title="Stanser løftebukken i 10 sekunder og nullstiller slitasjen">🛠️ ${MAINTENANCE_COST} kr</button>
        <span id="maintenance-${i}"></span></div>
      <div class="work-modes" aria-label="Arbeidsmåte">${(Object.entries(MODES) as [keyof typeof MODES, typeof MODES[keyof typeof MODES]][]).map(([key, mode]) => `<button class="btn mini ${(b.mode ?? 'normal') === key ? 'on' : ''}" data-mode="${key}" data-mode-bay="${i}" ${c ? 'disabled' : ''} title="${key === 'quick' ? '25 % raskere, mer slitasje og større garantirisiko' : key === 'careful' ? '20 % tregere, lavere garantirisiko' : 'Vanlig fart og garantirisiko'}">${mode.label}</button>`).join('')}</div>
      ${m ? `<div class="mech">👷 ${m.name} <span class="lvl" title="Lønn ${wage(m)} kr/dag">${LEVELS[m.lvl].title}</span>
        ${b.sick! > 0 ? '<span class="sick">🤒 Syk</span>' : m.lvl < 3 ? `<button class="btn train" data-train="${i}" ${S.money < trainCost(m) ? 'disabled' : ''} title="Kurs til ${LEVELS[m.lvl + 1].title.toLowerCase()}: ${kr(trainCost(m))}. Ny lønn: ${wage({...m, lvl: m.lvl + 1})} kr/dag">🎓 ${kr(trainCost(m))}</button>` : ''}</div>`
          : '<div class="idle">Ingen mekaniker – ansett i butikken</div>'}
      ${m && m.lvl < 3 ? `<div class="note">Etter kurs: lønn ${kr(wage({...m, lvl: m.lvl + 1}))}/dag. Merkostnad med arbeidsgiverkostnader: ca. ${kr(employmentCost(wage({...m, lvl: m.lvl + 1})) - employmentCost(wage(m)))}/dag.</div>` : ''}
      ${m && !(b.sick! > 0) ? `<div class="mstat">
        <span title="Energi – slitne mekanikere jobber tregere">⚡</span><div class="bar en"><i id="eb-${i}"></i></div>
        <span id="mo-${i}" title="Humør ${Math.round(morale(m))}/100">${moodIcon(m)}</span>
        ${b.rest! > 0 ? '<span class="resting">😴 Pause</span>' : `${c ? '' : `<button class="btn mini" data-rest="${i}" title="Pause i 12 sek: henter seg raskt inn">☕</button>`}
        <button class="btn mini" data-bonus="${i}" ${S.money < BONUS ? 'disabled' : ''} title="Bonus: +25 humør, litt mindre sliten">💰 ${BONUS}</button>`}
      </div>` : ''}
      <div class="lift">${c ? `
        <div class="big ${m && !(c.stuck! > 0) ? 'working' : ''}" style="filter:hue-rotate(${c.hue}deg)">${c.emoji}</div>
        <div class="job">${c.vip ? '⭐ ' : ''}${c.fleet ? '🏢 ' : ''}${JOBS[c.job].icon} ${JOBS[c.job].name} · ${customer(c).label} · ${workMode(c).label}${c.extra.map(k => ' + ' + JOBS[k].icon).join('')} · ${c.owner}</div>
        ${c.stuck! > 0 ? '<div class="stuck">⏳ Venter på deler</div>' : ''}
        ${c.fault && m ? `<div class="ask fault">🔍 ${m.name} fant ${faultText(c.fault.job)}.<br><b>+${kr(c.fault.pay * payMult())}</b> hvis kunden sier ja (ca. ${Math.round(acceptChance(c) * 100)} % sjanse)
          <div class="askb"><button class="btn yes" data-fault="${i}" data-call="1">📞 Ring kunden</button><button class="btn" data-fault="${i}" data-call="0">🤫 Ti stille</button></div>
          <div class="bar"><i id="fb-${i}"></i></div></div>` : ''}
        <div class="bar"><i id="wb-${i}"></i></div>
        ${c.ask && m ? `<div class="ask">💬 ${c.ask.line}<br><b>+${kr(c.ask.pay * payMult())}</b> · ca. +${Math.round(c.ask.work / (mechRate(m,c.job)*workMode(c).speed))} sek arbeid
          <div class="askb"><button class="btn yes" data-ask="${i}" data-yes="1">✅ Ja</button><button class="btn" data-ask="${i}" data-yes="0">Nei takk</button></div>
          <div class="bar"><i id="ab-${i}"></i></div></div>` : ''}` : `<div class="idle">${m ? 'Ledig' : ''}</div>`}
      </div></div>`;
  }).join('');

  renderShop();

  $('#hard').style.display = S.hard ? 'inline-block' : 'none';
  $('#hard').textContent = `🔥 Storverksted · vekst ${Math.round(growthStage() * 100)} %`;
  $('#tabs').style.display = S.locs.length > 1 ? 'flex' : 'none';
  $('#tabs').innerHTML = S.locs.length > 1 ? S.locs.map((Lc, i) =>
    `<button class="tab ${i === S.cur ? 'on' : ''}" id="tab-${i}" data-loc="${i}"><kbd>${i + 1}</kbd> 📍 ${Lc.name} <span class="cnt">0</span></button>`).join('') : '';
  $('#wsname').textContent = S.locs.length > 1 ? L.name : 'Verkstedet';
  $('#hint').textContent = L.advisor ? 'Servicerådgiveren kjører inn biler for deg' : 'Klikk en bil i køen for å kjøre den inn';
  $('#rush').style.display = S.rush ? 'inline-block' : 'none';
  lastShopKey = shopKey();
  clearDirty();
}

function renderShop(): void {
  const items = shopItems();
  const canBuy = (it: ShopItem) => it.ok && S.money >= it.cost;
  $('#shoptabs').innerHTML = CATS.map((cat, ci) => {
    const n = items.filter(it => it.cat === ci && canBuy(it)).length;
    return `<button class="btn stab ${ci === shopTab ? 'on' : ''}" data-stab="${ci}">${cat}${n ? `<span class="sn">${n}</span>` : ''}</button>`;
  }).join('');
  const list = items.filter(it => it.cat === shopTab).sort((a, b) => (a.own ? 1 : 0) - (b.own ? 1 : 0));
  $('#shop').innerHTML = `<div class="cat">${CATS[shopTab]}</div><p class="note">Fartsbonuser har avtakende samlet effekt. Utstyr med driftskostnad belastes per åpen lokasjon hver dag.</p>` + list.map(it => `
    <div class="item ${it.own ? 'owned' : ''}">
      <div class="n">${it.n}${it.local && S.locs.length > 1 ? `<span class="loc">· ${cur().name}</span>` : ''}</div>
      <button class="btn" data-buy="${it.key}" ${canBuy(it) ? '' : 'disabled'} title="${!it.ok ? (it.own ? 'Kjøpt' : (it.why || 'Maks nivå')) : ''}">${it.ok ? kr(it.cost) : (it.own ? '✓' : it.why ? '🔒' : '—')}</button>
      <div class="d">${!it.ok && !it.own && it.why ? `🔒 ${it.why} · ` : ''}${it.d}</div>
    </div>`).join('');
}

export function update(): void {
  const money = $('#money');
  money.textContent = kr(S.money);
  money.style.color = S.money < 0 ? 'var(--bad)' : '';
  $('#debtStat').style.display = S.debt > 0 ? '' : 'none';
  $('#debt').textContent = kr(S.debt);
  const forecast = dayForecast();
  const pnl = forecast.net;
  const forecastText = `Dagsoppgjør nå: ${kr(forecast.closingCosts + forecast.tax)} i gjenstående kostnader og skatt · ${kr(fixedIncome())} i faste inntekter · ${kr(forecast.debtPayment)} i avdrag. Kasse etter oppgjør: ca. ${kr(forecast.cash)}. Til overskudd: ${forecast.repairsNeeded === null ? 'for lav margin' : 'ca. ' + forecast.repairsNeeded + ' ekstra reparasjoner'}.`;
  if ($('#forecast').textContent !== forecastText) $('#forecast').textContent = forecastText;
  $('#pnl').textContent = (pnl >= 0 ? '+' : '') + kr(pnl);
  $('#pnl').style.color = pnl >= 0 ? 'var(--good)' : 'var(--bad)';
  $('#day').textContent = String(S.day);
  $('#clock').style.width = Math.min(100, S.time / DAY_LEN * 100) + '%';
  $('#rep').textContent = stars(S.rep);
  $('#rep').title = S.rep.toFixed(2) + ' av 5';
  $('#served').textContent = String(S.served);

  const fx: string[] = [], f = S.fx;
  if (f.blackout > 0) fx.push(`⚡ Strømbrudd ${Math.ceil(f.blackout)}s`);
  if (f.grumpy > 0) fx.push(`☕ Sure kunder ${Math.ceil(f.grumpy)}s`);
  if (f.boost > 0) fx.push(`🚀 Turbo ${Math.ceil(f.boost)}s`);
  if (f.snow > 0) fx.push(`❄️ Snøfall ${Math.ceil(f.snow)}s`);
  if (S.up.ad) fx.push('📻 Reklame');
  const g = 1 / growthF();
  if (g >= 1.05) fx.push(`📈 Kunder ×${g.toFixed(1).replace('.', ',')}`);
  const fxHtml = fx.map(t => `<span class="chip">${t}</span>`).join('');
  if ($('#fx').innerHTML !== fxHtml) $('#fx').innerHTML = fxHtml;
  $('#bays').classList.toggle('dark', f.blackout > 0);

  if (S.locs.length > 1) S.locs.forEach((L, i) => {
    const el = document.getElementById('tab-' + i); if (!el) return;
    el.querySelector('.cnt')!.textContent = `${L.queue.length} i kø`;
    el.classList.toggle('alert', i !== S.cur && (L.queue.some(c => c.patience / c.maxP < 0.35) || L.bays.some(b => b.car && (b.car.ask || b.car.fault))));
  });

  const L = cur();
  for (const c of L.queue) {
    const el = document.getElementById('pb-' + c.id); if (!el) continue;
    const p = c.patience / c.maxP;
    el.style.width = (p * 100) + '%';
    el.style.background = p > 0.5 ? 'var(--good)' : p > 0.25 ? 'var(--warn)' : 'var(--bad)';
  }
  L.bays.forEach((b, i) => {
    const maintenance = document.getElementById('maintenance-' + i);
    if (maintenance) maintenance.textContent = b.maintenance! > 0 ? `Vedlikehold: ${Math.ceil(b.maintenance!)} sek` : '';
    const el = document.getElementById('wb-' + i);
    if (el && b.car) el.style.width = Math.min(100, b.car.progress / b.car.work * 100) + '%';
    const fb = document.getElementById('fb-' + i);
    if (fb && b.car && b.car.fault) fb.style.width = (b.car.fault.t / 12 * 100) + '%';
    const eb = document.getElementById('eb-' + i);
    if (eb && b.mech) {
      const e = 100 - fatigue(b.mech);
      eb.style.width = e + '%';
      eb.style.background = e > 50 ? 'var(--good)' : e > 25 ? 'var(--warn)' : 'var(--bad)';
      eb.parentElement!.title = `Energi ${Math.round(e)} % – farten er ×${(mechRate(b.mech) / mechRate({ ...b.mech, fatigue: 0 })).toFixed(2).replace('.', ',')} av uthvilt`;
    }
    const mo = document.getElementById('mo-' + i);
    if (mo && b.mech && mo.textContent !== moodIcon(b.mech)) mo.textContent = moodIcon(b.mech);
    const ab = document.getElementById('ab-' + i);
    if (ab && b.car && b.car.ask) ab.style.width = (b.car.ask.t / 10 * 100) + '%';
  });
  S.missions.forEach((m, i) => {
    const el = document.getElementById('mp-' + i), tx = document.getElementById('mc-' + i);
    if (!el || !tx) return;
    const p = m.done ? m.target : mProg(m);
    el.style.width = Math.min(100, p / m.target * 100) + '%';
    const fmt = (v: number) => ['rev', 'cash'].includes(m.type) ? kr(v) : String(Math.floor(v));
    tx.textContent = `${fmt(Math.min(p, m.target))} / ${fmt(m.target)}`;
  });
}
