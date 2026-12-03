/**
 * The frame every screen sits in, in the layout the screen size calls for
 * (layout.ts):
 *
 * - Tablet: a top bar with the navigation, the machine row and the ways out
 *   to Decaid, and the routed screen under it at the window's full width.
 *   On the Shot route the main pane shows the big graph (ShotView) over the
 *   coach.
 * - Phone: a slim top bar with the machine row (icons only) and the ways
 *   out, one screen at a time, and four tabs at the bottom (a rail on the
 *   left when the phone is on its side). The Shot tab is the Shot route: the
 *   same Shot view.
 *
 * In both, the machine row (the four starts; the running one turns into
 * Stop) is in the top bar on every screen, and the machine's problems show
 * in one slim alert right under it. The page itself never scrolls (each
 * region scrolls inside itself), there are no edge gestures (Android edge
 * swipes leave the skin), and Exit and Decaid settings are on every screen:
 * Crema hid its exit on focus screens and people got stuck.
 *
 * The coach stays mounted, hidden, under the Shot view, so its scroll
 * position and the composer's draft survive a shot; and every layout puts
 * the routed screen and the machine row at the same places in the tree, so a
 * rotation keeps them mounted too. A drink's view (steam, hot water, flush)
 * lies over the coach the same way while it runs and after (D146): the app
 * switches to it when the machine starts one, as it does for a shot.
 *
 * The shell also keeps two things running for as long as the app does: the
 * scale's revive when the machine wakes (useScaleRevive.ts), and Decaid's
 * time-to-ready channel, followed while Decaid has the plugin loaded.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactElement, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ForumRounded from '@mui/icons-material/ForumRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import LocalCafeRounded from '@mui/icons-material/LocalCafeRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import ShowChartRounded from '@mui/icons-material/ShowChartRounded';
import { PLUGIN } from '../../api/plugins.ts';
import type { HostEnvironment } from '../../api/types.ts';
import { useServices } from '../../app/services.tsx';
import { DrinkView } from '../drinks/DrinkView.tsx';
import { drinkTraceFor } from '../drinks/drinkTrace.ts';
import { useDrinkFocus } from '../drinks/useDrinkFocus.ts';
import { BarState } from '../machine/BarState.tsx';
import { LoadedProfileProvider } from '../machine/LoadedProfileContext.tsx';
import { MachineAlerts } from '../machine/MachineAlerts.tsx';
import { MachineRow } from '../machine/MachineRow.tsx';
import { shotTraceFor } from '../machine/shotTrace.ts';
import { useShotViewComparison } from '../compare/useComparison.ts';
import { ShotView } from '../machine/ShotView.tsx';
import { useEscapeToStop } from '../machine/useEscapeToStop.ts';
import { useScaleRevive } from '../machine/useScaleRevive.ts';
import { dismissEngineWarning, engineWarning, isEngineWarningDismissed, readEngineCheck } from '../platform/engineCheck.ts';
import { watchSafeArea } from '../platform/safeArea.ts';
import { useHeartbeatOnInteraction } from '../platform/useHeartbeatOnInteraction.ts';
import { placeOf, routeHref, type Route, type RouteName } from '../router.ts';
import { SaverOverlay } from '../saver/SaverOverlay.tsx';
import { TID } from '../testIds.ts';
import type { RunKind } from './bagSetup.ts';
import { HeldRunAlert, HeldRunStatus } from './HeldRunAlert.tsx';
import { layoutFor, topBarFit, useLayout, type Layout, type TopBarFit } from './layout.ts';
import { LiveStrip } from './LiveStrip.tsx';
import { ScreenModeContext } from './screenMode.ts';
import { LiveDot, ShotTime, useShotLive, useShotTimeName } from './ShotTime.tsx';
import { TapGuard } from './TapGuard.tsx';
import { GUARD_MS, isTextEntry, useShotFocus } from './useShotFocus.ts';

export interface AppShellProps {
  /** The current route (from useRoute()). */
  route: Route;
  /** Called by the navigation buttons (normally router.navigate). */
  onNavigate: (route: Route) => void;
  /** The routed screen: the main pane under the top bar (on a phone, above the tabs or beside the rail). */
  children: ReactNode;
}

