// All sound is synthesized with WebAudio: no audio files, nothing to license or download.
import { settings } from './settings';

export interface Buses {
  ctx: AudioContext;
  sfx: GainNode;
  music: GainNode;
}

const SMOOTH = 0.05; // s, time constant for parameter glides

/**
 * Browsers only start audio after a user gesture. Any click or key unlocks it; an analog board
 * sends no key events, so a click (Conectar, Partir, a tab) is the usual unlock there.
 */
export function createAudio() {
  let buses: Buses | null = null;
  let master: GainNode;
  const onReady: ((b: Buses) => void)[] = [];

  function init() {
    if (buses) return;
    const ctx = new AudioContext();
    // Gentle limiter so engine + music + a bump never clip.
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 6, ratio: 8, attack: 0.003, release: 0.25 });
    limiter.connect(ctx.destination);
    master = new GainNode(ctx, { gain: 0 });
    master.connect(limiter);
    buses = { ctx, sfx: new GainNode(ctx), music: new GainNode(ctx) };
    buses.sfx.connect(master);
    buses.music.connect(master);
    apply();
    for (const f of onReady) f(buses);
  }

  function unlock() {
    init();
    if (buses!.ctx.state === 'suspended') void buses!.ctx.resume();
  }
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);

  /** Push settings (volumes, mute) to the buses. Called whenever the Som tab changes. */
  function apply() {
    if (!buses) return;
    const t = buses.ctx.currentTime;
    // Sliders are squared: loudness is heard on a log scale, so a linear gain would put most
    // of the audible change in the bottom fifth of the travel.
    const sq = (v: number) => v * v;
    master.gain.setTargetAtTime(settings.muted ? 0 : sq(settings.master), t, SMOOTH);
    buses.sfx.gain.setTargetAtTime(sq(settings.sfx), t, SMOOTH);
    buses.music.gain.setTargetAtTime(sq(settings.music) * 0.7, t, SMOOTH); // music sits under the car
  }

  /** A soft triangle note with a quick attack and gentle tail. */
  function note(freq: number, at: number, dur: number, vol: number) {
    if (!buses || buses.ctx.state !== 'running') return;
    const { ctx, sfx } = buses;
    const t = ctx.currentTime + at;
    const env = new GainNode(ctx, { gain: 0 });
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vol, t + 0.008);
    env.gain.setTargetAtTime(0, t + 0.01, dur / 3);
    const o = new OscillatorNode(ctx, { type: 'triangle', frequency: freq });
    o.connect(env).connect(sfx);
    o.start(t);
    o.stop(t + dur + 0.2);
  }

  return {
    unlock,
    apply,
    /** Interface sounds, quiet and short: they sit under the engine. */
    ui: {
      tick: () => note(1320, 0, 0.05, 0.05),
      pop: (step = 0) => note(660 * 2 ** (step / 12), 0, 0.12, 0.08),
      go: () => (note(659, 0, 0.25, 0.08), note(988, 0.09, 0.4, 0.08)), // E5 then B5: off we go
      pause: () => (note(988, 0, 0.2, 0.06), note(659, 0.08, 0.3, 0.06)),
    },
    /** True once the browser lets us play. */
    get running() {
      return buses?.ctx.state === 'running';
    },
    /** Run f once audio exists (now, or after the first gesture). */
    ready(f: (b: Buses) => void) {
      if (buses) f(buses);
      else onReady.push(f);
    },
  };
}

export type Audio = ReturnType<typeof createAudio>;

/** Looping white noise, the raw material for wind, tyres, gravel and pass-bys. */
export function noise(ctx: AudioContext) {
  const buf = new AudioBuffer({ length: ctx.sampleRate * 2, sampleRate: ctx.sampleRate });
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = new AudioBufferSourceNode(ctx, { buffer: buf, loop: true });
  src.start();
  return src;
}

export { SMOOTH };
