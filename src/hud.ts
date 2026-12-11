import { analog } from './input';

export type GameState = 'menu' | 'driving' | 'paused';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, text = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  parent.appendChild(e);
  return e;
};

/** In-drive overlay: depth keycaps, speedometer, pause. Everything else lives in the head unit. */
export function createHud(opts: { onPause(): void }) {
  const root = el('div', 'hud', document.body);

  // WASD keycaps that fill with real key depth: the analogkb showcase, always on screen.
  const keysBox = el('div', 'keys', root);
  keysBox.setAttribute('aria-hidden', 'true');
  const KEYS = [
    ['KeyW', 'W', 2, 1],
    ['KeyA', 'A', 1, 2],
    ['KeyS', 'S', 2, 2],
    ['KeyD', 'D', 3, 2],
  ] as const;
  const fills = KEYS.map(([code, label, col, row]) => {
    const cap = el('div', 'key', keysBox);
    cap.style.gridColumn = String(col);
    cap.style.gridRow = String(row);
    const fill = el('div', 'fill', cap);
    el('span', 'label', cap, label);
    return { code, fill };
  });

  // Trip chip: map name and km driven since this map was picked.
  const trip = el('div', 'trip', root);
  const tripMap = el('span', 'trip-map', trip);
  const tripKm = el('span', 'trip-km', trip);
  let tripFrom = NaN;
  let tripLabel = '';

  const speedo = el('div', 'speedo', root);
  const gear = el('span', 'gear', speedo);
  gear.setAttribute('aria-label', 'Marcha');
  const speedNum = el('span', 'num', speedo);
  el('span', 'kmh', speedo, 'km/h');

  const pause = el('button', 'pause', root);
  pause.type = 'button';
  pause.innerHTML = 'Pausa <kbd>P</kbd>';
  pause.onclick = () => opts.onPause();

  return {
    update(speedMs: number, state: GameState, s: number, mapLabel: string, gearNo: number, manual: boolean) {
      for (const { code, fill } of fills) fill.style.transform = `scaleY(${analog.depth(code)})`;
      const driving = state === 'driving';
      speedo.hidden = pause.hidden = trip.hidden = !driving;
      if (mapLabel !== tripLabel || !(s >= tripFrom)) {
        tripLabel = mapLabel;
        tripFrom = s;
        tripMap.textContent = mapLabel;
      }
      const km = ((s - tripFrom) / 1000).toFixed(1).replace('.', ',') + ' km';
      if (tripKm.textContent !== km) tripKm.textContent = km;
      const kmh = String(Math.round(speedMs * 3.6));
      if (speedNum.textContent !== kmh) speedNum.textContent = kmh;
      const g = String(gearNo);
      if (gear.textContent !== g) gear.textContent = g;
      gear.classList.toggle('manual', manual); // bigger when the player is the one shifting
    },
  };
}
