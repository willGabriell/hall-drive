// The only file that knows about analogkb. The rest of the game reads plain 0..1 values.
import { Analog, DigitalKeyboardAdapter, WebHIDAdapter, profiles } from 'analogkb';

export const analog = new Analog({ deadzone: 0.05, saturation: 0.95, curve: 1 });

/** Board name when a Hall Effect keyboard is streaming, null on the digital fallback. */
export let board: string | null = null;

void analog.use(new DigitalKeyboardAdapter());

// Already granted on this origin? Reconnect without the picker.
void WebHIDAdapter.granted(profiles).then(useHid).catch(() => {});

export const hidSupported = WebHIDAdapter.supported;

/** Must run inside a click handler (browser picker). */
export async function connect() {
  await useHid(await WebHIDAdapter.request(profiles));
}

async function useHid(a: WebHIDAdapter | null) {
  if (!a) return;
  await analog.use(a);
  board = a.profile.name;
}

const max = (a: string, b: string) => Math.max(analog.depth(a), analog.depth(b));

export interface Controls {
  throttle: number;
  brake: number;
  /** -1 (left) .. 1 (right) */
  steer: number;
}

export function read(): Controls {
  return {
    throttle: max('KeyW', 'ArrowUp'),
    brake: max('KeyS', 'ArrowDown'),
    steer: max('KeyD', 'ArrowRight') - max('KeyA', 'ArrowLeft'),
  };
}

/** True once per press. Polls depth because analog boards stop sending key events. */
const held = new Set<string>();
export function pressed(code: string) {
  const down = analog.depth(code) > 0.5;
  const edge = down && !held.has(code);
  if (down) held.add(code);
  else held.delete(code);
  return edge;
}
