/**
 * Where the keyboard goes when the control it is on goes, or is disabled
 * under it: a browser drops the focus to the page's body then, and the next
 * Tab starts again from the top (or lands on whatever follows, Decaid
 * settings on a phone). For the few controls outside the coach's chat that
 * can go under a key (Next step, the alert's Connect, Settings' key buttons);
 * the chat has its own watcher (`chat/keyboardPlace.ts`), the machine row
 * its own too (MachineRow.tsx).
 *
 * `holdFocusPlace(element, fallback)`, called as the element takes the focus,
 * watches it until the focus goes elsewhere. Should it leave the page or be
 * disabled first, the focus goes to `fallback()`: only while the barista
 * works from a keyboard (`keyboardModality.ts`), and only when the focus is
 * really lost, so never from someone who has moved on or is typing.
 */
import { isFocusLost, isKeyboardSession } from './keyboardModality.ts';

interface Watch {
  element: HTMLElement;
  fallback: () => HTMLElement | null;
  observer: MutationObserver;
  onFocusIn: (event: FocusEvent) => void;
  onFocusOut: (event: FocusEvent) => void;
}

let watch: Watch | null = null;

function release(): void {
  if (!watch) return;
  watch.observer.disconnect();
  watch.element.ownerDocument.removeEventListener('focusin', watch.onFocusIn, true);
  watch.element.ownerDocument.removeEventListener('focusout', watch.onFocusOut, true);
  watch = null;
}

function gone(element: HTMLElement): boolean {
  return !element.isConnected || (element as Partial<HTMLButtonElement>).disabled === true;
}

function check(): void {
  const current = watch;
  if (!current || !gone(current.element)) return;
  release();
  if (!isKeyboardSession()) return;
  const { element } = current;
  // Disabled: the browser has not moved the focus off it yet. Gone: the focus is on the body, or somewhere the barista put it.
  if (element.ownerDocument.activeElement !== element && !isFocusLost()) return;
  const target = current.fallback();
  if (target && target !== element && !gone(target)) target.focus({ preventScroll: true });
}

/** Watch `element`, which has just taken the focus, until the focus goes elsewhere. */
export function holdFocusPlace(element: HTMLElement, fallback: () => HTMLElement | null): void {
  if (watch?.element === element) {
    watch.fallback = fallback;
    return;
  }
  release();
  const doc = element.ownerDocument;
  const observer = new MutationObserver(check);
  // The whole page: what takes the element away may be any of its ancestors (the alert strip, the Shot view's row).
  observer.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] });
  const onFocusIn = (event: FocusEvent) => {
    if (event.target !== element) release();
  };
  // Left for nothing while still there and usable (a tap beside it): no place to keep. The app switched away keeps it.
  const onFocusOut = (event: FocusEvent) => {
    if (event.target !== element) return;
    queueMicrotask(() => {
      if (watch?.element === element && !gone(element) && doc.activeElement !== element) release();
    });
  };
  doc.addEventListener('focusin', onFocusIn, true);
  doc.addEventListener('focusout', onFocusOut, true);
  watch = { element, fallback, observer, onFocusIn, onFocusOut };
}

/** Props for a control, or a box of them: each that takes the focus is watched, with `fallback` for where it goes. */
export function focusFallbackProps(fallback: () => HTMLElement | null): { onFocus: (event: { target: EventTarget | null }) => void } {
  return {
    onFocus: (event) => {
      if (event.target instanceof HTMLElement) holdFocusPlace(event.target, fallback);
    },
  };
}
