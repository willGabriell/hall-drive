import type { Audio } from './audio';

// Generative lo-fi radio: a looping 4-chord progression with soft keys, round bass, a lazy swung
// beat, a sparse pentatonic melody that never repeats exactly, and vinyl hiss. All synthesized.

const BPM = 76;
const EIGHTH = 60 / BPM / 2;
const SWING = EIGHTH * 0.18; // late off-beats: the lo-fi lean
const LOOKAHEAD = 0.15; // s scheduled ahead (more when the tab is hidden and timers slow down)

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

// Fmaj7 - Em7 - Dm9 - Cmaj9: a slow walk down to home.
const PROG = [
  { bass: 41, keys: [53, 57, 60, 64] },
  { bass: 40, keys: [52, 55, 59, 62] },
  { bass: 38, keys: [53, 57, 60, 64] },
  { bass: 36, keys: [52, 55, 59, 62] },
];
const PENTA = [72, 74, 76, 79, 81, 84]; // C major pentatonic, safe over every chord

// Vertical layers that follow the trip, switched only on bar lines so nothing cuts mid-phrase:
// parked or slow, just keys, bass and hiss; the beat comes in past ~60 km/h; the melody at
// cruising speed. Hysteresis keeps a layer from flickering at the threshold.
const DRUMS_ON = 17; // m/s (~60 km/h)
const DRUMS_OFF = 12;
const MELODY_ON = 27; // ~100 km/h
const MELODY_OFF = 22;

export function createRadio(audio: Audio) {
  let speed = 0;
  let drums = false;
  let melody = false;
  audio.ready(({ ctx, music }) => {
    const out = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3800, Q: 0.3 }); // tape-dull top
    out.connect(music);

    const noiseBuf = new AudioBuffer({ length: ctx.sampleRate, sampleRate: ctx.sampleRate });
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // Vinyl hiss, always on under the music.
    const hiss = new AudioBufferSourceNode(ctx, { buffer: noiseBuf, loop: true });
    hiss.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 3000 })).connect(new GainNode(ctx, { gain: 0.012 })).connect(out);
    hiss.start();

    function env(t: number, peak: number, attack: number, decay: number) {
      const g = new GainNode(ctx, { gain: 0 });
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.setTargetAtTime(0, t + attack, decay);
      g.connect(out);
      return g;
    }

    function keys(t: number, midi: number, vol: number) {
      const g = env(t, vol, 0.015, 0.9);
      const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1500 });
      lp.connect(g);
      for (const detune of [-7, 7]) {
        const o = new OscillatorNode(ctx, { type: 'triangle', frequency: mtof(midi), detune });
        o.connect(lp);
        o.start(t);
        o.stop(t + 4);
      }
    }

    function bass(t: number, midi: number) {
      const o = new OscillatorNode(ctx, { type: 'sine', frequency: mtof(midi) });
      o.connect(env(t, 0.22, 0.01, 0.35));
      o.start(t);
      o.stop(t + 2);
    }

    function kick(t: number) {
      const o = new OscillatorNode(ctx, { type: 'sine', frequency: 110 });
      o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
      o.connect(env(t, 0.42, 0.003, 0.09));
      o.start(t);
      o.stop(t + 0.6);
    }

    function hit(t: number, type: BiquadFilterType, freq: number, vol: number, decay: number) {
      const n = new AudioBufferSourceNode(ctx, { buffer: noiseBuf });
      n.connect(new BiquadFilterNode(ctx, { type, frequency: freq, Q: 0.8 })).connect(env(t, vol, 0.002, decay));
      n.start(t, Math.random() * 0.5, 0.4);
    }

    let next = ctx.currentTime + 0.1;
    let step = 0; // eighth notes since start

    function schedule() {
      const ahead = document.hidden ? 1.5 : LOOKAHEAD;
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // timers stalled (tab asleep): skip, don't burst
      while (next < ctx.currentTime + ahead) {
        const s = step % 8;
        if (s === 0) {
          drums = drums ? speed > DRUMS_OFF : speed > DRUMS_ON;
          melody = melody ? speed > MELODY_OFF : speed > MELODY_ON;
        }
        const chord = PROG[Math.floor(step / 8) % PROG.length];
        const t = next + (s % 2 ? SWING : 0);

        if (s === 0) chord.keys.forEach((m, i) => keys(t + i * 0.012, m, 0.05)); // slight strum
        if (s === 3 && Math.random() < 0.5) chord.keys.forEach((m) => keys(t, m, 0.028));
        if (s === 0 || s === 5) bass(t, chord.bass);

        if (drums) {
          if (s === 0 || (s === 5 && Math.random() < 0.7)) kick(t);
          if (s === 2 || s === 6) hit(t, 'bandpass', 1800, 0.1, 0.06); // soft snare
          hit(t, 'highpass', 7000, s % 2 ? 0.018 : 0.03, 0.015); // hats
        }
        if (Math.random() < 0.08) hit(t + Math.random() * EIGHTH, 'highpass', 2500, 0.03, 0.004); // vinyl pop

        if (melody && s % 2 === 0 && Math.random() < 0.22) keys(t, PENTA[Math.floor(Math.random() * PENTA.length)], 0.032);

        next += EIGHTH;
        step++;
      }
    }
    setInterval(schedule, 25);
  });
  return {
    /** m/s; the layers read it at the next bar line */
    setSpeed(v: number) {
      speed = v;
    },
  };
}
