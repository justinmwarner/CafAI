/**
 * Whether the barista is working CafAI from a keyboard: the last thing they
 * did was a key press, not a tap or a click. What a key is pressed on counts
 * too: a phone's on-screen keyboard sends keys to the field being typed in,
 * and typing there says nothing of how it was reached. Tab does, which an
 * on-screen keyboard does not send.
 *
 * `:focus-visible` cannot answer this for a select or a text field: the
 * browsers match it there after a tap as well.
 */
import { isTextEntry } from '../shell/useShotFocus.ts';

/** Keys held down for another one's or the system's sake. */
const MODIFIERS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Unidentified']);

let keyboard = false;

if (typeof document !== 'undefined') {
  const options = { capture: true, passive: true };
  document.addEventListener(
    'keydown',
    (event) => {
      if (MODIFIERS.has(event.key)) return;
      if (event.key === 'Tab' || !isTextEntry(event.target)) keyboard = true;
    },
    options,
  );
  const pointer = () => {
    keyboard = false;
  };
  document.addEventListener('pointerdown', pointer, options);
  // A WebView's tap reaches some pages as mouse or touch events alone.
  document.addEventListener('mousedown', pointer, options);
  document.addEventListener('touchstart', pointer, options);
}

/** True while the barista works from a keyboard. */
export function fromKeyboard(): boolean {
  return keyboard;
}
