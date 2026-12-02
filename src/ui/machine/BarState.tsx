/**
 * The machine's state in words in the top bar, on every screen and in every
 * layout, so a barista a step back from the machine can read it: "Sleeping",
 * "Heating" with "Ready in about 3 min" under it, "Ready", "Pulling a shot",
 * "Not connected". The same words as the stats card's state line and
 * countdown (format.ts), but a shot is "Pulling a shot" throughout: its steps
 * are the Shot view's to name.
 *
 * Beside the machine row (`inline`), the state over its countdown, set to the
 * row's side; on an upright phone, whose bar has no room for it, a line of
 * its own under the bar (`line`), the countdown after the state. It never
 * pushes anything: too long for its room, it ends in an ellipsis, and its
 * whole text is its title.
 *
 * The state is the app's one live region for it (polite): a screen reader
 * hears "Machine: Heating" as it changes, wherever the barista is.
 */
import Box from '@mui/material/Box';
import { useTelemetry } from '../../app/services.tsx';
import { TID } from '../testIds.ts';
import { describeMachineStateBrief, isHeatingUp, readyInText } from './format.ts';

const visuallyHidden = {
  position: 'absolute',
  // Strings: in sx a bare 1 is 100%, a box as wide and tall as the pane that the frame could be scrolled to.
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;

const ONE_LINE = { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

/** "Ready in about 3 min" while the machine heats and time-to-ready can say; null otherwise. */
function useReadyIn(): string | null {
  return useTelemetry((s) => {
    const state = s.machineConnected ? s.machine?.state : null;
    return state && isHeatingUp(state.state, state.substate) && s.timeToReady !== null ? readyInText(s.timeToReady) : null;
  });
}

export interface BarStateProps {
  /** Beside the machine row, or on a line of its own under an upright phone's bar. */
  placement: 'inline' | 'line';
}

export function BarState({ placement }: BarStateProps) {
  const word = useTelemetry((s) =>
    describeMachineStateBrief(s.machine?.state?.state ?? null, s.machine?.state?.substate ?? null, s.machineConnected),
  );
  const readyIn = useReadyIn();
  const title = readyIn ? `${word} · ${readyIn}` : word;
  const inline = placement === 'inline';
  return (
    <Box
      data-testid={TID.barState}
      data-placement={placement}
      title={title}
      sx={
        inline
          ? {
              // Whatever room the bar has left, and no more: it gives way, the controls never do.
              flex: '0 1 auto',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              justifyContent: 'center',
              textAlign: 'right',
              pl: 1,
              pr: 1.5,
            }
          : { display: 'flex', alignItems: 'baseline', columnGap: 1, minWidth: 0, height: '100%' }
      }
    >
      <Box
        component="span"
        aria-live="polite"
        aria-atomic="true"
        sx={{ ...ONE_LINE, maxWidth: '100%', flex: 'none', fontSize: inline ? '1.0625rem' : '0.9375rem', fontWeight: 650, lineHeight: inline ? 1.25 : 1.4 }}
      >
        <Box component="span" sx={visuallyHidden}>
          {'Machine: '}
        </Box>
        <span data-testid={TID.barStateWord}>{word}</span>
      </Box>
      {readyIn ? (
        <Box
          component="span"
          data-testid={TID.barReadyIn}
          sx={{
            ...ONE_LINE,
            maxWidth: '100%',
            minWidth: 0,
            color: 'text.secondary',
            fontSize: '0.8125rem',
            fontWeight: 550,
            lineHeight: 1.3,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {readyIn}
        </Box>
      ) : null}
    </Box>
  );
}
