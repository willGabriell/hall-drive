import '@fontsource-variable/nunito';
import type { GameState } from './hud';
import { analog, board, connect, hidSupported, pressed } from './input';
import { CARS, PAINTS, carById } from './cars';
import { MAPS, UPCOMING } from './maps';
import { save, settings } from './settings';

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

/** Two small rows of three pips: how curvy and how hilly a map is. */
function traitBars(card: HTMLElement, t: { curves: number; hills: number }) {
  const box = el('span', 'traits', card);
  for (const [label, n] of [['Curvas', t.curves], ['Relevo', t.hills]] as const) {
    const row = el('span', 'trait', box);
    row.setAttribute('aria-label', `${label}: ${n} de 3`);
    el('span', 'trait-name', row, label);
    for (let i = 1; i <= 3; i++) el('span', i <= n ? 'pip on' : 'pip', row);
  }
}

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
  onMap(id: string): void;
  onDensity(perKm: number): void;
  onPaint(hex: number): void;
  onCar(id: string): void;
  /** volumes or mute changed (already saved in settings) */
  onAudio(): void;
  /** true once the browser allows sound */
  audioRunning(): boolean;
  /** interface sound: tab switch, a choice, ... */
  sound(kind: 'tick' | 'pop', step?: number): void;
}

/** Carro: model, paint chips and gearbox. The hood in front of you is the live preview. */
function buildCarro(panel: HTMLElement, opts: MenuOptions) {
  const models = el('div', 'gearbox', panel);
  models.setAttribute('role', 'radiogroup');
  models.setAttribute('aria-label', 'Modelo');
  el('span', 'gearbox-name', models, 'Modelo');
  const blurb = el('p', 'hint', panel);
  const modelButtons = CARS.map((c, i) => {
    const b = el('button', 'mute', models, c.label);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.onclick = () => {
      opts.onCar(c.id);
      opts.sound('pop', i * 3);
      showModel();
    };
    return { b, c };
  });
  const showModel = () => {
    for (const { b, c } of modelButtons) b.setAttribute('aria-checked', String(c.id === settings.car));
    blurb.textContent = carById(settings.car).blurb;
  };
  showModel();

  const head = el('div', 'paint-head', panel);
  const paintName = el('span', 'paint-name', head);

  const chips = el('div', 'paints', panel);
  chips.setAttribute('role', 'radiogroup');
  chips.setAttribute('aria-label', 'Pintura');
  const buttons = PAINTS.map((p) => {
    const b = el('button', 'paint', chips);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', p.name);
    b.title = p.name;
    b.style.setProperty('--paint', css(p.hex));
    b.onclick = () => {
      opts.onPaint(p.hex);
      opts.sound('pop', PAINTS.indexOf(p));
      mark();
    };
    return { b, p };
  });
  const mark = () => {
    for (const { b, p } of buttons) b.setAttribute('aria-checked', String(p.hex === settings.color));
    paintName.textContent = PAINTS.find((p) => p.hex === settings.color)?.name ?? '';
  };
  mark();
  el('p', 'hint', panel, 'O capô à sua frente mostra a cor na hora.');

  // Gearbox: automatic by default; manual shifts with E and Q, read by depth like everything else.
  const box = el('div', 'gearbox', panel);
  box.setAttribute('role', 'radiogroup');
  box.setAttribute('aria-label', 'Câmbio');
  el('span', 'gearbox-name', box, 'Câmbio');
  const keys = el('p', 'hint', panel);
  const modes = ([['auto', 'Automático'], ['manual', 'Manual']] as const).map(([mode, label]) => {
    const b = el('button', 'mute', box, label);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.onclick = () => {
      settings.gearbox = mode;
      save();
      opts.sound('pop', mode === 'auto' ? 0 : 3);
      showMode();
    };
    return { b, mode };
  });
  const showMode = () => {
    for (const { b, mode } of modes) b.setAttribute('aria-checked', String(settings.gearbox === mode));
    keys.innerHTML = settings.gearbox === 'manual' ? '<kbd>E</kbd> sobe a marcha · <kbd>Q</kbd> desce' : 'A mão troca sozinha na hora certa.';
  };
  showMode();
}

