import './style.css';
import { prepareOpening, tick } from './game';
import { initInput, setSpeed } from './input';
import { render, update } from './render';
import { fresh, isDirty, load, onDirty, save, setState, speed } from './state';
import { decisionPending, modalOpen } from './ui';

setState(load() ?? fresh());
prepareOpening();
initInput();
setSpeed(0);
render();
update();

let last = performance.now(), lastPaint = last;
let scheduled = false;
function schedule(): void {
  if (scheduled || document.hidden) return;
  scheduled = true;
  last = performance.now();
  requestAnimationFrame(frame);
}
function frame(now: number): void {
  const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
  last = now;
  const playing = !modalOpen && speed && !document.hidden;
  if (playing) tick(dt * speed);
  const dirty = isDirty();
  if (dirty) render();
  if (dirty || (playing && now - lastPaint >= 50)) {
    update();
    lastPaint = now;
  }
  if (!modalOpen && speed && !document.hidden) requestAnimationFrame(frame);
  else scheduled = false;
}

onDirty(schedule);
// Ikke la kunder forsvinne mens spilleren er i en annen fane.
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden) { if (!decisionPending) save(); }
  else schedule();
});
