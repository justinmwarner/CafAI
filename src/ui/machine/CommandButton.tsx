/**
 * A button that sends the machine a command: the machine row's and the stats
 * card's. A command in flight holds every one of them, the one that sent it
 * softly (`aria-disabled`, and a press on it does nothing): a native
 * `disabled` would drop the keyboard's focus to the page's body, and what
 * takes its place (Stop in the start's, Wake in Sleep's) is this very button,
 * changed, so the focus stays where the press was.
 *
 * Held for a moment after a run or a wake (`held`), a start is held softly
 * too, without the spinner: it stays a Tab stop, so a Tab in that moment goes
 * into the row rather than past it, and a press on it does nothing.
 *
 * As it can change under the focus, one press of a key is one command: the
 * auto-repeat of an Enter held down sends nothing, nor does a Space let go on
 * another action than it was pressed on. So the key that starts a run never
 * stops it, and the key that stops it never starts another.
 */
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button, { type ButtonProps } from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';

export interface CommandButtonProps extends Omit<ButtonProps, 'children' | 'loading' | 'onKeyDown' | 'onKeyUp'> {
  /** What a press does now: a key pressed on one action never acts as the next. */
  actionName: string;
  /** A command is in flight, which holds this button. */
  busy: boolean;
  /** That command is this button's: it shows the spinner. */
  pending: boolean;
  /** Held for a moment, softly: looks disabled and does nothing, but keeps its place in the Tab order. */
  held?: boolean;
  children: ReactNode;
}

export function CommandButton({ actionName, busy, pending, held = false, disabled = false, id, onClick, sx, children, ...props }: CommandButtonProps) {
  /** The command in flight is this button's, or was as it went: Sleep's, while the button already says Wake. */
  const [ownCommand, setOwnCommand] = useState(false);
  const soft = busy && (pending || ownCommand);
  if (soft !== ownCommand) setOwnCommand(soft);
  const ownId = useId();
  /** The action Space went down on. */
  const spaceOn = useRef<string | null>(null);
  /** The press now ending went down while the button was held: a Space or a pointer let go after the hold still does nothing. */
  const pressHeld = useRef(false);
  const resting = held && !soft && !disabled;
  return (
    <Button
      {...props}
      id={soft ? (id ?? ownId) : id}
      disabled={disabled && !soft}
      aria-disabled={soft || resting || undefined}
      data-held={resting || undefined}
      disableRipple={resting || undefined}
      onPointerDown={(event) => {
        pressHeld.current = resting;
        props.onPointerDown?.(event);
      }}
      onClick={(event) => {
        const heldAtPress = pressHeld.current;
        pressHeld.current = false;
        if (!soft && !resting && !heldAtPress) onClick?.(event);
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Enter' && event.repeat) event.preventDefault();
        if (event.key === 'Enter' && !event.repeat) pressHeld.current = resting;
        if (event.key === ' ' && !event.repeat) {
          spaceOn.current = actionName;
          pressHeld.current = resting;
        }
      }}
      onKeyUp={(event: KeyboardEvent) => {
        if (event.key !== ' ') return;
        if (spaceOn.current !== null && spaceOn.current !== actionName) event.preventDefault();
        spaceOn.current = null;
      }}
      sx={[
        ...(Array.isArray(sx) ? sx : [sx]),
        soft && { '&, &:hover': { color: 'transparent' } },
        // MUI's own disabled look.
        resting && { '&, &:hover': { color: 'action.disabled', backgroundColor: 'transparent', cursor: 'default' } },
      ]}
    >
      {children}
      {soft ? (
        // MUI's own loading look; its `loading` would disable the button.
        <Box component="span" sx={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', display: 'flex', color: 'action.disabled' }}>
          <CircularProgress aria-labelledby={id ?? ownId} color="inherit" size={16} />
        </Box>
      ) : null}
    </Button>
  );
}
