/**
 * The machine's problems, as one slim alert under the top bar, only while a
 * problem lasts. The most important first, one at a time:
 *
 * 1. A command that failed (from the top bar's row or the stats card): it
 *    answers the tap the barista just made, until closed or the next command.
 * 2. Decaid itself out of reach, once that has lasted, whatever the machine
 *    was (the telemetry store's `unreachable`): until Decaid says again
 *    which devices are connected, the commands that need it wait
 *    (commands.ts) and the stats card keeps its last readings.
 * 3. Decaid's latest device error (e.g. profileUploadFailed), until closed;
 *    it may be old, so it waits while Decaid cannot be reached.
 * 4. No machine connected, with what to do about it, and Connect for the
 *    machine and for the scale when it is missing too (deviceConnect.ts).
 * 5. The machine reporting an error.
 * 6. Water to refill.
 * 7. Decaid set to leave stopping shots to the skin (gateway mode Full,
 *    useGatewayMode.ts), with the one tap that hands it back to Decaid.
 * 8. The scale missing while the machine is awake, with Connect scale.
 *
 * The scale is missing when none is connected and one was this session, or
 * Decaid lists one (remembered, or found by a scan) that is not connected:
 * a machine with no scale has nothing to connect.
 *
 * In the flow under the top bar, so it pushes the screen down rather than
 * covering a control; so a reading that flickers (a socket between retries,
 * a reconnect, water sloshing around the refill line) must last before the
 * alert appears, and nothing shows before Decaid has said anything at all.
 *
 * While a shot or a drink runs on screen (`liveView`) nothing under the strip
 * moves: its place keeps the height it had as the run began, so a problem
 * that shows meanwhile lies over the view's heading, which has no controls,
 * and one that ends leaves its room. A scale lost mid-run waits for the end:
 * the Weight readout says it meanwhile, and its Connect is held anyway. A
 * machine that drops mid-run keeps the hold until it is back (nothing else
 * says the run is over) or the view goes (D-QLS-1). A new width (a rotation)
 * sizes the room anew to the strip that was there as the run began, while it
 * still is (D-QLS-2).
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import Alert, { type AlertColor } from '@mui/material/Alert';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { AT_REST_STATES, isStoppableMachineState } from '../../api/machineStates.ts';
import type { ConnectionError } from '../../api/types.ts';
import { useTelemetry } from '../../app/services.tsx';
import { focusFallbackProps } from '../a11y/focusFallback.ts';
import { TID } from '../testIds.ts';
import { CommandButton } from './CommandButton.tsx';
import { useDeviceConnect, type DeviceConnectView } from './deviceConnect.ts';
import { isWaterLow } from './format.ts';
import { useGatewayMode, type GatewayMode } from './useGatewayMode.ts';
import { machineRowElement } from './MachineRow.tsx';
import { useCommandError } from './useMachineCommands.ts';

/** A machine that drops and comes straight back (a Bluetooth reconnect) was never away. */
const NOT_CONNECTED_AFTER_MS = 1000;
/** Both ways: the level wobbles around the refill line while water moves. */
const REFILL_STEADY_MS = 3000;
/** A scale that drops and comes straight back, as scales do around a wake, was never away. */
const SCALE_AWAY_AFTER_MS = 3000;

const NOT_CONNECTED = "Not connected. Wake the DE1 and tap Connect DE1, or pair it in Decaid's settings.";
const SCALE_AWAY = "The scale is not connected. Switch it on and tap Connect scale, or pair it in Decaid's settings.";
/** In the strip's own words, so the button that cannot be used says why (a machine that runs something holds it). */
const SCALE_HELD = 'The scale is not connected. Connect scale waits until the machine is done.';
const LOOKING = { machine: 'Looking for your DE1…', scale: 'Looking for your scale…' } as const;
const GATEWAY_FULL = 'Decaid is set to leave stopping shots to the skin, and CafAI does not stop them, so shots will not stop at the target weight.';

/**
 * `flag`, once it has held for `onAfterMs`; false again once it has been false
 * for `offAfterMs` (at once without an off delay).
 */
