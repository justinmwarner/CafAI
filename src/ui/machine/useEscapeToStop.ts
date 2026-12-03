/**
 * Escape is Stop while the machine runs something (D312), from anywhere in
 * the app, the same command the top bar's Stop sends, so a keyboard needs no
 * Tab to reach it. Only an Escape nothing else wanted:
 *
 * - one nobody took first: a dialog, a menu, a popover or x-chat's message
 *   list closes or steps back on Escape and stops it there (MUI's Modal and
 *   x-chat stop its propagation, and this listens last, on the window, in the
 *   bubble phase), or marks it handled (`defaultPrevented`);
 * - not typed in a text field (the chat's composer, the TDS field, a search)
 *   or a select, whose Escape is theirs (clear, close the keyboard, undo the
 *   choice), whether they use it or not;
 * - not while something it could be closing is open: a tooltip (WCAG 1.4.13
 *   has Escape dismiss one; but not while the focus is on the machine row,
 *   whose icon-only buttons show their own name in one), a dialog, a menu, a popover or popper (a picker,
 *   a select's list), or the focused control's own expanded part
 *   (`aria-expanded`). Escape closes that first; a second one stops;
 * - a plain press: no modifier, no auto-repeat of a key held down, not part
 *   of an IME composition.
 *
 * Stop always goes, as the top bar's does (useMachineCommands.ts), and a
 * second Stop is the same as one.
 */
import { useEffect, useMemo } from 'react';
import { isStoppableMachineState } from '../../api/machineStates.ts';
import { useServices, useTelemetry } from '../../app/services.tsx';
import { isTextEntry } from '../shell/useShotFocus.ts';
import { TID } from '../testIds.ts';
import { machineCommandsFor, STOP_FAILURE } from './useMachineCommands.ts';

/** What an Escape could be closing instead: open, it takes the Escape. */
const OPEN_ELSEWHERE = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="tooltip"]',
  '[aria-modal="true"]',
  '.MuiModal-root:not(.MuiModal-hidden)',
  '.MuiPopper-root',
].join(', ');

function shown(element: Element): boolean {
  return element.getClientRects().length > 0;
}

/** True when `event` is an Escape that nothing else in the page has a use for. */
export function isEscapeForStop(event: KeyboardEvent): boolean {
  if (event.key !== 'Escape' && event.key !== 'Esc') return false;
  if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229) return false;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  const target = event.target;
  if (target instanceof Element) {
    if (isTextEntry(target) || target.tagName === 'SELECT') return false;
    if (target.getAttribute('aria-expanded') === 'true') return false;
  }
  // A tooltip shown for the machine row's own focused button (the icon-only Stop the focus
  // stays on after Enter on a start) is no reason to wait: that Escape is the row's.
  const onRow = target instanceof Element && target.closest(`[data-testid="${TID.machineRow}"]`) !== null;
  const doc = target instanceof Node ? (target.ownerDocument ?? document) : document;
  for (const open of doc.querySelectorAll(OPEN_ELSEWHERE)) {
    if (onRow && open.matches('[role="tooltip"]')) continue;
    if (shown(open)) return false;
  }
  return true;
}

/** Listens for Escape while the machine runs something it can stop; the shell's, once. */
export function useEscapeToStop(): void {
  const { decaid } = useServices();
  const commands = useMemo(() => machineCommandsFor(decaid), [decaid]);
  const running = useTelemetry((s) => s.machineConnected && isStoppableMachineState(s.machine?.state?.state));
  useEffect(() => {
    if (!running) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isEscapeForStop(event)) return;
      event.preventDefault();
      void commands.send('idle', STOP_FAILURE);
    };
    // Bubble phase on the window: after every handler in the page had its chance.
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [running, commands]);
}
