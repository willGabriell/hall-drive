import '@fontsource-variable/nunito';
import type { GameState } from './hud';
import { analog, board, connect, hidSupported, pressed } from './input';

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

const TABS = [
  ['destino', 'Destino'],
  ['carro', 'Carro'],
  ['som', 'Som'],
] as const;
export type TabId = (typeof TABS)[number][0];

const HOLD = 0.9; // seconds of full-depth W to set off; half depth takes twice as long
const LEAVE_MS = 560; // matches .unit transition

export interface MenuOptions {
  /** Partir from the menu, Continuar from pause. */
  onGo(): void;
}

/**
 * The car's head unit: the start menu and the pause screen are the same screen.
 * Mouse works everywhere; A/D switch tabs by key depth, so analog boards (no key events) work too.
 */
export function createMenu(opts: MenuOptions) {
  const unit = el('section', 'unit', document.body);
  unit.setAttribute('aria-label', 'Central do carro');
  const screen = el('div', 'screen', unit);

  const bar = el('header', 'bar', screen);
  el('span', 'brand', bar, 'hall-drive');
  const kb = el('span', 'kb', bar);
  const connectBtn = el('button', 'link', bar, 'Conectar Hall Effect');
  connectBtn.type = 'button';
  connectBtn.onclick = () => connect().catch(() => {}); // picker closed: nothing to report

  const intro = el('div', 'intro', screen);
  const heading = el('h1', '', intro);
  el('p', '', intro, 'Funciona com qualquer teclado. Num Hall Effect, meio aperto é meia aceleração.');

  const tablist = el('div', 'tabs', screen);
  tablist.setAttribute('role', 'tablist');
  const tabs = TABS.map(([id, label]) => {
    const b = el('button', 'tab', tablist, label);
    b.type = 'button';
    b.id = `tab-${id}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', `panel-${id}`);
    return b;
  });
  el('span', 'tabhint', tablist).innerHTML = '<kbd>A</kbd> <kbd>D</kbd> trocam';

  const panels = {} as Record<TabId, HTMLElement>;
  for (const [id] of TABS) {
    const p = (panels[id] = el('div', 'tabpanel', screen));
    p.id = `panel-${id}`;
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-labelledby', `tab-${id}`);
  }

  let current = 0;
  function select(i: number) {
    current = (i + TABS.length) % TABS.length;
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(j === current));
      t.tabIndex = j === current ? 0 : -1;
    });
    TABS.forEach(([id], j) => (panels[id].hidden = j !== current));
  }
  tabs.forEach((t, i) => (t.onclick = () => select(i)));
  tablist.onkeydown = (e) => {
    // arrow keys on a focused tab, the usual tablist pattern
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      select(current + (e.key === 'ArrowRight' ? 1 : -1));
      tabs[current].focus();
    }
  };
  select(0);

  const foot = el('footer', 'foot', screen);
  el('p', 'controls', foot).innerHTML = '<kbd>W</kbd> acelera · <kbd>S</kbd> freia · <kbd>A</kbd> <kbd>D</kbd> esterçam';
  const go = el('button', 'go', foot);
  go.type = 'button';
  el('span', 'fill', go);
  const goLabel = el('span', 'label', go);
  go.onclick = () => opts.onGo();

  // Hold W to go: the bar fills at the speed of the key's depth. The library's pitch, before the first metre.
  let charge = 0;
  let last: GameState | null = null;
  let leaveTimer = 0;

  function show(open: boolean) {
    clearTimeout(leaveTimer);
    if (open) {
      unit.hidden = false;
      unit.classList.remove('leaving');
      unit.classList.add('arriving');
      requestAnimationFrame(() => requestAnimationFrame(() => unit.classList.remove('arriving')));
    } else {
      unit.classList.add('leaving');
      leaveTimer = window.setTimeout(() => (unit.hidden = true), LEAVE_MS);
    }
  }

  return {
    panels,
    /** dt: real frame time, s */
    update(state: GameState, dt: number) {
      if (state !== last) {
        if (last !== null || state !== 'driving') show(state !== 'driving');
        last = state;
        charge = 0;
      }
      if (state === 'driving') return;

      const paused = state === 'paused';
      setText(heading, paused ? 'Pausado' : 'Dirija pela profundidade das teclas.');
      const verb = paused ? 'continuar' : 'partir';
      if (go.dataset.verb !== verb) {
        go.dataset.verb = verb;
        goLabel.innerHTML = `Segure <kbd>W</kbd> para ${verb}`;
        go.setAttribute('aria-label', paused ? 'Continuar' : 'Partir');
      }

      const w = analog.depth('KeyW');
      charge = w > 0.05 ? Math.min(1, charge + (w * dt) / HOLD) : Math.max(0, charge - dt * 2.5);
      go.style.setProperty('--charge', charge.toFixed(3));
      if (charge >= 1) {
        charge = 0;
        opts.onGo();
      }

      kb.classList.toggle('on', board !== null);
      setText(kb, board ? `Hall Effect · ${board}` : hidSupported ? 'Teclado comum' : 'Teclado comum · Hall Effect só no Chrome/Edge');
      connectBtn.hidden = !hidSupported || board !== null;

      if (pressed('KeyA')) select(current - 1);
      if (pressed('KeyD')) select(current + 1);
    },
  };
}