const TOP_BAR_HEIGHT = 56;
const PHONE_TOP_BAR_HEIGHT = 52;
const TAB_BAR_HEIGHT = 64;
const RAIL_WIDTH = 80;
/** The brand's cup, and its word's line: one height, so a word that wrapped away is clipped whole. */
const BRAND_LINE = 24;
/** An upright phone's line for the machine's state, under its bar. */
const STATE_LINE_HEIGHT = 28;
/**
 * A tablet bar from 1280 px spaces its places and its parts out. Under that
 * they sit close, so the places keep their labels from 1140 px with the
 * machine's state beside the row, inside Decaid and with the Shot item
 * counting (layout.ts).
 */
const ROOMY = '@media (min-width: 1280px)';

const visuallyHidden = {
  position: 'absolute',
  // Strings: in sx a bare 1 is 100%, a box as wide and tall as the pane that the frame could be scrolled to.
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const;

interface NavItem {
  name: RouteName;
  route: Route;
  label: string;
  icon: ReactNode;
  testId: string;
}

const NAV: readonly NavItem[] = [
  { name: 'coach', route: { name: 'coach' }, label: 'Coach', icon: <ForumRounded />, testId: TID.navCoach },
  { name: 'shot', route: { name: 'shot' }, label: 'Shot', icon: <ShowChartRounded />, testId: TID.navShot },
  { name: 'history', route: { name: 'history' }, label: 'History', icon: <HistoryRounded />, testId: TID.navHistory },
  { name: 'settings', route: { name: 'settings' }, label: 'Settings', icon: <SettingsRounded />, testId: TID.navSettings },
];

// The phone's tabs are the same four places; the machine's buttons are in the top bar.
const TABS: readonly NavItem[] = [
  { name: 'coach', route: { name: 'coach' }, label: 'Coach', icon: <ForumRounded />, testId: TID.tabCoach },
  { name: 'shot', route: { name: 'shot' }, label: 'Shot', icon: <ShowChartRounded />, testId: TID.tabShot },
  { name: 'history', route: { name: 'history' }, label: 'History', icon: <HistoryRounded />, testId: TID.tabHistory },
  { name: 'settings', route: { name: 'settings' }, label: 'Settings', icon: <SettingsRounded />, testId: TID.tabSettings },
];

const exitLabel = (host: HostEnvironment) => (host.insideDecaid ? 'Exit to Decaid' : 'Exit to the skin switcher');

/**
 * True while a field that takes typed text has focus, so a phone's
 * on-screen keyboard is up (the same test as the focus hook's "typing").
 *
 * Leaving the field with a press (a tap on Send while typing) brings the
 * tabs back only after the press's click has landed: they push the content
 * up, and a release over whatever moved there would lose the tap. So from a
 * mousedown to its mouseup the layout holds (a tap's focus change comes
 * between the two), and the tabs follow a task later.
 */
function useTextEntryFocus(): boolean {
  const [typing, setTyping] = useState(() => typeof document !== 'undefined' && isTextEntry(document.activeElement));
  useEffect(() => {
    let pressing = false;
    let release: ReturnType<typeof setTimeout> | null = null;
    const onFocusIn = (event: FocusEvent) => {
      if (isTextEntry(event.target)) setTyping(true);
      // A button a press focused: the tabs wait for the release.
      else if (!pressing) setTyping(false);
    };
    const onFocusOut = (event: FocusEvent) => {
      // Where focus goes next: from one field to another, the keyboard stays up.
      if (pressing || isTextEntry(event.relatedTarget)) return;
      setTyping(false);
    };
    const onMouseDown = () => {
      pressing = true;
    };
    const onMouseUp = () => {
      if (!pressing) return;
      pressing = false;
      if (release !== null) clearTimeout(release);
      // A task later, after the click this release makes, so the tap lands where it was aimed.
      release = setTimeout(() => {
        release = null;
        setTyping(isTextEntry(document.activeElement));
      }, 0);
    };
    // A focused field that leaves the page reports no focusout; the next tap anywhere notices.
    const onPointerDown = () => {
      if (!isTextEntry(document.activeElement)) setTyping(false);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('mousedown', onMouseDown, { capture: true, passive: true });
    document.addEventListener('mouseup', onMouseUp, { capture: true, passive: true });
    document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('mousedown', onMouseDown, { capture: true });
      document.removeEventListener('mouseup', onMouseUp, { capture: true });
      document.removeEventListener('pointerdown', onPointerDown, { capture: true });
      if (release !== null) clearTimeout(release);
    };
  }, []);
  return typing;
}

/** How long the held height outlasts the typing: about as long as a keyboard takes to close. */
const KEYBOARD_CLOSE_MS = 500;

/** The window whose height the layout keeps while the barista types. */
interface Hold {
  width: number;
  height: number;
}

const sameLayout = (a: Layout, b: Layout) => a.mode === b.mode && a.nav === b.nav;

/**
 * The layout for the screen, its height held while the barista types: an
 * on-screen keyboard shortens the window, and a tablet that took that for a
 * phone would trade its top bar for the phone's (and bring the tabs up from
 * the bottom) under the barista mid-sentence. Only the height: the width is
 * always the window's own. A new width (a rotation, a narrowed window) or a
 * taller window is never the keyboard, so it brings the window as it is then.
 *
 * Once typing ends the keyboard is still closing: the held height stays until
 * the window is back on its side of the line, or KEYBOARD_CLOSE_MS at most,
 * so a closing keyboard never flashes the other layout.
 */
function useShellLayout(typing: boolean): Layout {
  const live = useLayout();
  const [hold, setHold] = useState<Hold | null>(null);
  let next = hold;
  if (next !== null && (next.width !== live.width || next.height < live.height)) next = null;
  if (typing && next === null) next = { width: live.width, height: live.height };
  // Done typing: the hold ends as soon as it makes no difference.
  if (!typing && next !== null && sameLayout(layoutFor(live.width, next.height), live)) next = null;
  if (next !== hold) setHold(next);

  useEffect(() => {
    if (typing || hold === null) return;
    const timer = setTimeout(() => setHold(null), KEYBOARD_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [typing, hold]);

  return next === null ? live : layoutFor(live.width, next.height);
}

/**
 * The cup and the word. In the phone's bar the word gives way when the room
 * runs out (a narrow phone, the machine row's four buttons beside it): it
 * wraps onto a second line the box clips, so the cup stays, nothing else
 * moves, and the word is back as soon as it fits (the row of a group-head
 * machine, empty between shots, leaves it room). It gives way before the
 * machine's state beside it does. On a phone narrower than the row, Decaid
 * settings and Exit leave room for, the cup goes the same way: it follows an
 * empty mark that keeps the first line.
 */
function Brand({ phone, word }: { phone: boolean; word: boolean }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        color: 'primary.main',
        pr: 1,
        flex: 'none',
        // The first button's own padding makes up the room before the row.
        ...(phone ? { pr: 0.5, flex: '0 100 auto', minWidth: 0, height: BRAND_LINE, flexWrap: 'wrap', overflow: 'hidden' } : null),
      }}
    >
      {phone ? <Box component="span" aria-hidden sx={{ width: 0, height: BRAND_LINE, ml: -0.75 }} /> : null}
      <LocalCafeRounded />
      {/* A tablet window under 960 px keeps the cup alone: the room is the machine's state's (layout.ts). */}
      {word ? (
        <Typography
          component="span"
          sx={{ fontSize: '1.1875rem', fontWeight: 750, letterSpacing: '0.005em', lineHeight: `${BRAND_LINE}px`, whiteSpace: 'nowrap' }}
        >
          CafAI
        </Typography>
      ) : null}
    </Box>
  );
}

