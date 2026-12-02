/**
 * Whether the app is being worked from a keyboard, for the few places that
 * move the focus themselves: a focus moved under a finger would steal it and
 * draw a ring no touch user should see.
 *
 * The last thing pressed decides. A key counts outside a text field, or Tab
 * anywhere; any other key in a field is typing, which says nothing (an
 * on-screen keyboard's keys arrive as keys too), and so does a modifier by
 * itself. A press of a finger, a pen or the mouse ends it.
 */
import { isTextEntry } from '../shell/useShotFocus.ts';

const SAYS_NOTHING: ReadonlySet<string> = new Set(['Alt', 'AltGraph', 'CapsLock', 'Control', 'Fn', 'Meta', 'Shift', 'Process', 'Unidentified']);

let keyboard = false;

function onKeyDown(event: KeyboardEvent): void {
  if (SAYS_NOTHING.has(event.key)) return;
  if (event.key === 'Tab' || !isTextEntry(event.target)) keyboard = true;
}

function onPress(): void {
  keyboard = false;
}

// Once, for the page's life, and in the capture phase: before anything (the screensaver) can swallow the key.
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', onKeyDown, { capture: true, passive: true });
  for (const type of ['pointerdown', 'mousedown', 'touchstart'] as const) {
    window.addEventListener(type, onPress, { capture: true, passive: true });
  }
}

/** True while the last thing pressed was a key that was not typing. */
export function isKeyboardSession(): boolean {
  return keyboard;
}

/**
 * True when the focus is on nothing a key could use: the page's body, a
 * control that is disabled, or one the page has since hidden (the coach under
 * the Shot view). A browser moves the focus off the last two by itself, but
 * not at once.
 */
export function isFocusLost(): boolean {
  const active = document.activeElement;
  if (active === null || active === document.body || active === document.documentElement) return true;
  if ((active as Partial<HTMLButtonElement>).disabled === true) return true;
  return getComputedStyle(active).visibility === 'hidden';
}
