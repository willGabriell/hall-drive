// Wind streaks at the screen edges: the cheap version of radial motion blur. A 2D canvas over
// the 3D one; streaks fly outward from the vanishing point and only live in the outer ring,
// so the road ahead stays clean.

const COUNT = 46;
const START = 15; // m/s where streaks begin (54 km/h)
const FULL = 42; // m/s where they peak (~150 km/h)

interface Streak {
  angle: number;
  r: number; // 0..1 of the way from the inner ring to the corner
  speed: number;
  width: number;
}

export function createSpeedLines() {
  const canvas = document.createElement('canvas');
  canvas.className = 'speedlines';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;

  const spawn = (s: Streak, anywhere: boolean) => {
    // Mostly at the sides, few at top and bottom where the roof and dash are.
    const side = Math.random() < 0.5 ? 0 : Math.PI;
    s.angle = side + (Math.random() - 0.5) * 1.5;
    s.r = anywhere ? Math.random() : 0;
    s.speed = 0.7 + Math.random() * 0.8;
    s.width = 1.5 + Math.random() * 2;
    return s;
  };
  const streaks: Streak[] = Array.from({ length: COUNT }, () => spawn({} as Streak, true));

  let w = 0;
  let h = 0;
  const resize = () => {
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
  };
  addEventListener('resize', resize);
  resize();

  let shown = false;
  return {
    /** speed in m/s; enabled = false hides them (menu, pause, reduce motion). */
    update(speed: number, dt: number, enabled: boolean) {
      const k = enabled ? Math.min(1, Math.max(0, (speed - START) / (FULL - START))) : 0;
      if (k === 0) {
        if (shown) ctx.clearRect(0, 0, w, h);
        shown = false;
        return;
      }
      shown = true;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h * 0.42; // vanishing point sits a bit above center, on the horizon
      // Ellipse in the screen's proportions, so narrow and wide windows both get streaks.
      const rx = w / 2;
      const ry = h / 2;
      ctx.lineCap = 'round';
      for (const s of streaks) {
        s.r += s.speed * dt * (0.8 + 1.6 * k);
        if (s.r > 1) spawn(s, false);
        const r0 = 0.62 + 0.6 * s.r; // from the inner ring past the edge
        const len = (0.06 + 0.22 * k) * (0.4 + s.r);
        const cos = Math.cos(s.angle);
        const sin = Math.sin(s.angle);
        // fade in from the inner ring, out at the edge
        const a = 0.5 * k * Math.sin(Math.PI * Math.min(1, s.r * 1.2));
        ctx.strokeStyle = `rgba(255, 250, 240, ${a.toFixed(3)})`;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(cx + cos * rx * r0, cy + sin * ry * r0);
        ctx.lineTo(cx + cos * rx * (r0 + len), cy + sin * ry * (r0 + len));
        ctx.stroke();
      }
    },
  };
}