/** Exit on a tablet: the word over where it goes. */
function ExitButton({ host }: { host: HostEnvironment }) {
  const where = host.insideDecaid ? 'to Decaid' : 'Skins';
  return (
    <Button
      data-testid={TID.exitToSkins}
      variant="tonal"
      aria-label={exitLabel(host)}
      startIcon={<LogoutRounded />}
      onClick={() => host.exitToSkinSwitcher()}
      sx={{ flex: 'none', px: 1.5 }}
    >
      <Box component="span" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.1 }}>
        <span>Exit</span>
        <Typography component="span" variant="caption" color="text.secondary" sx={{ lineHeight: 1.2 }}>
          {where}
        </Typography>
      </Box>
    </Button>
  );
}

/** The ways out as icons, named for screen readers: ink-muted, as quiet as the bar's other places. */
const barIconSx = {
  flex: 'none',
  // A string: a bare number here would be a multiple of the theme's radius.
  borderRadius: '12px',
  color: 'text.secondary',
} as const;

/**
 * An icon alone in the bar shows its name on hover and keyboard focus, never
 * on a touch; the popup takes no taps, so it covers nothing.
 */
function BarTooltip({ title, children }: { title: string; children: ReactElement }) {
  return (
    <Tooltip title={title} disableTouchListener disableInteractive>
      {children}
    </Tooltip>
  );
}

