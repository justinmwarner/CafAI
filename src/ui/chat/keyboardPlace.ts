/**
 * The keyboard keeps its place in the coach's chat (D-QAC-5). The chat is
 * press-then-continue: Use this, a taste chip, Confirm, Type the details,
 * each turns into plain text or is held while the coach works once pressed.
 * A browser then drops the focus to the page itself, and a keyboard (or a
 * screen reader) loses its place. Here the focus goes on instead:
 *
 * - to the message the control was in, x-chat's own stop in the thread, so
 *   the next Tab goes on into what came of it; to the newest message when
 *   that one went too (a thinking row, a thread replaced by another bag's);
 * - from Send, back to the message box;
 * - from Type the details, on to the Name of the card it opens.
 *
 * Only while the barista works from a keyboard (`a11y/keyboardModality.ts`): a tap
 * must not raise a phone's keyboard or draw a ring. Never while something
 * else has the focus, so not from someone typing. And a key still held as
 * the focus moves does nothing more where it landed: Enter on a message
 * would take x-chat into its first control, and on that, press it.
 */
import { useEffect, type RefObject } from 'react';
import { TID } from '../testIds.ts';
import { isKeyboardSession } from '../a11y/keyboardModality.ts';

/** x-chat's rows (with their message's id) and its messages, the focusable articles. */
const ROW = '[data-message-id]';
const MESSAGE = '.MuiChatMessage-root';
const COMPOSER = '.MuiChatComposer-root';
/** Rows that are no message to go on from: the thinking row, which goes, and the stats card, CafAI's own. */
const PASSING_ROWS: ReadonlySet<string> = new Set(['cafai-thinking', 'cafai-stats']);

interface Held {
  element: HTMLElement;
  /** The message it is in. */
  rowId: string | null;
  inComposer: boolean;
  /** Type the details: the Name of the card it opens comes next. */
  opensDetails: boolean;
}

const disabled = (element: Element) => element.matches(':disabled');

function messageOf(row: Element | null | undefined): HTMLElement | null {
  return row?.querySelector<HTMLElement>(MESSAGE) ?? null;
}

export function keepKeyboardPlace(root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  let held: Held | null = null;
  /** Where the focus was put, and whether the details card's Name is still to come. */
  let placed: HTMLElement | null = null;
  let awaitingName = false;
  /** Enter or Space down in the chat, until it comes up. */
  let press: { key: string; target: EventTarget | null } | null = null;

  const rows = () => [...root.querySelectorAll<HTMLElement>(ROW)];

  function nameField(): HTMLElement | null {
    const cards = root.querySelectorAll(`[data-testid="${TID.bagConfirm}"]`);
    return cards[cards.length - 1]?.querySelector<HTMLElement>('input:not([disabled])') ?? null;
  }

  function next(from: Held): HTMLElement | null {
    if (from.inComposer) return root.querySelector<HTMLElement>(`[data-testid="${TID.composerInput}"]`);
    const all = rows();
    const own = from.rowId === null || PASSING_ROWS.has(from.rowId) ? null : all.find((row) => row.dataset.messageId === from.rowId);
    if (own) return messageOf(own);
    const messages = all.filter((row) => !PASSING_ROWS.has(row.dataset.messageId ?? ''));
    return messageOf(messages[messages.length - 1]);
  }

  function place(target: HTMLElement, scroll: boolean) {
    placed = target;
    // The thread's scroll is followNewest.ts's: a message keeps the view where it is.
    target.focus({ preventScroll: !scroll });
  }

  function settle() {
    if (!held || !isKeyboardSession()) return;
    const active = doc.activeElement;
    if (awaitingName && active === placed) {
      const name = nameField();
      if (name) {
        awaitingName = false;
        place(name, true);
        return;
      }
    }
    const { element } = held;
    if (element.isConnected && !disabled(element)) return;
    // Somewhere else already: someone typing, a dialog, a field that opened.
    if (active !== null && active !== doc.body && active !== element) return;
    const from = held;
    const target = next(from);
    if (!target) return;
    place(target, false);
    if (from.opensDetails) {
      awaitingName = true;
      settle();
    }
  }

  function hold(target: EventTarget | null) {
    if (target !== placed) awaitingName = false;
    if (!(target instanceof HTMLElement) || !root.contains(target)) {
      held = null;
      return;
    }
    held = {
      element: target,
      rowId: target.closest<HTMLElement>(ROW)?.dataset.messageId ?? null,
      inComposer: target.closest(COMPOSER) !== null,
      opensDetails: target.dataset.testid === TID.beanTypeDetails,
    };
  }

  const onFocusIn = (event: FocusEvent) => hold(event.target);
  const onFocusOut = (event: FocusEvent) => {
    const left = event.target;
    if (!(left instanceof Element)) return;
    // Left for nothing while still there and usable (a click on the page, the app switched away): no place to keep.
    queueMicrotask(() => {
      if (held?.element === left && left.isConnected && !disabled(left) && doc.activeElement !== left) held = null;
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (!event.repeat) {
      press = event.target instanceof Node && root.contains(event.target) ? { key: event.key, target: event.target } : null;
      return;
    }
    if (press?.key === event.key && event.target !== press.target) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  const onKeyUp = () => {
    press = null;
  };

  const observer = new MutationObserver(settle);
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] });
  doc.addEventListener('focusin', onFocusIn, true);
  doc.addEventListener('focusout', onFocusOut, true);
  doc.addEventListener('keydown', onKeyDown, true);
  doc.addEventListener('keyup', onKeyUp, true);
  hold(doc.activeElement);
  return () => {
    observer.disconnect();
    doc.removeEventListener('focusin', onFocusIn, true);
    doc.removeEventListener('focusout', onFocusOut, true);
    doc.removeEventListener('keydown', onKeyDown, true);
    doc.removeEventListener('keyup', onKeyUp, true);
  };
}

/** keepKeyboardPlace on the element `ref` holds, for as long as it is mounted. */
export function useKeyboardPlace(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = ref.current;
    return root ? keepKeyboardPlace(root) : undefined;
  }, [ref]);
}
