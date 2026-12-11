import { type Audio, noise, SMOOTH } from './audio';

export interface CarSoundInput {
  rpm: number;
  throttle: number; // 0..1
  speed: number; // m/s
  onShoulder: boolean;
  /** false while paused: the world is frozen, so is its sound */
  active: boolean;
}

/** Engine, wind, tyres and gravel, all driven by the player's readable state. */
export function createCarSounds(audio: Audio) {
  let set: ((i: CarSoundInput) => void) | null = null;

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

    set = (i) => {
      const t = ctx.currentTime;
      const on = i.active ? 1 : 0;
      const firing = (i.rpm / 60) * 2; // 4 cylinders, 4-stroke: 2 pulses per revolution
      saw.frequency.setTargetAtTime(firing, t, SMOOTH);
      sub.frequency.setTargetAtTime(firing / 2, t, SMOOTH);
      tone.frequency.setTargetAtTime(320 + i.throttle * 1300 + i.rpm * 0.12, t, SMOOTH);
      engine.gain.setTargetAtTime(on * (0.14 + 0.1 * i.throttle), t, SMOOTH);

      const k = Math.min(1, i.speed / 45);
      wind.gain.setTargetAtTime(on * 0.32 * k * k, t, 0.15);
      road.gain.setTargetAtTime(on * 0.28 * k, t, 0.1);
      gravel.gain.setTargetAtTime(on * (i.onShoulder ? 0.16 * Math.min(1, i.speed / 8) : 0), t, 0.05);
    };
  });

  return {
    update(i: CarSoundInput) {
      set?.(i);
    },
  };
}