/** Exit as its icon alone: on a phone, and on a tablet window under 960 px (layout.ts). */
function IconExitButton({ host, tight }: { host: HostEnvironment; tight: boolean }) {
  return (
    <BarTooltip title={exitLabel(host)}>
      <IconButton
        data-testid={TID.exitToSkins}
        aria-label={exitLabel(host)}
        onClick={() => host.exitToSkinSwitcher()}
        sx={tight ? tightIconSx : barIconSx}
      >
        <LogoutRounded />
      </IconButton>
    </BarTooltip>
  );
}

/** A tight bar's ways out: 44 px, as the machine row's icons are, not the theme's 48 px touch target. */
const tightIconSx = { ...barIconSx, width: 44, minWidth: 44, height: 44, minHeight: 44, p: 0 } as const;

/** Decaid's settings, a full-page navigation (D13): the "opens elsewhere" icon, in both bars. */
function DecaidSettingsButton({ host, tight }: { host: HostEnvironment; tight: boolean }) {
  return (
    <BarTooltip title="Decaid settings">
      <IconButton component="a" href={host.settingsUrl} data-testid={TID.decaidSettings} aria-label="Decaid settings" sx={tight ? tightIconSx : barIconSx}>
        <OpenInNewRounded />
      </IconButton>
    </BarTooltip>
  );
}

/**
 * "Shot", or while a shot runs the live dot and "Shot 42.0 s"; under 1140 px (layout.ts) the icon (or the dot and
 * the time) alone, the label kept for screen readers and shown in a tooltip on hover and keyboard focus.
 */
function NavButton({ item, active, icons, onNavigate }: { item: NavItem; active: boolean; icons: boolean; onNavigate: (route: Route) => void }) {
  const live = useShotLive() && item.name === 'shot';
  return (
    <Tooltip title={icons ? item.label : ''} disableTouchListener disableInteractive>
      <Button
        // The name is its words (and the running time), never the tooltip's.
        aria-label={undefined}
        data-testid={item.testId}
        aria-current={active ? 'page' : undefined}
        color={active ? 'primary' : 'inherit'}
        startIcon={live ? <LiveDot size={9} /> : item.icon}
        onClick={() => onNavigate(item.route)}
        sx={{
          // Tight enough for a 1140 px tablet inside Decaid with the Shot item counting; more room from 1280 px.
          px: 1,
          [ROOMY]: { px: 2 },
          flex: 'none',
          whiteSpace: 'nowrap',
          color: active ? 'primary.main' : 'text.secondary',
          bgcolor: active ? 'cafai.accentSoft' : 'transparent',
          // The dot sits where the icon was, centred in the icon's room.
          '& .MuiButton-startIcon': { minWidth: 20, justifyContent: 'center', ...(icons ? { mx: 0 } : null) },
          ...(icons ? { minWidth: 48, px: 1.5 } : null),
        }}
      >
        <Box component="span" sx={icons ? visuallyHidden : undefined}>
          {item.label}
        </Box>
        {live && (
          <Box component="span" sx={{ ml: icons ? 0.5 : 0.75, color: 'text.primary' }}>
            <ShotTime />
          </Box>
        )}
      </Button>
    </Tooltip>
  );
}

