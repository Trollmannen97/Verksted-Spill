import { DAY_LEN, JOBS, LEVELS, PRICE_MAX, PRICE_MIN, STAFF, STAFF_KEYS, WORKSHOP_LEVELS } from './data';
import { acceptChance, dayForecast, demandF, payMult, price } from './economy';
import { customer, MODES, wear, workMode } from './workshop';
import { canWork, fatigue, faultText, mechRate, morale } from './game';
import { makeLong, mProg, newDaily } from './missions';
import { S, clearDirty, cur, markDirty, qMax, speed } from './state';
import { $, kr } from './util';
import { growthStage } from './growth';
import { drawScene, vehicle, worker } from './art';
import { icon } from './icons';
import type { Bay, Car } from './types';

// Behold knapper, fokus og grafikk når en annen del av skjermen endres.
const markup = new WeakMap<HTMLElement, string>();
function patch(el: HTMLElement, html: string) {
  if (markup.get(el) === html) return false;
  markup.set(el, html);
  const active = document.activeElement;
  const key = active instanceof HTMLButtonElement && el.contains(active) ? JSON.stringify(active.dataset) : '';
  el.innerHTML = html;
  if (key) Array.from(el.querySelectorAll('button')).find(b => JSON.stringify(b.dataset) === key)?.focus({preventScroll:true});
  return true;
}
function text(id: string, value: string) {
  const el = document.getElementById(id);
  if (el && el.textContent !== value) el.textContent = value;
}
function bar(id: string, fraction: number, warn = false) {
  const el = document.getElementById(id);
  if (!el) return;
  const width = Math.round(Math.min(1, Math.max(0, fraction)) * 1000) / 10 + '%';
  if (el.style.width !== width) el.style.width = width;
  if (warn) {
    const level = fraction > .5 ? '' : fraction > .25 ? 'low' : 'critical';
    if (el.className !== level) el.className = level;
  }
}
const tag = (c: Car) => c.warranty ? 'Garanti' : c.vip ? 'VIP' : c.fleet ? 'Firmabil' : c.customer === 'taxi' ? 'Drosje' : c.customer === 'business' ? 'Bedrift' : c.owner;
const quote = (c: Car) => kr((c.pay + c.extraPay) * payMult());

function renderQueue() {
  const L = cur(), ready = L.bays.some(canWork);
  const picked = L.queue.some(c => c.id === L.nextCar);
  text('hint', !L.queue.length ? '' : picked ? 'Trykk på valgt bil for å angre.' : ready ? 'Velg en bil for å kjøre den inn.' : L.advisor ? 'Rådgiveren velger neste bil for deg.' : 'Velg bilen som skal inn neste gang.');
  text('qcount', L.queue.length + ' / ' + qMax());
  const queue = $('#queue');
  if (!L.queue.length) {
    patch(queue, '<div class="empty">' + icon('car') + 'Ingen biler i kø<span id="arrival"></span></div>');
  } else {
    markup.delete(queue);
    queue.querySelector('.empty')?.remove();
    const rows = new Map(Array.from(queue.querySelectorAll('button')).map(el => [el.dataset.qid, el]));
    for (const [index,c] of L.queue.entries()) {
      const selected = c.id === L.nextCar;
      const row = rows.get(String(c.id)) ?? document.createElement('button');
      rows.delete(String(c.id));
      row.dataset.qid = String(c.id);
      row.className = 'car' + (selected ? ' selected' : '');
      row.setAttribute('aria-pressed', String(selected));
      row.title = customer(c).label + ' · ' + c.owner;
      if (patch(row, `<canvas width="112" height="44" aria-hidden="true"></canvas>
        <span class="carInfo"><b>${JOBS[c.job].name}</b><small>${c.model} · ${tag(c)}</small></span>
        <span class="quote">${quote(c)}<small>${icon('time')}<span id="pat-${c.id}"></span></small></span>
        <span class="bar"><i id="pb-${c.id}"></i></span>
        ${selected ? '<span class="picked">' + icon('check') + ' Neste bil</span>' : ''}`)) {
        row.querySelector('canvas')!.getContext('2d')!.drawImage(vehicle(c),0,0);
      }
      if (queue.children[index] !== row) queue.insertBefore(row, queue.children[index] ?? null);
    }
    for (const row of rows.values()) row.remove();
  }
  const p = price();
  patch($('#price'), `<div>Timepris<small>${p === 1 ? 'Normalpris' : Math.round(100/demandF()) + ' % kundetilgang'}</small></div>
    <button data-price="-1" ${p <= PRICE_MIN ? 'disabled' : ''} aria-label="Senk timepris">−</button>
    <b>${Math.round(p * 100)} %</b>
    <button data-price="1" ${p >= PRICE_MAX ? 'disabled' : ''} aria-label="Øk timepris">+</button>`);
}

