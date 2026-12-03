// Tegner skjermen. render() bygger HTML-en på nytt (når noe er endret),
// update() oppdaterer tall og progresjonsbarer hver frame.

import { DAY_LEN, JOBS, LEVELS, STAFF, STAFF_KEYS } from './data';
import { fixedCosts, fixedIncome, growthF, payMult, realCostEst, wage, wageMult } from './economy';
import { mechRate, trainCost } from './game';
import { makeLong, mProg, newDaily } from './missions';
import { CATS, shopItems, shopTab, type ShopItem } from './shop';
import { S, clearDirty, cur, qMax } from './state';
import { $, kr, sum } from './util';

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
    + cur().bays.map(b => b.mech ? +(S.money >= trainCost(b.mech)) : 0).join('');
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

  $('#queue').innerHTML = L.queue.length ? L.queue.map(c => `
    <div class="car ${c.vip ? 'vip' : ''} ${c.fleet ? 'fleet' : ''}" data-qid="${c.id}" title="Klikk for å kjøre inn">
      <div class="ico" style="filter:hue-rotate(${c.hue}deg)">${c.emoji}</div>
      <div><div class="t">${c.vip ? '⭐ VIP · ' : ''}${c.fleet ? '🏢 ' : ''}${JOBS[c.job].icon} ${JOBS[c.job].name}</div>
      <div class="s">${c.owner} · ${c.model} · ~${kr(c.pay * payMult())}</div>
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
      ${m ? `<div class="mech">👷 ${m.name} <span class="lvl" title="Lønn ${wage(m)} kr/dag">${LEVELS[m.lvl].title}</span>
        ${b.sick! > 0 ? '<span class="sick">🤒 Syk</span>' : m.lvl < 3 ? `<button class="btn train" data-train="${i}" ${S.money < trainCost(m) ? 'disabled' : ''} title="Kurs til ${LEVELS[m.lvl + 1].title.toLowerCase()}: ${kr(trainCost(m))}. Ny lønn: ${Math.round(LEVELS[m.lvl + 1].wage * wageMult())} kr/dag">🎓 ${kr(trainCost(m))}</button>` : ''}</div>`
          : '<div class="idle">Ingen mekaniker – ansett i butikken</div>'}
      <div class="lift">${c ? `
        <div class="big ${m && !(c.stuck! > 0) ? 'working' : ''}" style="filter:hue-rotate(${c.hue}deg)">${c.emoji}</div>
        <div class="job">${c.vip ? '⭐ ' : ''}${c.fleet ? '🏢 ' : ''}${JOBS[c.job].icon} ${JOBS[c.job].name}${c.extra.map(k => ' + ' + JOBS[k].icon).join('')} · ${c.owner}</div>
        ${c.stuck! > 0 ? '<div class="stuck">⏳ Venter på deler</div>' : ''}
        <div class="bar"><i id="wb-${i}"></i></div>
        ${c.ask && m ? `<div class="ask">💬 ${c.ask.line}<br><b>+${kr(c.ask.pay * payMult())}</b> · ca. +${Math.round(c.ask.work / mechRate(m))} sek arbeid
          <div class="askb"><button class="btn yes" data-ask="${i}" data-yes="1">✅ Ja</button><button class="btn" data-ask="${i}" data-yes="0">Nei takk</button></div>
          <div class="bar"><i id="ab-${i}"></i></div></div>` : ''}` : `<div class="idle">${m ? 'Ledig' : ''}</div>`}
      </div></div>`;
  }).join('');

  renderShop();

  $('#hard').style.display = S.hard ? 'inline-block' : 'none';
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
  $('#shop').innerHTML = `<div class="cat">${CATS[shopTab]}</div>` + list.map(it => `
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
  const pnl = sum(S.led.inc) - sum(S.led.exp) - fixedCosts() + fixedIncome() - realCostEst();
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
    el.classList.toggle('alert', i !== S.cur && (L.queue.some(c => c.patience / c.maxP < 0.35) || L.bays.some(b => b.car && b.car.ask)));
  });

  const L = cur();
  for (const c of L.queue) {
    const el = document.getElementById('pb-' + c.id); if (!el) continue;
    const p = c.patience / c.maxP;
    el.style.width = (p * 100) + '%';
    el.style.background = p > 0.5 ? 'var(--good)' : p > 0.25 ? 'var(--warn)' : 'var(--bad)';
  }
  L.bays.forEach((b, i) => {
    const el = document.getElementById('wb-' + i);
    if (el && b.car) el.style.width = Math.min(100, b.car.progress / b.car.work * 100) + '%';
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