function useSteadyFlag(flag: boolean, onAfterMs: number, offAfterMs = 0): boolean {
  const [steady, setSteady] = useState(false);
  useEffect(() => {
    if (flag === steady) return;
    if (!flag && offAfterMs === 0) {
      setSteady(false);
      return;
    }
    const timer = setTimeout(() => setSteady(flag), flag ? onAfterMs : offAfterMs);
    return () => clearTimeout(timer);
  }, [flag, steady, onAfterMs, offAfterMs]);
  return offAfterMs === 0 ? flag && steady : steady;
}

/** True from the first render `flag` holds, for as long as the component lives. */
function useOnceTrue(flag: boolean): boolean {
  const [seen, setSeen] = useState(flag);
  if (flag && !seen) setSeen(true);
  return seen || flag;
}

function deviceErrorText(error: ConnectionError): string {
  const message = error.message?.trim() || 'Decaid reported a problem with a device.';
  return error.suggestion ? `${message} ${error.suggestion}` : message;
}

interface Problem {
  /** Which problem it is, whatever its words: the held room follows only the one it was measured for. */
  kind: string;
  severity: AlertColor;
  text: string;
  /** Only a problem that does not last by itself can be closed. */
  onClose?: () => void;
  /** What fixes it from here: buttons at the strip's end. */
  actions?: ReactNode;
  /** Marks the problem's words for tests; the strip itself is always TID.machineAlerts. */
  textTestId?: string;
  /** The words' id, where they say why a button is held. */
  textId?: string;
}

function SlimAlert({ severity, text, onClose, actions, textTestId, textId }: Omit<Problem, 'kind'>) {
  let action: ReactNode = actions;
  if (onClose) {
    action = (
      // A full touch target that takes less than the strip's height, so a closable alert is as slim as the rest.
      <IconButton color="inherit" aria-label="Close" onClick={onClose} sx={{ my: '-5px' }}>
        <CloseRounded />
      </IconButton>
    );
  }
  return (
    <Alert
      data-testid={TID.machineAlerts}
      severity={severity}
      action={action}
      sx={{
        flex: 'none',
        minHeight: 40,
        borderRadius: 0,
        borderBottom: 1,
        borderColor: 'divider',
        alignItems: 'center',
        // Buttons that would squeeze the words to a sliver (a phone) take a line of their own under them.
        flexWrap: actions ? 'wrap' : undefined,
        py: 0,
        px: 1.5,
        '& .MuiAlert-icon': { py: 0.5, mr: 1 },
        '& .MuiAlert-message': { py: 0.5, fontSize: '0.875rem', lineHeight: 1.35, flex: actions ? '1 1 16em' : undefined },
        '& .MuiAlert-action': { py: 0, mr: 0, pl: 1, alignItems: 'center' },
      }}
    >
      {textTestId || textId ? (
        <span id={textId} data-testid={textTestId}>
          {text}
        </span>
      ) : (
        text
      )}
    </Alert>
  );
}

interface ConnectButtonsProps {
  connect: DeviceConnectView;
  machine: boolean;
  scale: boolean;
  /** The machine runs something: a scan for the scale waits (useScaleRevive.ts's rule). */
  holdScale: boolean;
  /** The element that says why, while `holdScale`. */
  holdReasonId?: string;
}

/**
 * Connect for whatever is missing; one at a time, the one looking with its
 * spinner. Held softly, the one looking and the other alike, so the keyboard
 * stays on either (CommandButton.tsx); the scale's waits for the machine's
 * run disabled, with the strip saying why. One that goes with its strip
 * (its device is back) hands the keyboard to the machine row above it.
 */
function ConnectButtons({ connect, machine, scale, holdScale, holdReasonId }: ConnectButtonsProps) {
  const busy = connect.pending !== null;
  return (
    <Box sx={{ display: 'flex', gap: 0.5 }} {...focusFallbackProps(machineRowElement)}>
      {machine && (
        <CommandButton
          actionName="Connect DE1"
          data-testid={TID.connectMachine}
          color="inherit"
          busy={busy}
          pending={connect.pending === 'machine'}
          held={busy}
          onClick={() => connect.connect('machine')}
        >
          Connect DE1
        </CommandButton>
      )}
      {scale && (
        <CommandButton
          actionName="Connect scale"
          data-testid={TID.connectScale}
          color="inherit"
          busy={busy}
          pending={connect.pending === 'scale'}
          held={busy}
          disabled={holdScale}
          aria-describedby={holdScale ? holdReasonId : undefined}
          onClick={() => connect.connect('scale')}
        >
          Connect scale
        </CommandButton>
      )}
    </Box>
  );
}

