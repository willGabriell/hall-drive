import { analog, board, connect, hidSupported } from './input';

const el = (tag: string, cls: string, parent: HTMLElement, text = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  parent.appendChild(e);
  return e;
};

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
const btn = el('button', 'connect', root, 'Conectar teclado Hall Effect') as HTMLButtonElement;
btn.hidden = !hidSupported;
btn.onclick = () => connect().catch(() => {});

export function updateHud() {
  for (const { code, fill } of fills) fill.style.transform = `scaleY(${analog.depth(code)})`;
  const text = board ? `Hall Effect: ${board}` : 'Teclado comum';
  if (status.textContent !== text) status.textContent = text;
  btn.hidden = !hidSupported || board !== null;
}
