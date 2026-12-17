import { setSpeed } from './input';
import { encode, importSave, MAX_FILE_SIZE, REFUND } from './saveFormat';
import { S, replaceSave, save, savedAt, saveStatus, setState } from './state';
import { hideModal, log, showModal } from './ui';
import { $, kr } from './util';

const warnings = {
  ok: '',
  conflict: 'En annen fane har endret lagringen. Denne kopien kan ikke overskrive den.',
  invalid: 'Kunne ikke lese det lagrede spillet. Automatisk lagring er slått av for å beskytte det.',
  unavailable: 'Kunne ikke lagre i nettleseren. Eksporter en kopi før du lukker spillet.',
};

function lastSaved() {
  if (saveStatus !== 'ok') return warnings[saveStatus];
  return savedAt ? 'Sist lagret ' + new Date(savedAt).toLocaleString('nb-NO') : 'Ingen nye lagringer ennå.';
}

export function updateSaveStatus() {
  $('#saveNotice').hidden = saveStatus === 'ok' || saveStatus === 'conflict';
  $('#saveWarning').textContent = warnings[saveStatus];
  $('#saves').title = lastSaved();
  const summary = document.getElementById('saveSummary');
  if (summary) summary.textContent = lastSaved();
}

export function exportGame() {
  const url = URL.createObjectURL(new Blob([encode(S)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `garasjekongen-dag-${S.day}-${Date.now()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function openSaves() {
  showModal(`<h3>Lagring</h3>
    <p>Dag ${S.day} · ${kr(S.money)} i kassa</p>
    <p class="note">Spillet lagres i denne nettleseren hvert tiende sekund mens du spiller, ved dagsoppgjør og når du bytter fane. Eksporter en fil for å ta med spillet til en annen enhet.</p>
    <p id="saveSummary" role="status"></p>
    <button id="saveNow" class="btn" ${saveStatus === 'invalid' ? 'disabled' : ''}>Lagre nå</button>
    <button id="export" class="btn alt">Eksporter spill</button>
    <button id="import" class="btn alt">Importer spill</button>
    <input type="file" id="saveFile" hidden accept=".json,application/json">
    <p id="fileError" role="alert" class="neg"></p>`, false, true);
  updateSaveStatus();
  $('#saveNow').onclick = () => { save(); };
  $('#export').onclick = exportGame;
  const input = $<HTMLInputElement>('#saveFile');
  $('#import').onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    const error = $('#fileError');
    error.textContent = '';
    if (file.size > MAX_FILE_SIZE) {
      error.textContent = 'Filen er større enn 2 MB. Velg en lagringsfil fra Garasjekongen.';
      return;
    }
    try {
      const candidate = importSave(await file.text());
      if (!input.isConnected || !input.closest('dialog[open]')) return;
      showModal(`<h3>Importer spill?</h3>
        <p>Dag ${candidate.day} · ${kr(candidate.money)} i kassa · ${candidate.served} ${candidate.served === 1 ? 'bil' : 'biler'} fikset</p>
        ${candidate.led.fin[REFUND] ? `<p>Maks seks bukker per verksted. Kassa inkluderer ${kr(candidate.led.fin[REFUND])} i refusjon for ekstra bukker og bemanning. Påbegynte jobber fortsetter når en bukk blir ledig.</p>` : ''}
        <p>Dette erstatter spillet og den lokale lagringen. Du kan eksportere en kopi først.</p>
        <button id="cancelImport" class="btn alt">Avbryt</button>
        <button id="export" class="btn alt">Eksporter nåværende spill</button>
        <button id="confirmImport" class="btn">Erstatt og åpne</button>
        <p id="importError" role="alert" class="neg"></p>`, false, true);
      $('#cancelImport').onclick = openSaves;
      $('#export').onclick = exportGame;
      $('#confirmImport').onclick = () => {
        // Ingen endringer i det pågående spillet før hele filen er lagret.
        if (!replaceSave(candidate)) {
          $('#importError').textContent = 'Importen ble avbrutt. Spillet er uendret.';
          return;
        }
        setState(candidate);
        setSpeed(0, true);
        $('#log').replaceChildren();
        log('Spillet ble importert.', 'good');
        hideModal();
      };
    } catch {
      error.textContent = 'Ugyldig eller ukjent lagringsfil. Spillet er uendret.';
    }
  };
}
