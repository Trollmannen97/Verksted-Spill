// Mus, berøring og tastatur.

import { answerAsk, answerFault, assign, bonus, maintain, rest, setPrice, setWorkMode, train } from './game';
import { confirmReset, openAccounts, openBank } from './screens';
import { buy, setShopTab } from './shop';
import { S, markDirty, setSpeedValue, speed } from './state';
import { bankOpen, hideModal, modalOpen } from './ui';
import { $ } from './util';
import type { WorkMode } from './types';

export function setSpeed(v: number): void {
  setSpeedValue(v);
  document.querySelectorAll<HTMLElement>('[data-speed]').forEach(x => x.classList.toggle('on', +x.dataset.speed! === v));
}

function switchLoc(i: number): void {
  if (i >= 0 && i < S.locs.length && i !== S.cur) { S.cur = i; markDirty(); }
}

/** Utfør handlingen til elementet (eller nærmeste forelder med en data-handling). */
function act(target: Element): void {
  const get = (sel: string) => target.closest<HTMLElement>(sel);
  const enabled = (el: HTMLElement) => !(el as HTMLButtonElement).disabled;
  const maintenance = get('[data-maintain]'); if (maintenance && enabled(maintenance)) return maintain(+maintenance.dataset.maintain!);
  const mode = get('[data-mode]'); if (mode && enabled(mode)) return setWorkMode(+mode.dataset.modeBay!, mode.dataset.mode as WorkMode);
  const q = get('[data-qid]'); if (q && speed) return assign(+q.dataset.qid!);
  const b = get('[data-buy]'); if (b && enabled(b)) return buy(b.dataset.buy!);
  const t = get('[data-train]'); if (t && enabled(t)) return train(+t.dataset.train!);
  const l = get('[data-loc]'); if (l) return switchLoc(+l.dataset.loc!);
  const st = get('[data-stab]'); if (st) return setShopTab(+st.dataset.stab!);
  const a = get('[data-ask]'); if (a) return answerAsk(+a.dataset.ask!, a.dataset.yes === '1');
  const f = get('[data-fault]'); if (f) return answerFault(+f.dataset.fault!, f.dataset.call === '1');
  const r = get('[data-rest]'); if (r) return rest(+r.dataset.rest!);
  const bo = get('[data-bonus]'); if (bo && enabled(bo)) return bonus(+bo.dataset.bonus!);
  const p = get('[data-price]'); if (p && enabled(p)) return setPrice(+p.dataset.price!);
  const s = get('[data-speed]'); if (s) setSpeed(+s.dataset.speed!);
}

// Hvilken handling et element utløser. Sammenlignes ved trykk og slipp i stedet for selve
// elementet, fordi render() bytter ut DOM-en mens man holder inne.
const ACT_SEL = '[data-maintain],[data-mode],[data-qid],[data-buy],[data-train],[data-loc],[data-stab],[data-ask],[data-fault],[data-rest],[data-bonus],[data-price],[data-speed]';
const actKey = (el: Element | null): string => {
  const a = el?.closest<HTMLElement>(ACT_SEL);
  return a ? JSON.stringify(a.dataset) : '';
};

export function initInput(): void {
  let press: { x: number; y: number; key: string } | null = null;
  document.addEventListener('pointerdown', e => {
    press = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, key: actKey(e.target as Element) } : null;
  });
  // Slipp = handling, men bare hvis fingeren/musa ikke flyttet seg (scroll på mobil kjøper ikke ting)
  document.addEventListener('pointerup', e => {
    const p = press; press = null;
    if (!p || !p.key || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && actKey(el) === p.key) act(el);
  });
  document.addEventListener('pointercancel', () => { press = null; }); // nettleseren tok over (scroll)
  // Tastatur: Enter på en fokusert knapp gir et click med detail 0
  document.addEventListener('click', e => { if (e.detail === 0) act(e.target as Element); });

  $('#acct').onclick = openAccounts;
  $('#bank').onclick = openBank;
  $('#reset').onclick = confirmReset;

  document.addEventListener('keydown', e => {
    if (/^[1-9]$/.test(e.key) && !modalOpen) switchLoc(+e.key - 1);
    if (e.key === 'b' || e.key === 'B') { if (bankOpen) hideModal(); else openBank(); }
    if (e.key === 'r' || e.key === 'R') {
      const h3 = $('#mbox').querySelector('h3');
      if (modalOpen && h3?.textContent?.includes('Regnskap')) hideModal(); else openAccounts();
    }
    if (e.key === ' ') { e.preventDefault(); if (!modalOpen) setSpeed(speed ? 0 : 1); }
  });
}
