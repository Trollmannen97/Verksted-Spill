import { answerAsk, answerFault, assign, bonus, chooseCar, maintain, rest, setPrice, setWorkMode, train } from './game';
import { confirmReset, openAccounts, openBank, showHelp } from './screens';
import { buy, shopTab } from './shop';
import { S, cur, markDirty, setSpeedValue, speed } from './state';
import { bankOpen, hideModal, modalOpen } from './ui';
import { $ } from './util';
import type { WorkMode } from './types';
import { icon } from './icons';
import { selectBay } from './render';
import { manageBay, openShop, renderShop, showLevels } from './panels';

let resume = 1;
export function setSpeed(v: number, reset = false): void {
  if (reset) resume = 1;
  if (v) resume = v;
  setSpeedValue(v);
  const toggle = $('#toggle');
  toggle.innerHTML = icon(v ? 'pause' : 'play');
  toggle.title = (v ? 'Pause' : 'Spill videre') + ' (mellomrom)';
  toggle.setAttribute('aria-label', toggle.title);
  document.querySelectorAll<HTMLElement>('[data-speed]').forEach(x => {
    x.classList.toggle('on', +x.dataset.speed! === resume);
    x.setAttribute('aria-pressed', String(+x.dataset.speed! === resume));
  });
  markDirty();
}
function switchLoc(i: number): void {
  if (i >= 0 && i < S.locs.length && i !== S.cur) { S.cur = i; selectBay(0); }
}

function act(button: HTMLButtonElement): void {
  const d = button.dataset;
  if (d.select) return selectBay(+d.select);
  if (d.target && d.qid) return assign(+d.qid, +d.target);
  if (d.qid) {
    const id = +d.qid;
    chooseCar(id);
    const index = cur().bays.findIndex(b => b.car?.id === id);
    if (index >= 0) selectBay(index);
    return;
  }
  if (d.speed) return setSpeed(+d.speed);
  if (d.play !== undefined) return setSpeed(resume);
  if (d.loc) return switchLoc(+d.loc);
  if (d.manage) return manageBay(+d.manage);
  if (d.hire !== undefined) return openShop(1);
  if (d.close !== undefined) return hideModal();
  if (d.stab) return renderShop(+d.stab);
  if (d.buy) {
    buy(d.buy);
    if (d.buy !== 'loc') renderShop(d.buy === 'lift' ? 1 : shopTab);
    return;
  }
  if (d.ask) return answerAsk(+d.ask, d.yes === '1');
  if (d.fault) return answerFault(+d.fault, d.call === '1');
  if (d.price) return setPrice(+d.price);
  if (d.mode) {
    setWorkMode(+d.modeBay!, d.mode as WorkMode);
    return manageBay(+d.modeBay!);
  }
  if (d.maintain) maintain(+d.maintain);
  else if (d.train) train(+d.train);
  else if (d.rest) rest(+d.rest);
  else if (d.bonus) bonus(+d.bonus);
  else return;
  hideModal();
}

export function initInput(): void {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon as Parameters<typeof icon>[0]));
  document.addEventListener('click', e => {
    const btn = (e.target as Element).closest('button');
    if (btn && !btn.disabled && btn.isConnected) act(btn);
  });
  $('#toggle').onclick = () => setSpeed(speed ? 0 : resume);
  $('#acct').onclick = $('#forecast').onclick = openAccounts;
  $('#bank').onclick = openBank;
  $('#workshopLevel').onclick = showLevels;
  $('#store').onclick = () => openShop();
  $('#help').onclick = showHelp;
  $('#restart').onclick = confirmReset;
  document.addEventListener('keydown', e => {
    if ($('main').inert) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const key = e.key.toLowerCase();
    if (modalOpen) {
      if ((key === 'b' && bankOpen) || (key === 'r' && $('#dialogTitle')?.textContent === 'Regnskap') || (key === 'u' && $('#shop'))) hideModal();
      return;
    }
    if (/^[1-9]$/.test(key)) switchLoc(+key-1);
    if (key === 'b') openBank();
    if (key === 'r') openAccounts();
    if (key === 'u') openShop();
    if (key === ' ') { e.preventDefault(); setSpeed(speed ? 0 : resume); }
  });
}
