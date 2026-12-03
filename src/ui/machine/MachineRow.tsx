/**
 * The machine row in the top bar, on every screen: Espresso, Steam, Flush
 * and Hot water, and set apart at its end Sleep, which is Wake while the
 * machine sleeps. Where the bar has the room each is its icon over a short
 * label; where it has not (an upright phone, a tablet window under 960 px)
 * the icons alone, each named for screen readers and shown its name in a
 * tooltip on hover and keyboard focus (AppShell.tsx decides which).
 *
 * While the machine runs anything, the start that runs turns into Stop in its
 * own place, filled in the error colour and the same size, so the finger that
 * started it finds Stop where it already is; the other starts are held, and
 * so is Sleep. A state CafAI does not know gets Stop too (D97), in Espresso's
 * place; a firmware upgrade, a calibration or a self test never does, and
 * holds Sleep. A machine with a group-head controller starts from the group
 * head: its row is Sleep alone until something runs, then Stop beside it. A
 * sleeping machine shows Wake alone, in Sleep's place at the row's end.
 *
 * Stop turns back into a start in the place the finger just tapped, Wake
 * into the row of starts, Sleep into Wake and Wake into Sleep: so for a
 * moment after a run ends or the machine wakes the starts are held, and for a
 * moment after a run ends or the machine falls asleep or wakes so is Sleep or
 * Wake, and a second tap meant for the first does nothing. Held softly
 * (CommandButton.tsx's `held`): each stays a Tab stop, so a Tab in that
 * moment goes into the row and not past it to Decaid settings.
 *
 * From a keyboard the focus stays on the button pressed, through its command
 * and onto Stop (CommandButton.tsx). When the row takes the focused button
 * away (Stop and Wake turn into held starts, Sleep into a held Wake, a run
 * started elsewhere holds the starts) the row itself has the focus, not the
 * button in the place: a key pressed there does nothing, so a stray one never
 * starts the machine, and Tab goes on into the row. So it does when a run's
 * view comes up with the focus on nothing (it started at the machine, or the
 * view hid what had it): Tab is Stop then, and the app has put no key on Stop
 * itself.
 *
 * A failure has no room here: MachineAlerts shows it under the top bar.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import AirRounded from '@mui/icons-material/AirRounded';
import BedtimeRounded from '@mui/icons-material/BedtimeRounded';
import CoffeeRounded from '@mui/icons-material/CoffeeRounded';
import ShowerRounded from '@mui/icons-material/ShowerRounded';
import StopRounded from '@mui/icons-material/StopRounded';
import WaterDropRounded from '@mui/icons-material/WaterDropRounded';
import WbSunnyRounded from '@mui/icons-material/WbSunnyRounded';
import { isFocusLost, isKeyboardSession } from '../a11y/keyboardModality.ts';
import { TID } from '../testIds.ts';
import { CommandButton, type CommandButtonProps } from './CommandButton.tsx';
import type { StartCommand } from './commands.ts';
import { useMachineCommands } from './useMachineCommands.ts';

interface StartButtonSpec {
  command: StartCommand;
  label: string;
  icon: ReactNode;
  testId: string;
}

const START_BUTTONS: readonly StartButtonSpec[] = [
  { command: 'espresso', label: 'Espresso', icon: <CoffeeRounded />, testId: TID.espressoButton },
  { command: 'steam', label: 'Steam', icon: <AirRounded />, testId: TID.steamButton },
  { command: 'flush', label: 'Flush', icon: <ShowerRounded />, testId: TID.flushButton },
  { command: 'hotWater', label: 'Hot water', icon: <WaterDropRounded />, testId: TID.hotWaterButton },
];

/** How long the starts stay held after a run ends or the machine wakes. */
export const STARTS_HOLD_MS = 1000;

/** The start whose place Stop takes while the machine is in `state`. */
function stopPlace(state: string | null): StartCommand {
  switch (state) {
    case 'steam':
    case 'steamRinse':
      return 'steam';
    case 'flush':
    case 'airPurge':
      return 'flush';
    case 'hotWater':
      return 'hotWater';
    default:
      // A shot (espresso, skipStep), anything else that runs (cleaning, descaling), and a state CafAI does not know.
      return 'espresso';
  }
}

/** True while `flag` holds and for `ms` after it ends. */
function useHeldFor(flag: boolean, ms: number): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (flag) {
      setHeld(true);
      return;
    }
    const timer = setTimeout(() => setHeld(false), ms);
    return () => clearTimeout(timer);
  }, [flag, ms]);
  return flag || held;
}

/**
 * True for `ms` after `on` turns, from one state the machine reported to
 * another: not when the first state arrives, so a machine found asleep is not
 * held for a second at the start.
 */