function decision(c: Car, i: number, name: string, rate: number, compact: boolean) {
  if (c.fault) return `<div class="ask"><b>${compact ? 'Skjult feil · ' + JOBS[c.fault.job].name : name + ' fant ' + faultText(c.fault.job) + '.'}</b>
    <span>+${kr(c.fault.pay * payMult())} · ${Math.round(acceptChance(c) * 100)} % sjanse for ja</span>
    <div><button class="btn" data-fault="${i}" data-call="1">Ring kunden</button>
    <button class="btn alt" data-fault="${i}" data-call="0">Ti stille</button></div>
    <div class="bar"><i id="fb-${i}"></i></div></div>`;
  if (c.ask) return `<div class="ask"><b>${compact ? 'Legge til ' + JOBS[c.ask.job].name.toLowerCase() + '?' : c.ask.line}</b>
    <span>+${kr(c.ask.pay * payMult())} · ca. ${Math.ceil(c.ask.work / rate)} sek ekstra</span>
    <div><button class="btn" data-ask="${i}" data-yes="1">Ja takk</button>
    <button class="btn alt" data-ask="${i}" data-yes="0">Nei takk</button></div>
    <div class="bar"><i id="ab-${i}"></i></div></div>`;
  return '';
}

function status(b: Bay) {
  if (b.maintenance! > 0) return 'Vedlikehold';
  if (wear(b) >= 100) return 'Ute av drift';
  if (!b.mech) return 'Ubemannet';
  if (b.rest! > 0) return 'Pause';
  if (b.sick! > 0) return 'Syk';
  if (S.fx.blackout > 0) return 'Driftsstans';
  if (b.car?.stuck! > 0) return 'Venter på deler';
  if (b.car?.fault || b.car?.ask) return 'Venter på svar';
  if (!speed) return S.time ? 'Pauset' : 'Klar til start';
  return b.car ? 'I arbeid' : 'Ledig';
}