/** Som: volumes saved in settings; the audio engine (next phase) reads them from there. */
function buildSom(panel: HTMLElement, opts: MenuOptions) {
  const rows = [
    ['master', 'Geral'],
    ['sfx', 'Efeitos'],
    ['music', 'Música'],
  ] as const;
  const list = el('div', 'volumes', panel);
  const sliders = rows.map(([key, label]) => {
    const row = el('label', 'volume', list);
    el('span', 'volume-name', row, label);
    const input = el('input', '', row);
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.value = String(Math.round(settings[key] * 100));
    const pct = el('span', 'volume-pct', row, `${input.value}%`);
    input.oninput = () => {
      settings[key] = Number(input.value) / 100;
      pct.textContent = `${input.value}%`;
      save();
      opts.onAudio();
    };
    return input;
  });

  const mute = el('button', 'mute', panel);
  mute.type = 'button';
  const showMute = () => {
    mute.setAttribute('aria-pressed', String(settings.muted));
    mute.textContent = settings.muted ? 'Silenciado' : 'Silenciar';
    list.classList.toggle('muted', settings.muted);
    sliders.forEach((s) => (s.disabled = settings.muted));
  };
  mute.onclick = () => {
    settings.muted = !settings.muted;
    save();
    showMute();
    opts.onAudio();
  };
  showMute();

  // Comfort lives here too: the panel is "how the trip feels", sound and motion.
  const calm = el('button', 'mute', panel, 'Reduzir movimento');
  calm.type = 'button';
  const showCalm = () => calm.setAttribute('aria-pressed', String(settings.calm));
  calm.onclick = () => {
    settings.calm = !settings.calm;
    save();
    showCalm();
  };
  showCalm();
  const hint = el('p', 'hint', panel);
  // Browsers keep audio off until a click or key; an analog board sends no keys, so say so.
  return {
    sync: () => {
      const t = opts.audioRunning() ? 'Motor, vento e rádio lo-fi, tudo sintetizado no navegador.' : 'Clique em qualquer lugar para ligar o som.';
      if (hint.textContent !== t) hint.textContent = t;
    },
  };
}

const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;
const trafficWord = (v: number) => (v === 0 ? 'vazio' : v < 15 ? 'leve' : v < 35 ? 'moderado' : 'intenso');

/** Destino: one card per map, its art drawn from the map's real palette; upcoming maps disabled. */
function buildDestino(panel: HTMLElement, opts: MenuOptions) {
  const routes = el('div', 'routes', panel);
  routes.setAttribute('role', 'radiogroup');
  routes.setAttribute('aria-label', 'Mapa');

  const cards = MAPS.map((m) => {
    const card = el('button', 'route', routes);
    card.type = 'button';
    card.setAttribute('role', 'radio');
    const art = el('span', 'art', card);
    art.style.setProperty('--sky', css(m.skyTop));
    art.style.setProperty('--hz', css(m.horizon));
    art.style.setProperty('--ground', css(m.ground));
    art.style.setProperty('--road', css(m.asphalt));
    art.style.setProperty('--sun', css(m.night ? 0xeef0ff : m.sun.color));
    art.style.setProperty('--glow', css(m.glow ?? m.horizon));
    art.style.setProperty('--sx', `${Math.round(50 + m.sun.dir[0] * 60)}%`); // sun where it hangs on the drive: left or right
    art.style.setProperty('--sr', `${Math.round((m.night ? 16 : (m.sunSize ?? 38)) / 5)}px`);
    el('span', 'name', card, m.label);
    el('span', 'mood', card, m.mood);
    traitBars(card, m.traits);
    card.onclick = () => {
      opts.onMap(m.id);
      opts.sound('pop');
      mark();
    };
    return { card, id: m.id };
  });
  for (const u of UPCOMING) {
    const card = el('div', 'route soon', routes);
    card.setAttribute('aria-disabled', 'true');
    el('span', 'art', card);
    const name = el('span', 'name', card, u.label);
    el('span', 'tag', name, 'em breve');
    el('span', 'mood', card, u.mood);
    traitBars(card, u.traits);
  }
  const mark = () => cards.forEach(({ card, id }) => card.setAttribute('aria-checked', String(id === settings.map)));
  mark();

  const density = el('label', 'traffic', panel);
  const head = el('span', 'traffic-head', density);
  el('span', '', head, 'Trânsito');
  const value = el('span', 'traffic-value', head);
  const slider = el('input', '', density);
  slider.type = 'range';
  slider.min = '0';
  slider.max = '60';
  slider.value = String(settings.density);
  const show = () => {
    const v = Number(slider.value);
    value.textContent = `${trafficWord(v)} · ${v} por km`;
  };
  slider.oninput = () => {
    show();
    opts.onDensity(Number(slider.value));
  };
  show();
  return { sync: () => ((slider.value = String(settings.density)), show(), mark()) };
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

  const destino = buildDestino(panels.destino, opts);
  buildCarro(panels.carro, opts);
  const som = buildSom(panels.som, opts);

  let current = 0;
  function select(i: number, quiet = false) {
    const next = (i + TABS.length) % TABS.length;
    if (next !== current && !quiet) opts.sound('tick');
    current = next;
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
  select(0, true);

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
        destino.sync(); // the HUD may have changed density while driving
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

      som.sync();
      if (pressed('KeyA')) select(current - 1);
      if (pressed('KeyD')) select(current + 1);
    },
  };
}