function useHeldAfterTurn(on: boolean, known: boolean, ms: number): boolean {
  const [last, setLast] = useState<boolean | null>(known ? on : null);
  const [held, setHeld] = useState(false);
  if (known && last !== on) {
    setLast(on);
    if (last !== null) setHeld(true);
  }
  useEffect(() => {
    if (!held) return;
    // Started again when it turns again while held.
    const timer = setTimeout(() => setHeld(false), ms);
    return () => clearTimeout(timer);
  }, [held, last, ms]);
  return held;
}

/** The icon over its label, in a box Stop keeps when it takes the place. */
const LABELLED_SX = {
  width: 54,
  minWidth: 54,
  height: 48,
  p: 0,
  flex: 'none',
  flexDirection: 'column',
  gap: '1px',
  fontSize: '0.71875rem',
  lineHeight: 1.15,
  letterSpacing: 0,
  // "Hot water" on one line: a wrapped label would make this box taller than its neighbours.
  whiteSpace: 'nowrap',
  '& .MuiSvgIcon-root': { fontSize: 21 },
} as const;

/** The icon alone, in a phone's bar. */
const ICON_SX = {
  width: 44,
  minWidth: 44,
  height: 44,
  minHeight: 44,
  p: 0,
  flex: 'none',
  '& .MuiSvgIcon-root': { fontSize: 22 },
} as const;

interface RowButtonProps extends Omit<CommandButtonProps, 'actionName' | 'children' | 'sx'> {
  icons: boolean;
  label: string;
  icon: ReactNode;
  testId?: string;
  /** Stop's label is set at 700. */
  bold?: boolean;
}

function RowButton({ icons, label, icon, testId, bold = false, ...props }: RowButtonProps) {
  return (
    // Icons alone: the name shows on hover and keyboard focus, never on a touch (a long press is still a press).
    // With its label the tooltip is off, and the same element, so a change of layout remounts no button.
    <Tooltip title={icons ? label : ''} disableTouchListener disableInteractive>
      <CommandButton
        actionName={label}
        data-testid={testId}
        // Icons alone: the label is the button's name. Otherwise its words are (and not the tooltip's).
        aria-label={icons ? label : undefined}
        sx={[icons ? ICON_SX : LABELLED_SX, bold && { fontWeight: 700 }]}
        {...props}
      >
        {icon}
        {icons ? null : <span>{label}</span>}
      </CommandButton>
    </Tooltip>
  );
}

