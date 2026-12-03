// Oppstart og spill-løkke.

import './style.css';
import { tick } from './game';
import { initInput } from './input';
import { render, shopChanged, update } from './render';
import { showWelcome } from './screens';
import { S, fresh, isDirty, load, setState, speed } from './state';
import { modalOpen } from './ui';

setState(load() ?? fresh());
initInput();

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!modalOpen && speed) tick(dt * speed);
  if (isDirty() || shopChanged()) render();
  update();
  requestAnimationFrame(frame);
}

render();
if (S.day === 1 && S.served === 0) showWelcome();
requestAnimationFrame(frame);
