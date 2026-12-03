// Felles visningshjelpere: toasts, logg, flytende tall og modalvinduet.

import { S } from './state';
import { $ } from './util';

export let modalOpen = false;
export let bankOpen = false;
export const setBankOpen = (v: boolean): void => { bankOpen = v; };

export function showModal(html: string, wide = false): void {
  $('#mbox').innerHTML = html;
  $('#mbox').classList.toggle('wide', wide);
  $('#modal').style.display = 'flex';
  modalOpen = true;
}
export function hideModal(): void {
  $('#modal').style.display = 'none';
  modalOpen = false;
  bankOpen = false;
}

/** Et tall som flyter opp fra et element (f.eks. «+250 kr»). */
export function floatAt(el: Element | null, text: string, neg = false): void {
  if (!el) return;
  const r = el.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'float' + (neg ? ' neg' : '');
  f.textContent = text;
  f.style.left = (r.left + r.width / 2 - 30) + 'px';
  f.style.top = (r.top + 20) + 'px';
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1200);
}

export function toast(msg: string, kind: '' | 'good' | 'bad' = ''): void {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 4000);
  log(msg);
}

export function log(msg: string): void {
  const box = $('#log'), d = document.createElement('div');
  d.textContent = `Dag ${S.day} · ${msg}`;
  box.prepend(d);
  while (box.children.length > 6) box.lastChild!.remove();
}