function renderBay(el: HTMLElement, b: Bay, i: number) {
  const c = b.car, m = b.mech, waiting = !!(c?.ask || c?.fault);
  const info = c ? [c.model, tag(c), ...c.extra.map(j => JOBS[j].name)].join(' · ') : '';
  const next = cur().queue.find(x => x.id === cur().nextCar);
  const first = i === 0;
  const compact = cur().bays.length >= 3;
  const state = status(b);
  const warn = waiting || wear(b) >= 80 || !m;
  const label = compact && wear(b) >= 80 && wear(b) < 100 && !b.maintenance && !waiting && !b.sick && !b.rest && !!m
    ? 'Høy slitasje' : state;
  const showLabel = !compact || warn || !!(b.maintenance || b.rest || b.sick || c?.stuck || S.fx.blackout);
  const mode = (c && c.mode !== (b.mode ?? 'normal') ? 'Neste · ' : '') + MODES[b.mode ?? 'normal'].label;
  const start = !speed && first;
  const idle = canWork(b);
  patch(el, `
    <div class="heading">${icon('garage')}<h2>${compact ? 'Bukk' : 'Løftebukk'} ${i+1}</h2>
      ${showLabel ? `<span class="status ${warn ? 'warn' : ''}">${label}</span>` : ''}
      <button class="manage${m ? '' : ' vacant'}" data-manage="${i}" title="${mode}" aria-label="Administrer løftebukk ${i+1} og mekaniker ${m?.name ?? ''}">${compact ? (m?.name ?? '') + icon('settings') : icon('settings') + ' ' + mode}</button>
    </div>
    <div class="scene">
      <canvas width="288" height="104" aria-label="Verksted med ${c?.model ?? 'ledig løftebukk'}"></canvas>
      ${c && m ? decision(c,i,m.name,mechRate(m,c.job)*workMode(c).speed,compact) : ''}
      ${c && m && speed && !waiting && !b.maintenance && !c.stuck && wear(b)<100 && !S.fx.blackout ? '<div class="sparks"></div>' : ''}
    </div>
    <div class="job">
      <div class="jobtext" title="${info}"><strong>${c ? JOBS[c.job].name : idle ? (compact ? 'Ledig bukk' : 'Klar for neste bil') : state}</strong>
        ${c ? '<b>' + quote(c) + '</b>' : ''}
        ${compact ? '' : `<small>${info || (idle ? 'Velg en bil i kundekøen' : m?.name ?? 'Du trenger en mekaniker')}</small>`}</div>
      ${start ? `<button class="btn start" data-play>${icon('play')}${S.time ? 'Fortsett' : 'Start dagen'}</button>`
      : !m ? '<button class="btn" data-hire>Ansett</button>'
      : wear(b)>=100 && !b.maintenance ? `<button class="btn" data-manage="${i}">Vedlikehold</button>`
      : idle && cur().queue.length ? `<button class="btn" data-target="${i}" data-qid="${(next ?? cur().queue[0]).id}">Kjør inn ${icon('next')}</button>`
      : '<span class="eta" id="eta-' + i + '"></span>'}
      ${c && !start ? '<div class="bar"><i id="wb-' + i + '"></i></div>' : ''}
    </div>
    ${compact ? '' : `<button class="mech" data-manage="${i}">
      ${m ? `<span class="portrait"><canvas width="18" height="18"></canvas></span>
        <span class="name">${m.name}<small>${LEVELS[m.lvl].title}</small></span>
        <span title="Energi">${icon('energy')}<span id="energy-${i}"></span></span>
        <span title="Humør">${icon('mood')}<span id="mood-${i}"></span></span>` : '<span class="name">Ingen mekaniker</span>'}
      <span class="${wear(b)>=80 ? 'neg' : ''}">${icon('wrench')}<span>Slitasje <b id="wear-${i}"></b></span></span>
      ${icon('next')}
    </button>`}`);
  const scene = el.querySelector('canvas')!;
  const key = [c?.id, !!m, i, S.cur].join('/');
  if (scene.dataset.key !== key) {
    drawScene(scene, c, i+1, !!m && !b.sick && !b.rest);
    el.querySelector<HTMLCanvasElement>('.portrait canvas')?.getContext('2d')?.drawImage(worker(),0,0);
    scene.dataset.key = key;
  }
}

// På smale skjermer deler bukkene samme plass så køen alltid er i nærheten.
let activeBay = 0;
export function selectBay(i: number) {
  activeBay = i;
  markDirty();
}
function baySwitches() {
  const { bays } = cur();
  if (activeBay >= bays.length) activeBay = 0;
  patch($('#switches'), bays.length < 2 ? '' : bays.map((b,i) => {
    const alert = b.car?.ask || b.car?.fault || wear(b)>=80;
    const label = alert ? ' !' : canWork(b) ? ' · Ledig' : '';
    return `<button class="btn alt ${activeBay === i ? 'on' : ''} ${alert ? 'alert' : ''}" data-select="${i}" aria-pressed="${activeBay===i}" aria-label="Løftebukk ${i+1}, ${status(b)}">${i+1}${label}</button>`;
  }).join(''));
}

