// Felles visningshjelpere: logg, flytende tall og modalvinduet.

import { icon } from './icons';
import { S, markDirty } from './state';
import { $ } from './util';

export let modalOpen = false;
export let bankOpen = false;
export let decisionPending = false;
export const setBankOpen = (v: boolean): void => { bankOpen = v; };

export function showModal(html: string, wide = false, dismissible = false): void {
  const box = $('#mbox'), dialog = $<HTMLDialogElement>('#modal');
  box.innerHTML = (dismissible ? '<button class="close" aria-label="Lukk">' + icon('close') + '</button>' : '') + html;
  box.classList.toggle('wide', wide);
  const title = box.querySelectorAll('h3')[0];
  if (title) title.id = 'dialogTitle';
  if (dismissible) $('button.close').onclick = hideModal;
  dialog.oncancel = e => { e.preventDefault(); if (dismissible) hideModal(); };
  dialog.onclick = e => { if (dismissible && e.target === dialog) hideModal(); };
  if (!dialog.open) dialog.showModal?.();
  dialog.scrollTop = 0;
  modalOpen = true;
  decisionPending = !dismissible;
}
export function hideModal(): void {
  $<HTMLDialogElement>('#modal').close?.();
  modalOpen = false;
  decisionPending = false;
  bankOpen = false;
  markDirty();
}

/** Et tall som flyter opp fra et element (f.eks. «+250 kr»). */
export function floatAt(el: Element | null, text: string, neg = false): void {
  if (!el || modalOpen) return;
  const r = el.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'float' + (neg ? ' neg' : '');
  f.textContent = text;
  f.style.left = (r.left + r.width / 2 - 30) + 'px';
  f.style.top = (r.top + 20) + 'px';
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1200);
}

/** Viktige meldinger: havner i loggen under verkstedet (farget), uten popup. */
export function toast(msg: string, kind: '' | 'good' | 'bad' = ''): void {
  log(msg, kind);
}

export function log(msg: string, kind: '' | 'good' | 'bad' = ''): void {
  const box = $('#log'), d = document.createElement('div');
  if (kind) d.className = kind;
  d.textContent = `Dag ${S.day} · ${msg}`;
  box.prepend(d);
  $('#latest').textContent = msg;
  $('#latest').className = kind;
  while (box.children.length > 6) box.lastChild!.remove();
}