const visuallyHidden = {
  position: 'absolute',
  // Strings: in sx a bare 1 is 100%, a box as wide and tall as the pane that the frame could be scrolled to.
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;

/** The machine row on the page, for a control elsewhere that hands it the focus as it goes (`a11y/focusFallback.ts`). */
export function machineRowElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-testid="${TID.machineRow}"]`);
}

/**
 * The row, with the focus, when a key was on one of its buttons and the row
 * has taken that button away, disabled it or held it (a start back from
 * Stop: a key on it after the hold would pull a shot), which would leave the
 * focus on the page's body or on a button nobody chose; and when the view
 * of a run (`runView`) comes up with the focus on nothing. And when Sleep
 * turns into Wake or back under the focus, at once: whether the button is
 * still held for its own command then, or held for the second after the
 * turn, or neither, depends on how fast Decaid answers, and the focus must
 * not. Only for a keyboard: a finger's
 * focus goes as it always has.
 */
function useKeepsFocus(runView: string | null, asleep: boolean) {
  const row = useRef<HTMLDivElement>(null);
  /** The button a key is on, and whether it was usable when last seen: one reached while held is left there. */
  const focused = useRef<{ element: Element; wasUsable: boolean } | null>(null);
  const usable = (element: Element) =>
    element.isConnected && !(element as Partial<HTMLButtonElement>).disabled && !(element as Partial<HTMLElement>).dataset?.held;
  const wasAsleep = useRef(asleep);
  useLayoutEffect(() => {
    if (wasAsleep.current === asleep) return;
    wasAsleep.current = asleep;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active.dataset.testid !== TID.sleepWakeButton) return;
    if (!row.current?.contains(active) || !isKeyboardSession()) return;
    focused.current = null;
    row.current.focus({ preventScroll: true });
  }, [asleep]);
  // Before paint, and before the browser has noticed that the button cannot hold the focus.
  useLayoutEffect(() => {
    const last = focused.current;
    if (last === null) return;
    if (usable(last.element)) {
      last.wasUsable = true;
      return;
    }
    if (!last.wasUsable) return;
    focused.current = null;
    if (isKeyboardSession() && (isFocusLost() || document.activeElement === last.element)) row.current?.focus({ preventScroll: true });
  });
  // Whichever comes first, the run or its view: the app switches to it a moment after the machine starts.
  useEffect(() => {
    if (runView !== null && isKeyboardSession() && isFocusLost()) row.current?.focus({ preventScroll: true });
  }, [runView]);
  return {
    ref: row,
    tabIndex: -1,
    onFocus: (event: FocusEvent) => {
      focused.current = { element: event.target, wasUsable: usable(event.target) };
    },
    // The barista moved on; a button that lost the focus by being disabled or removed is the row's to see to.
    onBlur: (event: FocusEvent) => {
      if (usable(event.target)) focused.current = null;
    },
  };
}

export interface MachineRowProps {
  /** Icons only, for a phone's top bar; otherwise each icon over its label. */
  icons?: boolean;
  /** A 320 px phone's bar: no gaps between the buttons, and Sleep closer to them (layout.ts). */
  tight?: boolean;
  /** The shot's or the drink's view on screen, over the coach; null for none. */
  view?: string | null;
}

export function MachineRow({ icons = false, tight = false, view = null }: MachineRowProps) {
  const { model, state, pending, start, stop, sleepWake } = useMachineCommands();
  const reasonId = useId();
  const asleep = state === 'sleeping';
  const held = useHeldFor(model.running || asleep, STARTS_HOLD_MS);
  const stopHere = model.running ? stopPlace(state) : null;
  const keepsFocus = useKeepsFocus(model.running ? view : null, asleep);
  const busy = pending !== null;
  // Sleep after a run, as the starts are; Sleep and Wake after each other.
  const sleepHeldAfterRun = useHeldFor(model.running, STARTS_HOLD_MS);
  const sleepHeldAfterTurn = useHeldAfterTurn(asleep, state !== null, STARTS_HOLD_MS);
  const sleepWakeLabel = model.sleepWake.label;

  // Its own place at the row's end, set apart from the starts, so a finger reaching for Hot water never finds it.
  const sleepWakeButton = (
    <Box key="sleep-wake" component="span" sx={{ display: 'flex', flex: 'none', ml: tight ? 0.5 : icons ? 0.75 : 1 }}>
      <RowButton
        icons={icons}
        label={sleepWakeLabel}
        icon={sleepWakeLabel === 'Wake' ? <WbSunnyRounded /> : <BedtimeRounded />}
        testId={TID.sleepWakeButton}
        color="inherit"
        disabled={!model.sleepWake.enabled}
        held={sleepHeldAfterRun || sleepHeldAfterTurn}
        busy={busy}
        pending={pending === model.sleepWake.command}
        onClick={sleepWake}
      />
    </Box>
  );

  // Keyed as the start it replaces, so it is that very button, changed.
  const stopButton = (key: string) => (
    <RowButton
      key={key}
      icons={icons}
      label="Stop"
      icon={<StopRounded />}
      testId={TID.stopButton}
      variant="contained"
      color="error"
      bold
      // Never held behind a command, its own included.
      busy={false}
      pending={false}
      disabled={!model.stopEnabled}
      onClick={stop}
    />
  );

  let buttons: ReactNode = null;
  // Why the starts are off, for a screen reader (the alert under the top bar says it on screen).
  let reason: string | null = null;
  if (asleep) {
    // Wake alone, in Sleep's place.
  } else if (!model.startsVisible) {
    // A group-head machine: Stop while it runs; otherwise only its note, for a screen reader.
    if (model.running) buttons = stopButton('stop');
    else reason = model.startReason;
  } else {
    reason = model.startReason;
    buttons = START_BUTTONS.map((spec) =>
      spec.command === stopHere ? (
        stopButton(spec.command)
      ) : (
        <RowButton
          key={spec.command}
          icons={icons}
          label={spec.label}
          icon={spec.icon}
          testId={spec.testId}
          color="inherit"
          disabled={!model.startsEnabled}
          held={held}
          busy={busy}
          // Back from Stop, a start whose request is still out is held like the rest.
          pending={pending === spec.command && !held}
          aria-describedby={reason ? reasonId : undefined}
          onClick={() => start(spec.command)}
        />
      ),
    );
  }

  return (
    <Box
      role="group"
      aria-label="Machine"
      data-testid={TID.machineRow}
      data-icons={icons ? 'true' : undefined}
      {...keepsFocus}
      sx={(theme) => ({
        flex: 'none',
        display: 'flex',
        alignItems: 'center',
        gap: tight ? 0 : '2px',
        // The theme's ring, for the row as for the buttons in it.
        outline: 'none',
        borderRadius: `${theme.shape.borderRadius}px`,
        '&:focus-visible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
      })}
    >
      {buttons}
      {sleepWakeButton}
      {reason && (
        <Box component="span" id={reasonId} sx={visuallyHidden}>
          {reason}
        </Box>
      )}
    </Box>
  );
}
