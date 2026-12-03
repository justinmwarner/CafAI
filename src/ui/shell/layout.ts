/**
 * Which layout the screen gets. A pure function of the viewport, re-read on
 * resize and rotation: every Decent tablet (962x602 and up) and an iPad are
 * tablets; a phone, in either orientation, is a phone. A phone on its side
 * keeps its height for the content: the tabs become a rail.
 */
import { useSyncExternalStore } from 'react';

export type LayoutMode = 'tablet' | 'phone';
export type PhoneNav = 'bar' | 'rail';

export function layoutMode(width: number, height: number): LayoutMode {
  return width >= 800 && height >= 500 ? 'tablet' : 'phone';
}

export function phoneNav(_width: number, height: number): PhoneNav {
  return height < 500 ? 'rail' : 'bar';
}

export interface Layout {
  mode: LayoutMode;
  nav: PhoneNav;
  width: number;
  height: number;
}

/** The layout for a window of this size. */
export function layoutFor(width: number, height: number): Layout {
  return { mode: layoutMode(width, height), nav: phoneNav(width, height), width, height };
}

/**
 * What the top bar shows in words, for its width. The machine's state in
 * words is in the bar at every width (beside the machine row, or on an
 * upright phone a line under it); the rest gives way, least needed first:
 *
 * - Tablet: the places (Coach, Shot, History, Settings) keep their labels
 *   from 1140 px; the machine row its labels, the wordmark its word and Exit
 *   its words from 960 px. So Decent's 962 px tablet, inside Decaid and
 *   mid-shot, keeps the row's words and room for "Pulling a shot", its
 *   places shown as icons; under 960 px (an iPad upright) the row, the
 *   wordmark and Exit are icons too.
 * - Phone on its side: the row's labels from 600 px (844 px has room to
 *   spare); the wordmark's word gives way by itself (AppShell's Brand).
 * - Upright phone: the row's labels from 440 px, which no common phone is, so
 *   icons; the state has a line of its own. From 360 px everything fits;
 *   under it (a 320 px phone) the bar closes up (`tight`): its edges and the
 *   row's gaps narrow, the cup goes, and Decaid settings and Exit are 44 px
 *   like the row's buttons, so nothing scrolls sideways and no target is
 *   smaller than 44 px.
 *
 * Where a control shows its icon alone it still has its name, for a screen
 * reader and in a tooltip on hover and keyboard focus.
 */
export interface TopBarFit {
  /** The tablet's places show their labels. */
  navWords: boolean;
  /** The machine row's buttons show their labels. */
  rowWords: boolean;
  /** The tablet's wordmark shows "CafAI" beside its cup (a phone's gives way by itself). */
  brandWord: boolean;
  /** The tablet's Exit shows "Exit" over where it goes (a phone's is always its icon). */
  exitWords: boolean;
  /** The machine's state goes on a line of its own under the bar, not beside the row. */
  stateBelow: boolean;
  /** An upright phone under 360 px: the bar's edges, gaps and icon buttons close up, and the brand goes. */
  tight: boolean;
}

export const NAV_WORDS_FROM = 1140;
export const TABLET_ROW_WORDS_FROM = 960;
export const RAIL_ROW_WORDS_FROM = 600;
export const UPRIGHT_ROW_WORDS_FROM = 440;
export const UPRIGHT_TIGHT_UNDER = 360;

export function topBarFit({ mode, nav, width }: Pick<Layout, 'mode' | 'nav' | 'width'>): TopBarFit {
  if (mode === 'tablet') {
    const wide = width >= TABLET_ROW_WORDS_FROM;
    return { navWords: width >= NAV_WORDS_FROM, rowWords: wide, brandWord: wide, exitWords: wide, stateBelow: false, tight: false };
  }
  const rail = nav === 'rail';
  return {
    navWords: false,
    rowWords: width >= (rail ? RAIL_ROW_WORDS_FROM : UPRIGHT_ROW_WORDS_FROM),
    brandWord: true,
    exitWords: false,
    stateBelow: !rail,
    tight: !rail && width < UPRIGHT_TIGHT_UNDER,
  };
}

let cached: Layout | null = null;

function read(): Layout {
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (cached && cached.width === width && cached.height === height) return cached;
  cached = layoutFor(width, height);
  return cached;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);
  window.addEventListener('orientationchange', onChange);
  return () => {
    window.removeEventListener('resize', onChange);
    window.removeEventListener('orientationchange', onChange);
  };
}

const SERVER: Layout = { mode: 'tablet', nav: 'bar', width: 962, height: 602 };

/** The layout for the window right now; re-renders only when it changes size. */
export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, read, () => SERVER);
}