function GatewayFix({ gateway }: { gateway: GatewayMode }) {
  return (
    <CommandButton
      actionName="Let Decaid stop shots"
      data-testid={TID.gatewayFix}
      color="inherit"
      busy={gateway.fixing}
      pending={gateway.fixing}
      {...focusFallbackProps(machineRowElement)}
      onClick={gateway.fix}
    >
      Let Decaid stop shots
    </CommandButton>
  );
}

/**
 * The strip's place in the frame. In the flow, as tall as the strip; held, it
 * keeps the height it last had in the flow (none without a strip), whatever
 * the strip does, and the strip lies over what is under it.
 *
 * A new width while held (a rotation, a narrowed window) wraps the strip's
 * words anew: the room then takes the strip's new height, as long as the
 * strip is the one (`stripKind`) it was measured for. Any other strip, or
 * none, leaves the room as it was; and a room of none stays none (D-QLS-2).
 */
function AlertSlot({ held, stripKind, children }: { held: boolean; stripKind: string | null; children: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const flow = useRef<{ height: number; kind: string | null }>({ height: 0, kind: null });
  const kind = useRef(stripKind);
  useLayoutEffect(() => {
    kind.current = stripKind;
  });
  useLayoutEffect(() => {
    const node = slot.current;
    if (!node || !held) return;
    const measured = flow.current;
    node.style.height = `${measured.height}px`;
    let width = node.offsetWidth;
    const follow = () => {
      // A new height alone (a keyboard, the browser's own bars) wraps nothing.
      if (node.offsetWidth === width) return;
      width = node.offsetWidth;
      if (measured.height === 0 || kind.current !== measured.kind || !strip.current) return;
      node.style.height = `${strip.current.offsetHeight}px`;
    };
    window.addEventListener('resize', follow);
    return () => {
      window.removeEventListener('resize', follow);
      node.style.height = '';
    };
  }, [held]);
  // After every render in the flow, and when the width changes: the words wrap with it.
  useLayoutEffect(() => {
    if (held) return;
    const measure = () => {
      flow.current = { height: slot.current?.offsetHeight ?? 0, kind: kind.current };
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
  return (
    // Over the panes after it only while it may reach over them.
    <Box ref={slot} sx={{ flex: 'none', position: 'relative', zIndex: held ? 1 : 'auto' }}>
      <Box ref={strip} sx={held ? { position: 'absolute', top: 0, left: 0, right: 0 } : undefined}>
        {children}
      </Box>
    </Box>
  );
}

export interface MachineAlertsProps {
  /** A shot's or a drink's view is on screen under the strip. */
  liveView?: boolean;
}

export function MachineAlerts({ liveView = false }: MachineAlertsProps) {
  const command = useCommandError();
  const deviceError = useTelemetry((s) => s.connectionError);
  const [closedDeviceError, setClosedDeviceError] = useState<string | null>(null);
  const connected = useTelemetry((s) => s.machineConnected);
  const scaleConnected = useTelemetry((s) => s.scaleConnected);
  const scaleSeen = useOnceTrue(scaleConnected);
  const scaleListed = useTelemetry((s) => s.devices?.devices.some((device) => device.type === 'scale' && device.state !== 'connected') ?? false);
  const scaleMissing = !scaleConnected && (scaleSeen || scaleListed);
  // A sleeping machine's scale is asleep too, which is nothing to fix.
  const machineAwake = useTelemetry((s) => s.machineConnected && typeof s.machine?.state?.state === 'string' && s.machine.state.state !== 'sleeping');
  const machineBusy = useTelemetry((s) => s.machineConnected && !AT_REST_STATES.has(s.machine?.state?.state ?? 'idle'));
  const scaleAway = useSteadyFlag(scaleMissing && machineAwake, SCALE_AWAY_AFTER_MS);
  // The live view holds still while what it shows runs.
  const runOn = useTelemetry((s) => s.machineConnected && isStoppableMachineState(s.machine?.state?.state)) && liveView;
  // A machine gone mid-run may still be running it: the hold lasts until the machine is back, or the view goes (D-QLS-1).
  const [runWasOn, setRunWasOn] = useState(runOn);
  const [lostMidRun, setLostMidRun] = useState(false);
  const lost = liveView && !connected && (lostMidRun || runWasOn);
  if (runWasOn !== runOn) setRunWasOn(runOn);
  if (lostMidRun !== lost) setLostMidRun(lost);
  const held = runOn || lost;
  /** The scale's strip was up as the run began, so it stays. */
  const [scaleShown, setScaleShown] = useState(false);
  const scaleWordsId = useId();
  const connect = useDeviceConnect();
  const gateway = useGatewayMode();
  // Decaid has said something about its devices: before that, "not connected" is only "not known yet".
  const heard = useOnceTrue(useTelemetry((s) => s.devices !== null || s.sockets.devices === 'open'));
  // Time without word from Decaid counts as time away: a machine Decaid says is gone when it answers again has the alert at once.
  const away = useSteadyFlag(useTelemetry((s) => !s.machineConnected || s.unreachable || s.sockets.devices !== 'open'), NOT_CONNECTED_AFTER_MS) && !connected;
  const unreachable = useTelemetry((s) => s.unreachable);
  const machineError = useTelemetry((s) => s.machineConnected && s.machine?.state?.state === 'error');
  const refill = useSteadyFlag(
    useTelemetry((s) => s.machineConnected && (isWaterLow(s.waterLevels) || s.machine?.state?.state === 'needsWater')),
    REFILL_STEADY_MS,
    REFILL_STEADY_MS,
  );
  // Why a Connect failed is over once its device is back: the next time it drops starts fresh.
  const { clearFailure } = connect;
  useEffect(() => {
    if (connected) clearFailure('machine');
  }, [connected, clearFailure]);
  useEffect(() => {
    if (scaleConnected) clearFailure('scale');
  }, [scaleConnected, clearFailure]);

  let problem: Problem | null = null;
  let scaleProblem = false;
  if (command.error !== null) {
    problem = { kind: 'command', severity: 'error', text: command.error, onClose: command.dismiss };
  } else if (unreachable) {
    // Ahead of Decaid's device error, which may be old (scanFailed stays, profileUploadFailed lasts until an upload works): with every command held, the strip says why.
    problem = { kind: 'unreachable', severity: 'warning', text: "Can't reach Decaid. Trying again…" };
  } else if (deviceError !== null && deviceError.timestamp !== closedDeviceError) {
    problem = {
      kind: 'device',
      severity: deviceError.severity === 'warning' ? 'warning' : 'error',
      text: deviceErrorText(deviceError),
      onClose: () => setClosedDeviceError(deviceError.timestamp),
    };
  } else if (away && heard) {
    // Only the DE1's own failed Connect takes the machine's words; a scale not found says so in the scale's alert, once the DE1 is back.
    const failed = connect.failure?.kind === 'machine' ? connect.failure.text : null;
    problem = {
      kind: 'machine',
      severity: 'warning',
      text: connect.pending ? LOOKING[connect.pending] : (failed ?? NOT_CONNECTED),
      actions: <ConnectButtons connect={connect} machine scale={scaleMissing} holdScale={false} />,
    };
  } else if (machineError) {
    problem = { kind: 'machineError', severity: 'error', text: 'The machine reports an error. Check it first.' };
  } else if (refill) {
    problem = { kind: 'refill', severity: 'warning', text: 'Refill the water tank to continue.' };
  } else if (gateway.mode === 'full') {
    problem = {
      kind: 'gateway',
      severity: 'warning',
      text: gateway.error ?? GATEWAY_FULL,
      textTestId: TID.gatewayAlert,
      actions: <GatewayFix gateway={gateway} />,
    };
  } else if (scaleAway && (!held || scaleShown)) {
    const failed = connect.failure?.kind === 'scale' ? connect.failure.text : null;
    scaleProblem = true;
    let text = failed ?? SCALE_AWAY;
    if (connect.pending === 'scale') text = LOOKING.scale;
    else if (machineBusy) text = SCALE_HELD;
    problem = {
      kind: 'scale',
      severity: 'warning',
      text,
      textId: scaleWordsId,
      actions: <ConnectButtons connect={connect} machine={false} scale holdScale={machineBusy} holdReasonId={scaleWordsId} />,
    };
  }
  useEffect(() => {
    if (!held) setScaleShown(scaleProblem);
  }, [held, scaleProblem]);
  return (
    <AlertSlot held={held} stripKind={problem?.kind ?? null}>
      {problem === null ? null : <SlimAlert {...problem} />}
    </AlertSlot>
  );
}
