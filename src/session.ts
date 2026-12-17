// Én synlig spillfane kan lagre om gangen. Låsen holdes mens fanen er
// synlig, slik at siste lagring ved fanebytte kan skje synkront.
import { LEGACY_SAVE_KEY, PREVIOUS_SAVE_KEY, SAVE_KEY } from './data';
import { allowWrites, checkCurrent, hasChanges, onSaveStatus, rememberSnapshot, save, saveStatus } from './state';
import { exportGame, openSaves, updateSaveStatus } from './savePanel';
import { decisionPending } from './ui';
import { $ } from './util';

export let active = false;

export function initSession(wake: () => void) {
  const guard = $<HTMLDialogElement>('#tabGuard');
  const waitMessage = $('#waitingTab');
  const staleMessage = $('#staleTab');
  let session: AbortController | undefined;
  // Hindre også klikk mens vi venter på svar fra nettleseren om låsen.
  const controls = document.querySelectorAll<HTMLElement>('header, main, #modal');
  function setActive(value: boolean) {
    active = value;
    allowWrites(value);
    controls.forEach(el => { el.inert = !value; });
  }
  rememberSnapshot();
  setActive(false);
  $('#saves').onclick = $('#saveOptions').onclick = openSaves;
  $('#exportTab').onclick = exportGame;
  $('#reloadTab').onclick = () => location.reload();
  guard.oncancel = e => e.preventDefault();

  function showGuard(stale: boolean) {
    waitMessage.hidden = stale;
    staleMessage.hidden = !stale;
    if (!guard.open) guard.showModal();
  }
  function updateStatus() {
    updateSaveStatus();
    if (saveStatus === 'conflict') {
      setActive(false);
      session?.abort();
      showGuard(true);
    }
  }
  onSaveStatus(updateStatus);
  updateStatus();

  function autosave() {
    // Valg med svarfunksjoner kan ikke gjenopprettes. Dagsoppgjør og
    // konkurs har allerede lagret eller avsluttet spillet.
    if (active && !decisionPending && hasChanges()) save();
  }
  function leave() {
    autosave();
    setActive(false);
    session?.abort();
    session = undefined;
  }
  function enter() {
    if (session || document.hidden || saveStatus === 'conflict') return;
    session = new AbortController();
    const { signal } = session;
    function activate() {
      if (signal.aborted) return;
      checkCurrent();
      if (saveStatus === 'conflict') return;
      setActive(true);
      guard.close();
      wake();
    }
    if (!navigator.locks) {
      // Uten Web Locks sjekkes fremdeles siste leste verdi ved hver skriving.
      activate();
      return;
    }
    // Unngå et blink med ventemeldingen når låsen er ledig.
    const waiting = setTimeout(() => {
      if (!active && !signal.aborted) showGuard(false);
    }, 150);
    signal.addEventListener('abort', () => clearTimeout(waiting), {once:true});
    // Del lås med faner som fremdeles kjører forrige versjon.
    navigator.locks.request(PREVIOUS_SAVE_KEY, {signal}, async () => {
      if (signal.aborted) return;
      clearTimeout(waiting);
      activate();
      if (signal.aborted) return;
      await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), {once:true}));
    }).catch(() => { if (!signal.aborted) activate(); });
  }

  window.addEventListener('storage', e => {
    if (active && (!e.key || e.key === SAVE_KEY || e.key === PREVIOUS_SAVE_KEY || e.key === LEGACY_SAVE_KEY)) checkCurrent();
  });
  document.addEventListener('visibilitychange', () => document.hidden ? leave() : enter());
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', enter);
  setInterval(autosave, 10000);
  enter();
}