interface TopBarProps {
  phone: boolean;
  /** What shows in words at this width (layout.ts). */
  fit: TopBarFit;
  route: Route;
  onNavigate: (route: Route) => void;
  host: HostEnvironment;
  /** The shot's or the drink's view over the coach; null for none. */
  view: string | null;
  /** Beside the rail: the bar reaches over the rail's inset to the screen's edge. */
  insetLeft: boolean;
}

/**
 * The top bar, one element in both layouts, so a change of layout keeps the
 * machine row, and a command in flight, mounted. Tablet: the brand, the four
 * places, then at the right the machine's state in words, the machine row
 * (Sleep or Wake last), a hairline, Decaid settings and Exit. Phone: the
 * brand, the state, the row, Decaid settings and Exit as icons; the tabs
 * navigate. An upright phone has no room for the state beside the row, so
 * the bar has a second line for it. What shows in words is topBarFit's
 * (layout.ts), and so is whether an upright phone under 360 px closes the
 * bar up: no brand, the edges down to a few pixels (the buttons' own padding
 * makes up the rest), the row without gaps and the ways out at 44 px.
 *
 * Nothing guards it: the tap guard covers the main pane only, so Stop takes
 * a tap the moment it appears.
 */
function TopBar({ phone, fit, route, onNavigate, host, view, insetLeft }: TopBarProps) {
  // Over the rail's inset too, so the bar reaches the edge while the brand clears the notch.
  const phoneLeft = insetLeft ? 'calc(16px + var(--safe-left, 0px))' : '16px';
  return (
    <Box
      component="header"
      sx={{
        flex: 'none',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Box
        sx={{
          height: phone ? PHONE_TOP_BAR_HEIGHT : TOP_BAR_HEIGHT,
          display: 'flex',
          alignItems: 'center',
          ...(phone
            ? {
                pl: fit.tight ? '2px' : phoneLeft,
                // The last icon's own padding makes up the rest of the edge.
                pr: fit.tight ? '2px' : '4px',
              }
            : { gap: 0.5, px: 1.5, [ROOMY]: { gap: 1 } }),
        }}
      >
        {fit.tight ? null : <Brand phone={phone} word={fit.brandWord} />}
        {phone ? null : (
          <Box component="nav" aria-label="Main" sx={{ display: 'flex', gap: 0.25, flex: 'none', [ROOMY]: { gap: 0.5 } }}>
            {NAV.map((item) => (
              <NavButton key={item.name} item={item} active={placeOf(route) === item.name} icons={!fit.navWords} onNavigate={onNavigate} />
            ))}
          </Box>
        )}
        <Box sx={{ flex: '1 1 auto' }} />
        {fit.stateBelow ? null : <BarState placement="inline" />}
        {/* In the bar in both layouts: the same row, its icons alone where its words have no room. */}
        <MachineRow icons={!fit.rowWords} tight={fit.tight} view={view} />
        {phone ? null : <Box sx={{ flex: 'none', width: '1px', height: 30, mx: 0.5, bgcolor: 'divider' }} />}
        <DecaidSettingsButton host={host} tight={fit.tight} />
        {fit.exitWords ? <ExitButton host={host} /> : <IconExitButton host={host} tight={fit.tight} />}
      </Box>
      {fit.stateBelow ? (
        <Box sx={{ height: STATE_LINE_HEIGHT, pl: phoneLeft, pr: 2, pb: '4px', display: 'flex', alignItems: 'center', minWidth: 0 }}>
          <BarState placement="line" />
        </Box>
      ) : null}
    </Box>
  );
}

/** The Shot tab's name while a shot runs: the time shows in place of its label. */
const shotTabName = (seconds: number) => `Shot, running, ${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;

/** A tab: the icon in its pill above the label; while a shot runs the Shot tab shows the dot and the time instead. */
function Tab({ item, active, rail, onNavigate }: { item: NavItem; active: boolean; rail: boolean; onNavigate: (route: Route) => void }) {
  const live = useShotLive() && item.name === 'shot';
  const node = useRef<HTMLButtonElement>(null);
  useShotTimeName(node, live, shotTabName);
  return (
    <ButtonBase
      ref={node}
      data-testid={item.testId}
      aria-current={active ? 'page' : undefined}
      onClick={() => onNavigate(item.route)}
      sx={{
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '3px',
        minWidth: 48,
        minHeight: rail ? 60 : 48,
        borderRadius: '14px',
        color: active ? 'primary.main' : 'text.secondary',
        fontFamily: 'inherit',
        fontSize: '0.78125rem',
        fontWeight: 650,
        lineHeight: 1.2,
      }}
    >
      <Box
        component="span"
        sx={{
          width: 58,
          height: 30,
          borderRadius: '15px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: active ? 'cafai.accentSoft' : 'transparent',
          // The current tab by shape, not by colour alone: the wash is 1.3:1 on the bar and the label differs in hue
          // only, so the pill has a ring. Every pill has its width, so nothing moves from tab to tab.
          boxSizing: 'border-box',
          border: '2px solid',
          borderColor: active ? 'primary.main' : 'transparent',
        }}
      >
        {item.icon}
      </Box>
      {live ? (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: 'text.primary' }}>
          <LiveDot size={7} />
          <ShotTime />
        </Box>
      ) : (
        <span>{item.label}</span>
      )}
    </ButtonBase>
  );
}

/** The phone's four tabs: a bar under the content, or a rail beside it when the phone is on its side. */
function Tabs({ route, onNavigate, rail }: { route: Route; onNavigate: (route: Route) => void; rail: boolean }) {
  return (
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        flex: 'none',
        bgcolor: 'background.paper',
        ...(rail
          ? {
              // The rail reaches the screen's left and bottom edges; its tabs stay clear of the notch and the home indicator.
              width: `calc(${RAIL_WIDTH}px + var(--safe-left, 0px))`,
              pl: 'calc(6px + var(--safe-left, 0px))',
              pr: '6px',
              pt: 1,
              pb: 'calc(8px + var(--safe-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 0.5,
              borderRight: 1,
            }
          : {
              // The bar reaches the screen's bottom edge; its tabs stay clear of the home indicator.
              height: `calc(${TAB_BAR_HEIGHT}px + var(--safe-bottom, 0px))`,
              pt: '6px',
              px: '6px',
              pb: 'calc(6px + var(--safe-bottom, 0px))',
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              borderTop: 1,
            }),
        // After the border: `borderTop: 1` and `borderRight: 1` are shorthands that set its colour back to the text's.
        borderColor: 'divider',
      }}
    >
      {TABS.map((item) => (
        <Tab key={item.name} item={item} active={placeOf(route) === item.name} rail={rail} onNavigate={onNavigate} />
      ))}
    </Box>
  );
}

/**
 * An engine older than Chromium 91 (D58): CafAI started, but parts of it may
 * not work. In the flow under the top bar, so it pushes the screen down
 * instead of covering a control; dismissed once per engine version.
 */
function EngineWarning() {
  // index.html's inline check ran before the bundle; the verdict holds for the page's life.
  const [check] = useState(() => readEngineCheck(window.__CAFAI_ENGINE__));
  const [dismissed, setDismissed] = useState(() => check !== null && isEngineWarningDismissed(check));
  const text = engineWarning(check);
  if (check === null || text === null || dismissed) return null;
  return (
    <Alert
      severity="warning"
      action={
        <IconButton
          color="inherit"
          aria-label="Dismiss the browser engine warning"
          onClick={() => {
            dismissEngineWarning(check);
            setDismissed(true);
          }}
        >
          <CloseRounded />
        </IconButton>
      }
      sx={{
        flex: 'none',
        borderRadius: 0,
        borderBottom: 1,
        borderColor: 'divider',
        alignItems: 'center',
        py: 0,
        px: 1.5,
        '& .MuiAlert-icon': { py: 0.5 },
        '& .MuiAlert-message': { py: 0.5, fontSize: '0.875rem', lineHeight: 1.35 },
        '& .MuiAlert-action': { py: 0, mr: 0, pl: 1, alignItems: 'center' },
      }}
    >
      {text}
    </Alert>
  );
}

/**
 * Follows Decaid's time-to-ready channel while Decaid has the plugin loaded
 * (D103), and stops when it goes, for the stats card's countdown (spec 6.3).
 */
function useTimeToReadyChannel(): void {
  const { plugins, telemetry } = useServices();
  const loaded = useSyncExternalStore(plugins.subscribe, () => plugins.isLoaded(PLUGIN.timeToReady));
  useEffect(() => {
    if (!loaded) return;
    telemetry.watchTimeToReady(true);
    return () => telemetry.watchTimeToReady(false);
  }, [loaded, telemetry]);
}

/** The later of two guards: whichever focus switched last guards the pane. */
function laterGuard(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.max(a, b);
}

/**
 * Until when taps wait after the held run's line came or went by itself
 * (D277): it moves the screen under the barista's finger, as a switch of
 * the app's own does, so a tap meant for one row cannot land on the next
 * (TapGuard). Not when the barista moved it: dismissed it, or changed screens.
 */
function useHeldLineGuard(shownKey: string | null, dismissedKey: string | null, routeName: RouteName): number | null {
  const [until, setUntil] = useState<number | null>(null);
  const last = useRef({ key: shownKey, route: routeName });
  // Before paint, so the line and the guard arrive in the same frame.
  useLayoutEffect(() => {
    const was = last.current;
    last.current = { key: shownKey, route: routeName };
    if (was.key === shownKey || was.route !== routeName) return;
    if (shownKey === null && was.key === dismissedKey) return;
    setUntil(Date.now() + GUARD_MS);
  }, [shownKey, dismissedKey, routeName]);
  return until;
}

/** Over the hidden coach: the Shot view, or a drink's. */
const overlaySx = {
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  zIndex: 1,
  display: 'flex',
  flexDirection: 'column',
  bgcolor: 'background.default',
} as const;

function Shell({ route, onNavigate, children }: AppShellProps) {
  const { heartbeat, host, telemetry } = useServices();
  useHeartbeatOnInteraction(heartbeat);
  useScaleRevive();
  // Escape is Stop while the machine runs, when nothing open takes it first (D-QLS-3).
  useEscapeToStop();
  useTimeToReadyChannel();
  // Before paint, so the first frame already respects the insets.
  useLayoutEffect(() => watchSafeArea(window), []);
  // The app's one recording of the shot starts with the shell (the first call
  // creates it, every later one finds it), so whichever graph opens mid-shot
  // has the shot from its first frame.
  shotTraceFor(telemetry);
  // The shot the Shot view draws under it follows the chat from the start too (D179).
  useShotViewComparison();
  // And its one recording of steam, hot water and flush, for the same reason (D148).
  drinkTraceFor(telemetry);
  const { awaitingOutcome, guardUntil: shotGuard, heldShot } = useShotFocus(route);
  const drinkFocus = useDrinkFocus();
  // A run the new bag screen kept off the screen (D277), the newest first: a drink cannot run beside a shot.
  const held: { kind: RunKind; key: string } | null =
    drinkFocus.held !== null
      ? { kind: drinkFocus.held.kind, key: `drink-${drinkFocus.held.id}` }
      : heldShot !== null
        ? { kind: 'shot', key: `shot-${heldShot}` }
        : null;
  const [dismissedRun, setDismissedRun] = useState<string | null>(null);
  const heldShown = route.name === 'coach' && held !== null && held.key !== dismissedRun ? held : null;
  const heldGuard = useHeldLineGuard(heldShown?.key ?? null, dismissedRun, route.name);
  const guardUntil = laterGuard(laterGuard(shotGuard, drinkFocus.guardUntil), heldGuard);
  const typing = useTextEntryFocus();
  const layout = useShellLayout(typing);

  const phone = layout.mode === 'phone';
  // The tabs give way to the on-screen keyboard, so the chat keeps its room.
  const tabs = phone && !typing;
  const rail = tabs && layout.nav === 'rail';
  const bar = tabs && layout.nav === 'bar';
  const openShot = () => onNavigate({ name: 'shot' });
  // The Shot route, or a drink's, in both layouts: the view at the main pane's full width, over the coach.
  const overlay =
    route.name === 'shot' ? (
      <ShotView awaitingOutcome={awaitingOutcome} />
    ) : route.name === 'drink' ? (
      <DrinkView key={route.drink} kind={route.drink} back={drinkFocus.back} onGoBack={drinkFocus.goBack} />
    ) : null;

  return (
    <Box
      data-testid={TID.appReady}
      sx={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        bgcolor: 'background.default',
        color: 'text.primary',
        pt: 'var(--safe-top, 0px)',
        pr: 'var(--safe-right, 0px)',
        // The tab bar and the rail take their insets themselves, so their colour reaches the edge.
        pb: bar || rail ? 0 : 'var(--safe-bottom, 0px)',
        pl: rail ? 0 : 'var(--safe-left, 0px)',
      }}
    >
      <TopBar phone={phone} fit={topBarFit(layout)} route={route} onNavigate={onNavigate} host={host} view={overlay === null ? null : routeHref(route)} insetLeft={rail} />
      {/* Right under the bar, over the whole width: what keeps the machine from working, while it lasts. */}
      <MachineAlerts liveView={overlay !== null} />
      <EngineWarning />
      {/* Every layout keeps <main> (and the routed screen in it) second in this row, so a rotation never remounts the screen. */}
      <Box sx={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: bar ? 'column' : 'row' }}>
        {rail ? <Tabs route={route} onNavigate={onNavigate} rail /> : null}
        <Box
          component="main"
          sx={{
            flex: '1 1 auto',
            minWidth: 0,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            // Its own stacking context: the guard and the Shot view stay over this pane and
            // only this pane, never over the top bar and its Stop.
            zIndex: 0,
            // Beside the rail, the content (not just its padding) ends above the home indicator.
            mb: rail ? 'var(--safe-bottom, 0px)' : 0,
          }}
        >
          <HeldRunStatus kind={heldShown?.kind ?? null} />
          {heldShown ? (
            <HeldRunAlert
              kind={heldShown.kind}
              onOpen={heldShown.kind === 'shot' ? openShot : drinkFocus.openHeld}
              onDismiss={() => setDismissedRun(heldShown.key)}
            />
          ) : null}
          {/* The held shot's line offers the shot already; dismissed, the strip is the way there. */}
          {phone && route.name === 'coach' && heldShown?.kind !== 'shot' ? (
            <LiveStrip awaitingOutcome={awaitingOutcome} onOpen={openShot} />
          ) : null}
          <Box
            sx={{
              flex: '1 1 auto',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'auto',
              // Whatever the routed screen layers inside itself stays under the overlay and the
              // guard. Isolation, not position: a positioned box here would hold the screen's
              // absolutely placed helpers (its visually hidden labels) and scroll sideways to them.
              isolation: 'isolate',
              // Hidden, not unmounted: the coach keeps its scroll position and its draft under the shot.
              visibility: overlay === null ? 'visible' : 'hidden',
            }}
          >
            {/* The screen lays itself out as the shell does (screenMode.ts): Settings' panes hold while the barista types too. */}
            <ScreenModeContext.Provider value={layout.mode}>{children}</ScreenModeContext.Provider>
          </Box>
          {overlay === null ? null : <Box sx={overlaySx}>{overlay}</Box>}
          <TapGuard until={guardUntil} />
        </Box>
        {bar ? <Tabs route={route} onNavigate={onNavigate} rail={false} /> : null}
      </Box>
      {/* Last: the screensaver, while the machine sleeps, over everything, the top bar included (D223). */}
      <SaverOverlay />
    </Box>
  );
}

export function AppShell(props: AppShellProps) {
  // One reading of Decaid's workflow for the whole shell: the stats card's
  // profile, the Shot view's step and the coach note all show it.
  return (
    <LoadedProfileProvider>
      <Shell {...props} />
    </LoadedProfileProvider>
  );
}
