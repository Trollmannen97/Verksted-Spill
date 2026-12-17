// Valg som stopper klokka mens spilleren planlegger.
import { BONUS, LEVELS, LOCS, MAX_BAYS, WORKSHOP_LEVELS } from './data';
import { employmentCost, wage } from './economy';
import { fatigue, morale, trainCost } from './game';
import { CATS, setShopTab, shopItems, shopTab, type ShopItem } from './shop';
import { S, cur } from './state';
import { showModal } from './ui';
import { $, kr } from './util';
import { MAINTENANCE_COST, MAINTENANCE_TIME, MODES, wear } from './workshop';

const plain = (name: string) => name.replace(/^[^\p{L}]+/u, '');

export function showLevels(): void {
  const level = cur().bays.length;
  const expand = level === MAX_BAYS && S.locs.length < LOCS.length;
  showModal(`<h3>Verkstednivåer</h3>
    <p>${cur().name} · Én ny bukk gir ett nytt nivå.</p>
    <ol class="levels">${WORKSHOP_LEVELS.map((stage,i) => `
      <li class="${i + 1 < level ? 'reached' : ''}" ${i + 1 === level ? 'aria-current="step"' : ''}>
        <b>${i + 1}</b><div><strong>${stage.name}</strong><small>${stage.benefit}</small></div>
      </li>`).join('')}</ol>
    ${level < MAX_BAYS || expand ? `<button class="btn" id="levelShop">${expand ? 'Se ekspansjon' : 'Se neste løftebukk'}</button>` : '<button class="btn alt" data-close>Ferdig</button>'}`, false, true);
  if (level < MAX_BAYS || expand) $('#levelShop').onclick = () => openShop(expand ? 8 : 0);
}

export function openShop(tab = shopTab): void {
  showModal(`<h3>Butikk</h3><p class="note">Kasse <b id="balance"></b> · ${cur().name}</p><div id="shopLevel"></div>
    <div id="shoptabs"></div><div id="shop"></div>`, true, true);
  renderShop(tab);
}

export function renderShop(tab: number): void {
  setShopTab(tab);
  const items = shopItems();
  const canBuy = (it: ShopItem) => it.ok && S.money >= it.cost;
  $('#balance').textContent = kr(S.money);
  const n = cur().bays.length;
  $('#shopLevel').textContent = `Nivå ${n} · ${WORKSHOP_LEVELS[n - 1].name} · ${n}/${MAX_BAYS} bukker`;
  $('#shoptabs').innerHTML = CATS.map((cat, i) => {
    const n = items.filter(it => it.cat === i && canBuy(it)).length;
    return `<button class="btn alt ${i === tab ? 'on' : ''}" data-stab="${i}">${plain(cat)}${n ? ' · ' + n : ''}</button>`;
  }).join('');
  const list = items.filter(it => it.cat === tab).sort((a, b) => Number(a.own) - Number(b.own));
  $('#shop').innerHTML = list.map(it => `
    <div class="item ${it.own ? 'owned' : ''}">
      <div><b>${plain(it.n)}${it.local && S.locs.length > 1 ? ' · ' + cur().name : ''}</b>
      <div class="note">${!it.ok && !it.own && it.why ? it.why + ' · ' : ''}${it.d}</div></div>
      <button class="btn" data-buy="${it.key}" ${canBuy(it) ? '' : 'disabled'}>${it.own ? (it.key === 'lift' ? 'Maks nådd' : 'Kjøpt') : kr(it.cost)}</button>
    </div>`).join('');
}

export function manageBay(i: number): void {
  const b = cur().bays[i], m = b.mech;
  const action = (text: string, detail: string, attr: string, label: string, ok: boolean) =>
    `<div class="item"><div><b>${text}</b><div class="note">${detail}</div></div><button class="btn" data-${attr}="${i}" ${ok ? '' : 'disabled'}>${label}</button></div>`;
  const modeInfo = { normal: 'Vanlig fart og risiko', careful: '20 % saktere, lavere risiko', quick: '25 % raskere, mer slitasje og høyere risiko' };
  const raised = m && m.lvl < 3 ? wage({...m, lvl: m.lvl + 1}) : 0;
  showModal(`<h3>Løftebukk ${i + 1}</h3>
    <h4>Arbeidsmåte</h4>
    <p class="note">Valget gjelder fra neste bil. En hurtigjobb øker risikoen for en garantijobb.</p>
    <div class="modes">${(Object.keys(MODES) as (keyof typeof MODES)[]).map(k =>
      `<button class="btn alt ${(b.mode ?? 'normal') === k ? 'on' : ''}" data-mode="${k}" data-mode-bay="${i}">${MODES[k].label}<small>${modeInfo[k]}</small></button>`).join('')}</div>
    ${action('Slitasje ' + Math.floor(wear(b)) + ' %', b.maintenance! > 0 ? 'Vedlikehold pågår' : 'Vedlikehold tar ' + MAINTENANCE_TIME + ' sekunder. Ved 100 % stopper bukken.', 'maintain', 'Vedlikehold · ' + kr(MAINTENANCE_COST), !(b.maintenance! > 0) && wear(b) > 0 && S.money >= MAINTENANCE_COST)}
    ${m ? `<h4>${m.name} · ${LEVELS[m.lvl].title}</h4>
      <p class="note">Lønn ${kr(wage(m))} per dag · Energi ${Math.round(100-fatigue(m))} % · Humør ${Math.round(morale(m))} %</p>
      ${action('Pause', 'Gjenoppretter energi. Krever tom bukk.', 'rest', 'Hvil i 12 sek', !b.car && !(b.rest! > 0 || b.sick! > 0))}
      ${action('Bonus', '+25 humør og +10 energi', 'bonus', kr(BONUS), S.money >= BONUS)}
      ${raised ? action('Kurs til ' + LEVELS[m.lvl + 1].title.toLowerCase(), 'Ny lønn ' + kr(raised) + ' per dag. Totalt ' + kr(employmentCost(raised) - employmentCost(wage(m))) + ' mer per dag med arbeidsgiverkostnader.', 'train', kr(trainCost(m)), S.money >= trainCost(m)) : ''}` :
      '<button class="btn" data-hire>Ansett mekaniker</button>'}
    <button class="btn alt" data-close>Ferdig</button>`, false, true);
}