export function render() {
  const L = cur();
  if (!S.missions.some(m => !m.long)) S.missions.unshift(newDaily());
  if (!S.missions.some(m => m.long)) S.missions.push(makeLong());
  patch($('#missions'), S.missions.map((m,i) => `
    <article class="panel mission ${m.long ? 'long' : ''} ${m.failed ? 'fail' : ''}">
      <div class="badge">${icon(m.long ? 'trophy' : 'target')}</div>
      <div class="mt">${m.long ? 'Langsiktig mål' : 'Dagens oppdrag'}<b>${m.failed ? 'Ikke nådd' : (m.done ? 'Utbetalt ' : '+') + kr(m.reward)}</b></div>
      <strong>${m.text}</strong><div class="progress"><div class="bar"><i id="mp-${i}"></i></div><span id="mc-${i}"></span></div>
    </article>`).join(''));
  renderQueue();
  baySwitches();
  const bays = $('#bays');
  const level = L.bays.length;
  bays.classList.toggle('overview',level >= 3);
  patch($('#workshopLevel'), `${icon('garage')} Nivå ${level} · ${WORKSHOP_LEVELS[level-1].name} ${icon('next')}`);
  while (bays.children.length > L.bays.length) bays.lastElementChild!.remove();
  L.bays.forEach((b,i) => {
    const el = bays.children.item(i) as HTMLElement | null ?? bays.appendChild(document.createElement('article'));
    el.className = 'panel bay' + (i === activeBay ? ' active' : '');
    el.dataset.bay = String(i);
    renderBay(el,b,i);
  });
  text('hard', S.hard ? 'Vekst ' + Math.round(growthStage()*100) + ' %' : '');
  text('rush', S.rush ? 'Dekksesong' : '');
  const team = STAFF_KEYS.filter(k => S.staff[k]).map(k => STAFF[k].n);
  if (L.advisor) team.unshift('Servicerådgiver');
  const staff = $('#office');
  staff.title = team.join(' · ');
  staff.textContent = team.length > 2 ? `${team.length} støtteansatte` : staff.title;
  patch($('#tabs'), S.locs.length > 1 ? S.locs.map((loc,i) =>
    `<button class="btn alt ${i === S.cur ? 'on' : ''}" id="tab-${i}" data-loc="${i}">${loc.name} · ${loc.queue.length} i kø</button>`).join('') : '');
  text('money',kr(S.money));
  $('#money').classList.toggle('neg', S.money < 0);
  text('debt', S.debt ? 'Gjeld ' + kr(S.debt) : '');
  const forecast = dayForecast();
  text('pnl', (forecast.net >= 0 ? '+' : '') + kr(forecast.net));
  $('#pnl').className = forecast.net >= 0 ? 'pos' : 'neg';
  text('day',String(S.day));
  text('rep', S.rep.toFixed(1).replace('.',',') + ' / 5');
  text('served',String(S.served));
  S.missions.forEach((m,i) => {
    const p = m.done ? m.target : Math.min(mProg(m), m.target);
    bar('mp-'+i,p/m.target);
    const fmt = (v: number) => ['rev','cash'].includes(m.type) ? kr(v) : String(Math.floor(v));
    text('mc-'+i,fmt(p) + ' / ' + fmt(m.target));
  });
  clearDirty();
}

export function update() {
  const seconds = Math.max(0,Math.ceil(DAY_LEN-S.time));
  text('time', Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0'));
  bar('clock',S.time / DAY_LEN);
  const f = S.fx;
  text('fx', [f.blackout && 'Driftsstans '+Math.ceil(f.blackout)+' s', f.grumpy && 'Utålmodige kunder '+Math.ceil(f.grumpy)+' s',
    f.boost && 'Turbo '+Math.ceil(f.boost)+' s', f.snow && 'Snøfall '+Math.ceil(f.snow)+' s', S.up.ad && 'Radioreklame'].filter(Boolean).join(' · '));
  if (S.locs.length>1) S.locs.forEach((L,i) => {
    document.getElementById('tab-'+i)?.classList.toggle('alert',i!==S.cur && (L.queue.some(c=>c.patience/c.maxP<.35) || L.bays.some(b=>b.car?.ask || b.car?.fault || wear(b)>=100)));
  });
  const L = cur();
  if (!L.queue.length) text('arrival','Neste bil om ca. ' + Math.ceil(L.spawn) + ' sek');
  for (const c of L.queue) {
    bar('pb-'+c.id,c.patience/c.maxP,true);
    text('pat-'+c.id, Math.ceil(c.patience/(f.grumpy>0?2:1))+' s');
  }
  L.bays.forEach((b,i) => {
    const c = b.car, m = b.mech;
    text('wear-'+i,Math.floor(wear(b))+' %');
    if (m) {
      text('energy-'+i,Math.round(100-fatigue(m))+' %');
      text('mood-'+i,Math.round(morale(m))+' %');
    }
    const wait = b.maintenance || b.sick || b.rest || f.blackout || c?.stuck;
    const time = wait || (m && c && !c.fault ? (c.work-c.progress)/(mechRate(m,c.job)*workMode(c).speed) : 0);
    text('eta-'+i,time>0 ? Math.ceil(time)+' sek' : '');
    if (!c) return;
    bar('wb-'+i,c.progress/c.work);
    if (c.fault) bar('fb-'+i,c.fault.t/12);
    if (c.ask) bar('ab-'+i,c.ask.t/10);
  });
}
