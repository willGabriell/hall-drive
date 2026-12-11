import { analog, board, connect, hidSupported } from './input';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, text = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  parent.appendChild(e);
  return e;
};
const setText = (e: HTMLElement, t: string) => {
  if (e.textContent !== t) e.textContent = t;
};

export type GameState = 'menu' | 'driving' | 'paused';

export interface HudOptions {
  density: number;
  onDensity(perKm: number): void;
  onPause(): void;
}

export function createHud(opts: HudOptions) {
  const root = el('div', 'hud', document.body);

  // WASD keycaps that fill with real key depth: the analogkb showcase.
  const keysBox = el('div', 'keys', root);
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

  const status = el('div', 'status', root);
  const btn = el('button', 'connect', root, 'Conectar teclado Hall Effect');
  btn.onclick = () => connect().catch(() => {});

  const speedo = el('div', 'speedo', root);
  const speedNum = el('span', 'num', speedo);
  el('span', 'unit', speedo, 'km/h');

  // Traffic density + pause, top right.
  const panel = el('div', 'panel', root);
  const label = el('label', 'density', panel);
  const densityText = el('span', '', label);
  const slider = el('input', '', label);
  slider.type = 'range';
  slider.min = '0';
  slider.max = '60';
  slider.value = String(opts.density);
  const showDensity = () => {
    const v = Number(slider.value);
    const word = v === 0 ? 'vazio' : v < 15 ? 'leve' : v < 35 ? 'moderado' : 'intenso';
    densityText.textContent = `Trânsito: ${word} (${v}/km)`;
  };
  slider.oninput = () => {
    showDensity();
    opts.onDensity(Number(slider.value));
  };
  slider.onchange = () => slider.blur(); // give the keys back to the car
  showDensity();
  const pauseBtn = el('button', 'pause', panel, 'Pausar (P)');
  pauseBtn.onclick = () => opts.onPause();

  // Center card: controls at start, "paused" later.
  const card = el('div', 'card', root);
  const title = el('h1', '', card, 'hall-drive');
  const hint = el('p', '', card);
  hint.innerHTML =
    '<b>W</b> acelera · <b>S</b> freia · <b>A</b>/<b>D</b> esterça<br>' +
    'Quanto mais fundo o aperto, mais forte. <b>P</b> pausa.';

  return {
    update(speedMs: number, state: GameState) {
      const paused = state === 'paused';
      for (const { code, fill } of fills) fill.style.transform = `scaleY(${analog.depth(code)})`;
      setText(status, board ? `Hall Effect: ${board}` : 'Teclado comum');
      btn.hidden = !hidSupported || board !== null;
      setText(speedNum, String(Math.round(speedMs * 3.6)));

      card.hidden = state === 'driving';
      setText(title, paused ? 'Pausado' : 'hall-drive');
      setText(pauseBtn, paused ? 'Continuar (P)' : 'Pausar (P)');
    },
  };
}
