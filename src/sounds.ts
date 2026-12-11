import { type Audio, noise, SMOOTH } from './audio';

export interface Nearby {
  dist: number; // m
  dx: number; // m, + = right of the player
  truck: boolean;
  rel: number; // m/s, speed difference
  voice: number; // pitch factor of this vehicle
}

export interface CarSoundInput {
  rpm: number;
  /** firing pulses per revolution: 2 for a four, 3 for a six */
  pulses: number;
  throttle: number; // 0..1
  speed: number; // m/s
  onShoulder: boolean;
  /** false while paused: the world is frozen, so is its sound */
  active: boolean;
  nearby: Nearby | null;
}

/** Engine, wind, tyres and gravel, all driven by the player's readable state. */
export function createCarSounds(audio: Audio) {
  let set: ((i: CarSoundInput) => void) | null = null;
  let thud: ((k: number) => void) | null = null;
  let clunk: ((k: number) => void) | null = null;
  let honk: ((pan: number, k: number, truck: boolean) => void) | null = null;
  let lastThud = -1;

  audio.ready(({ ctx, sfx }) => {
    const g = (gain = 0) => new GainNode(ctx, { gain });

    // Engine: saw + half-speed square sub through a lowpass that opens with throttle. Kept warm and soft.
    const engine = g();
    const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 500, Q: 1.4 });
    const saw = new OscillatorNode(ctx, { type: 'sawtooth' });
    const sub = new OscillatorNode(ctx, { type: 'square' });
    const subGain = g(0.35);
    saw.connect(tone);
    sub.connect(subGain).connect(tone);
    tone.connect(engine).connect(sfx);
    saw.start();
    sub.start();

    // Wind, tyre roar and gravel share one noise source through different filters.
    const src = noise(ctx);
    const wind = g();
    src.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 700, Q: 0.5 })).connect(wind).connect(sfx);
    const road = g();
    src.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 220 })).connect(road).connect(sfx);
    const gravel = g();
    src.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2800, Q: 0.8 })).connect(gravel).connect(sfx);

    // Pass-by: the nearest vehicle as a panned whoosh. Trucks are lower and louder.
    const passFilter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 500, Q: 0.7 });
    const pass = g();
    const pan = new StereoPannerNode(ctx);
    src.connect(passFilter).connect(pass).connect(pan).connect(sfx);

    // Bump: a short low noise burst plus a falling sine, scaled by impact.
    const burst = new AudioBuffer({ length: Math.floor(ctx.sampleRate * 0.3), sampleRate: ctx.sampleRate });
    const bd = burst.getChannelData(0);
    for (let i = 0; i < bd.length; i++) bd[i] = (Math.random() * 2 - 1) * (1 - i / bd.length);
    thud = (k) => {
      const t = ctx.currentTime;
      const env = new GainNode(ctx, { gain: 0.7 * k });
      env.gain.setTargetAtTime(0, t + 0.02, 0.07);
      env.connect(sfx);
      const hit = new AudioBufferSourceNode(ctx, { buffer: burst });
      hit.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 450 })).connect(env);
      hit.start(t);
      const knock = new OscillatorNode(ctx, { type: 'sine', frequency: 95 });
      knock.frequency.exponentialRampToValueAtTime(45, t + 0.25);
      knock.connect(env);
      knock.start(t);
      knock.stop(t + 0.4);
    };

    // Gear lever: a short bright click of the gate plus a small low knock through the floor.
    const click = new AudioBuffer({ length: Math.floor(ctx.sampleRate * 0.05), sampleRate: ctx.sampleRate });
    const cd = click.getChannelData(0);
    for (let i = 0; i < cd.length; i++) cd[i] = (Math.random() * 2 - 1) * (1 - i / cd.length) ** 3;
    clunk = (k) => {
      const t = ctx.currentTime;
      const env = new GainNode(ctx, { gain: 0.3 * k });
      env.gain.setTargetAtTime(0, t + 0.01, 0.03);
      env.connect(sfx);
      const c = new AudioBufferSourceNode(ctx, { buffer: click, playbackRate: 0.9 + Math.random() * 0.2 });
      c.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1900, Q: 1.2 })).connect(env);
      c.start(t);
      const knock = new OscillatorNode(ctx, { type: 'sine', frequency: 150 });
      knock.frequency.exponentialRampToValueAtTime(70, t + 0.08);
      knock.connect(env);
      knock.start(t);
      knock.stop(t + 0.12);
    };

    // Horn: two detuned squares through a lowpass, like a real dual-tone horn. Cars beep twice,
    // trucks hold one low blast.
    honk = (p, k, truck) => {
      const t = ctx.currentTime;
      const out = new StereoPannerNode(ctx, { pan: p });
      const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: truck ? 900 : 1500, Q: 2 });
      const env = new GainNode(ctx, { gain: 0 });
      tone.connect(env).connect(out).connect(sfx);
      const beeps: [number, number][] = truck ? [[0, 0.9]] : [[0, 0.18], [0.26, 0.38]];
      for (const [a, b] of beeps) {
        env.gain.setTargetAtTime(0.16 * k, t + a, 0.01);
        env.gain.setTargetAtTime(0, t + b, 0.03);
      }
      const end = t + beeps[beeps.length - 1][1] + 0.3;
      for (const f of truck ? [220, 277] : [415, 523]) {
        const o = new OscillatorNode(ctx, { type: 'square', frequency: f });
        o.connect(tone);
        o.start(t);
        o.stop(end);
      }
    };

    set = (i) => {
      const t = ctx.currentTime;
      const on = i.active ? 1 : 0;
      const firing = (i.rpm / 60) * i.pulses; // 4-stroke: half the cylinders fire each revolution
      saw.frequency.setTargetAtTime(firing, t, SMOOTH);
      sub.frequency.setTargetAtTime(firing / 2, t, SMOOTH);
      tone.frequency.setTargetAtTime(320 + i.throttle * 1300 + i.rpm * 0.12, t, SMOOTH);
      engine.gain.setTargetAtTime(on * (0.14 + 0.1 * i.throttle), t, SMOOTH);

      const k = Math.min(1, i.speed / 45);
      wind.gain.setTargetAtTime(on * 0.32 * k * k, t, 0.15);
      road.gain.setTargetAtTime(on * 0.28 * k, t, 0.1);
      gravel.gain.setTargetAtTime(on * (i.onShoulder ? 0.16 * Math.min(1, i.speed / 8) : 0), t, 0.05);

      const n = i.nearby;
      const near = n ? Math.max(0, 1 - n.dist / 30) ** 2 : 0;
      const loud = n ? Math.min(1, (n.rel + 6) / 22) * (n.truck ? 1.1 : 0.65) : 0;
      pass.gain.setTargetAtTime(on * near * loud, t, 0.06);
      if (n) {
        passFilter.frequency.setTargetAtTime((n.truck ? 260 : 520) * n.voice, t, 0.1);
        pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, n.dx / 6)), t, 0.06);
      }
    };
  });

  return {
    update(i: CarSoundInput) {
      set?.(i);
    },
    /** Gear lever clicks into place; k < 1 for a refused, half-hearted push. */
    shift(k = 1) {
      clunk?.(k);
    },
    /** An oncoming driver honks at us. dx: m to our right (+) or left (-); dist: m away. */
    horn(dx: number, dist: number, truck: boolean) {
      honk?.(Math.max(-0.8, Math.min(0.8, dx / 8)), Math.max(0.35, 1 - dist / 160), truck);
    },
    /** impact: m/s of closing speed in a bump */
    bump(impact: number) {
      const now = performance.now();
      if (!thud || impact < 0.5 || now - lastThud < 250) return; // scraping along a car: not a drum roll
      lastThud = now;
      thud(Math.min(1, impact / 10));
    },
  };
}
