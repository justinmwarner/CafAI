---
name: CafAI
description: "The visual system of CafAI, a chat-first espresso dial-in coach skin for Decent machines: calm, precise and warm, one tint in light or dark, Figtree throughout, tonal layers instead of shadows, and Decent's own shot-graph colours."
colors:
  # The default look: dark mode, Crema tint, from buildPalette('dark', namedTint('crema'))
  # in src/ui/palette.ts. Every tint-driven role is rebuilt for the barista's tint and mode
  # (section 2 has light mode and the other tints). The fixed colours never follow the tint.
  crema-accent: "#d5a776"      # accent: the primary action and the current selection
  on-accent: "#1e1408"         # text and icons on the accent
  accent-wash: "#3a2d1f"       # accentSoft: accent at 16% over surface
  bar-background: "#140e09"    # background: the page, the main pane
  bar-surface: "#1c160f"       # surface: top bar, tab bar, cards (the stats card too), composer, the prompt chips and the open taste words
  bar-raised: "#282018"        # raised: tonal buttons, user bubbles, the coach note
  bar-raised-hover: "#383028"  # ink at 8% over raised: tonal hover, pointer devices only
  ink: "#f4ede6"               # text
  ink-muted: "#b8afa6"         # secondary text, labels, units
  ink-disabled: "#766e66"      # ink at 38% over raised: a disabled tonal button's label
  line: "#2f2924"              # ink at 12% over background: dividers, card borders
  graph-grid: "#26201b"        # ink at 8% over background
  graph-axis: "#b8afa6"        # the plot's axis labels (ink-muted)
  # Fixed: the same hex in every tint (dark-mode values here)
  success: "#6ad895"
  warning: "#eec05b"
  error: "#f47b74"
  on-error: "#1e1311"          # text on a filled error button (Stop in the machine row)
  info: "#65b2f1"
  live: "#f75d59"              # the pulsing live-shot dot
  graph-pressure: "#5ed99e"
  graph-flow: "#65b2f1"
  graph-weight-flow: "#f7a062"
  graph-weight: "#dabfa2"
  graph-pressure-guide: "#35694c"  # graph-pressure at 45% over background (50% light): the shot drawn under another (D180)
  graph-flow-guide: "#385871"      # graph-flow, washed the same way
  graph-guide: "#5e5650"           # ink-muted, washed the same way: the key's swatch for that band
  water-wash: "#26323c"        # waterWash: graph-flow at 22% over background (16% light), the drinks' dial's water
  milk-wash: "#28221d"         # milkWash: ink at 9% over background, the steam dial's milk
typography:
  display:          # the Shot view's pour timer
    fontFamily: Figtree
    fontSize: 2.875rem
    fontWeight: 650
    lineHeight: 1
    letterSpacing: -0.02em
    fontFeature: tabular-nums
  readout-large:    # the Shot view's five readouts
    fontFamily: Figtree
    fontSize: 1.875rem
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: -0.01em
    fontFeature: tabular-nums
  headline:         # MUI h5: the stats card's state line
    fontFamily: Figtree
    fontSize: 1.4375rem
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: -0.01em
  title:            # MUI h6: screen titles, empty-state titles, the bag picker
    fontFamily: Figtree
    fontSize: 1.1875rem
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.005em
  subtitle:         # MUI subtitle1: card titles, questions, graph captions, the profile name
    fontFamily: Figtree
    fontSize: 1.0625rem
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: 0em
  body:             # MUI body1: chat and body text
    fontFamily: Figtree
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-small:       # MUI body2: secondary text, notices, helper text, the coach note
    fontFamily: Figtree
    fontSize: 0.9375rem
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  readout:          # the stats card's readouts
    fontFamily: Figtree
    fontSize: 1.1875rem
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: 0em
    fontFeature: tabular-nums
  metric:           # the numbers on a shot card
    fontFamily: Figtree
    fontSize: 1rem
    fontWeight: 650
    lineHeight: 1.55
    letterSpacing: 0em
    fontFeature: tabular-nums
  label:            # readout and field labels, swatch names; sentence case
    fontFamily: Figtree
    fontSize: 0.8125rem
    fontWeight: 550
    lineHeight: 1.3
    letterSpacing: 0em
  caption:          # small print: "target 98.5", the profile's mark, the Exit button's second line
    fontFamily: Figtree
    fontSize: 0.8125rem
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: 0em
  button:
    fontFamily: Figtree
    fontSize: 1rem
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.005em
  button-small:     # the Mode control's segments, and the words of a shot's rating (at line height 1.2)
    fontFamily: Figtree
    fontSize: 0.9375rem
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.005em
  button-start:     # the machine row where it has the room (Espresso, Steam, Flush, Hot water, Sleep or Wake): icon over label
    fontFamily: Figtree
    fontSize: 0.71875rem
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: 0em
  button-stop:      # Stop in the machine row: the starts' size, at 700
    fontFamily: Figtree
    fontSize: 0.71875rem
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: 0em
  tab-label:        # the phone's tabs
    fontFamily: Figtree
    fontSize: 0.78125rem
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: 0em
  wordmark:         # "CafAI" in the top bar, in the accent; one 24 px line, the cup's height
    fontFamily: Figtree
    fontSize: 1.1875rem
    fontWeight: 750
    lineHeight: 24px
    letterSpacing: 0.005em
  bar-state:        # the machine's state in the top bar ("Heating"), in ink; 15 px on an upright phone's line, at line height 1.4
    fontFamily: Figtree
    fontSize: 1.0625rem
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: 0em
rounded:
  none: 0px                         # the machine alert and the old-engine warning, full bleed
  segment: 10px                     # a segment of the Mode control
  button: 12px                      # theme.shape.borderRadius: buttons, the machine row, fields, composer, Send, user bubbles, alerts
  panel: 14px                       # the Mode control's track, a phone tab
  card: 16px                        # outlined cards (the stats card too), settings sections, the live strip
  note-bubble: 16px 16px 16px 6px   # the coach note; the corner nearest the avatar stays tight
  prompt: 20px                      # the prompt chips above the composer (Stats, Taste words, Need help?), half their 40 px height
  chip: 24px                        # option chips, half their 48 px height
  full: 9999px                      # dots, swatches, the coach avatar, the hue rail and thumb, the phone tab pill
spacing:
  base: 8px            # MUI theme.spacing(1): an sx spacing number n is n x 8 px
  3xs: 2px             # 0.25: the machine row's buttons apart, the places apart below 1280 px
  2xs: 4px             # 0.5: the tablet bar's gaps below 1280 px, the places apart from 1280 px, the composer's padding
  xs: 6px              # 0.75
  sm: 8px              # 1: between buttons, chips and readout columns; the places' sides below 1280 px; Sleep or Wake apart from Hot water (6 px with icons alone), plus the row's 2 px
  sm-md: 10px          # 1.25: between the blocks of the Shot view
  md: 12px             # 1.5: card padding (the stats card's too), the tablet bar's sides, a narrow or short Shot view's sides
  md-lg: 14px          # 1.75: the Shot view's top and bottom, the note bubble's sides
  lg: 16px             # 2: screen padding, settings sections, gaps between sections
  xl: 20px             # 2.5: the wide Shot view's sides
  2xl: 24px            # 3: the sides of Confirm, Send and Save; empty-state padding
  3xl: 32px            # 4: the sides of the large New bag button
  touch-target: 48px   # the floor for anything tappable (the phone's machine row, 44 px, falls short of it)
components:
  button-primary:          # contained: the one main action (Confirm, Use this, Send, Save)
    backgroundColor: "{colors.crema-accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: 6px 24px
    height: 48px
  button-tonal:            # every secondary action (New bag, Export, Exit, Tare, Photo of the bag)
    backgroundColor: "{colors.bar-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: 6px 16px
    height: 48px
  button-tonal-hover:      # only under @media (hover: hover)
    backgroundColor: "{colors.bar-raised-hover}"
    textColor: "{colors.ink}"
  button-tonal-disabled:
    backgroundColor: "{colors.bar-raised}"
    textColor: "{colors.ink-disabled}"
  button-text:             # tertiary, in the accent (Not now, Graph, Keep it; On Visualizer, a link drawn as one)
    textColor: "{colors.crema-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: 6px 16px
    height: 48px
  icon-button-bar:         # Decaid settings in both bars, Exit on a phone and under 960 px: the icon alone, named, its name in a tooltip on hover and focus
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.button}"
    size: 48px
  machine-row-button:      # Espresso, Steam, Flush, Hot water, Sleep or Wake where the bar has the room (topBarFit): a text button, icon over label
    textColor: "{colors.ink}"
    typography: "{typography.button-start}"
    rounded: "{rounded.button}"
    padding: 0px
    width: 54px
    height: 48px
  machine-row-icon:        # the same where it has not (an upright phone, a tablet under 960 px): the icon alone, named, its name in a tooltip on hover and focus
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    size: 44px
  button-stop:             # the running start's own box in the machine row (44x44, the icon alone, on a phone)
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
    typography: "{typography.button-stop}"
    rounded: "{rounded.button}"
    width: 54px
    height: 48px
  top-bar:                 # tablet; gaps 4 px below 1200 px, 8 px from 1200 px
    backgroundColor: "{colors.bar-surface}"
    padding: 0 12px
    height: 56px
  nav-item:                # a place; 16 px sides from 1200 px; below 960 px the icon alone, 48 px wide with 12 px sides
    textColor: "{colors.ink-muted}"
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: 6px 8px
    height: 48px
  nav-item-active:
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.crema-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: 6px 8px
    height: 48px
  top-bar-phone:           # 16 px left plus the left inset beside the rail
    backgroundColor: "{colors.bar-surface}"
    padding: 0 4px 0 16px
    height: 52px
  machine-alert:           # one slim MUI Alert under the top bar, a line below; 14 px text; 48 px tall with buttons
    rounded: "{rounded.none}"
    padding: 0 12px
    height: 40px
  machine-alert-button:    # Connect DE1, Connect scale, Let Decaid stop shots: text buttons in the alert's own text colour, at the strip's end
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: 6px 8px
    height: 48px
  tab-bar:                 # phone upright, plus the bottom safe-area inset
    backgroundColor: "{colors.bar-surface}"
    padding: 6px
    height: 64px
  side-rail:               # phone on its side, plus the left safe-area inset
    backgroundColor: "{colors.bar-surface}"
    padding: 8px 6px
    width: 80px
  tab:                     # 60 px tall in the rail
    textColor: "{colors.ink-muted}"
    typography: "{typography.tab-label}"
    rounded: "{rounded.panel}"
    height: 48px
  tab-active:
    textColor: "{colors.crema-accent}"
    typography: "{typography.tab-label}"
    rounded: "{rounded.panel}"
    height: 48px
  tab-active-pill:         # behind the current tab's icon
    backgroundColor: "{colors.accent-wash}"
    rounded: "{rounded.full}"
    width: 58px            # its 2 px accent ring included
    height: 30px
  shot-view:               # the Shot route on a tablet, and the phone's Shot tab: at most 960 px wide, centred; 12 px sides when narrow or short
    backgroundColor: "{colors.bar-background}"
    padding: 14px 20px
    width: 960px
  bag-header:
    backgroundColor: "{colors.bar-background}"
    padding: 4px 12px
    height: 64px
  card:                    # outlined, with a 1 px line border
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: 12px
  settings-section:
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: 16px
  empty-state-card:
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: 24px
    width: 460px
  bean-card:               # "Which coffee is it?": a new coffee first (Photo of the bag contained, Type the details tonal), then under "Already in Decaid's beans" the library's coffees as plain rows divided by 1 px lines, each with a tonal Use this
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: 12px
  bag-confirm-card:        # "Check the bag's details": a 2 px accent border while open, 1 px line once confirmed
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: 12px
  stats-card:              # the machine at a glance: a live row at the end of the chat, outlined in line
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: 12px
  stats-prompt:            # the Stats chip above the composer: outlined in line, an accent gauge icon, a band to 48 px (Taste words and Need help? share it, their icons ink-muted)
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.prompt}"
    height: 40px
  taste-words:             # the open Taste words: a line of its own above the composer, surface in a line, tabs and 48 px word chips
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: 8px
  ready-in:                # "Ready in about 3 min" at the end of the stats card's state line row
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
  care-line:               # the stats card's line while a step of machine care is due (D188): one link under a 1 px line, the cleaning icon and a chevron in ink-muted
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.button}"
    height: 48px
  next-step:               # the Shot view's Next step, at the end of the coach note's row; on a phone a 48 px square, the icon alone
    backgroundColor: "{colors.bar-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.button}"
    padding: 6px 16px
    height: 48px
  drink-stepper:           # Settings > Drinks (and Sleep and wake's minutes): one outlined field 48 px tall, Less and More filling 30% each at its ends, the value and its unit centred between
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    height: 48px
  readout:
    textColor: "{colors.ink}"
    typography: "{typography.readout}"
  readout-label:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
  readout-large:
    textColor: "{colors.ink}"
    typography: "{typography.readout-large}"
  shot-timer:
    textColor: "{colors.ink}"
    typography: "{typography.display}"
  live-dot:
    backgroundColor: "{colors.live}"
    rounded: "{rounded.full}"
    size: 9px
  connection-dot:          # filled when connected; a hollow 2 px ring when not
    backgroundColor: "{colors.success}"
    rounded: "{rounded.full}"
    size: 8px
  coach-note-bubble:
    backgroundColor: "{colors.bar-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.body-small}"
    rounded: "{rounded.note-bubble}"
    padding: 8.8px 14px
    width: 520px
  coach-note-avatar:
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.crema-accent}"
    rounded: "{rounded.full}"
    size: 34px
  live-strip:              # phone, top of the Coach tab while a shot is live
    backgroundColor: "{colors.accent-wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: 0 10px 0 14px
    height: 64px
  chat-lane:
    width: 680px
  user-bubble:
    backgroundColor: "{colors.bar-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: 8px 12px
  composer:
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: 4px
    width: 760px
  composer-send:
    backgroundColor: "{colors.crema-accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.button}"
    size: 48px
  chip-option:             # outlined at rest
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.chip}"
    padding: 0 18px
    height: 48px
  chip-option-chosen:
    backgroundColor: "{colors.crema-accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body}"
    rounded: "{rounded.chip}"
    padding: 0 18px
    height: 48px
  text-field:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    height: 48px
  mode-control:            # the Mode control's track; a shot card's rating in words draws the same track and segments (D126), and a wake time's days theirs, closer set (D159)
    backgroundColor: "{colors.bar-raised}"
    rounded: "{rounded.panel}"
    padding: 4px
  mode-segment:
    textColor: "{colors.ink-muted}"
    typography: "{typography.button-small}"
    rounded: "{rounded.segment}"
    height: 48px
  mode-segment-selected:
    backgroundColor: "{colors.bar-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button-small}"
    rounded: "{rounded.segment}"
    height: 48px
  tint-swatch:             # a 9 px ring of the tint's accent around its background
    rounded: "{rounded.full}"
    size: 48px
  hue-rail:
    rounded: "{rounded.full}"
    height: 30px
  hue-thumb:               # the accent inside a 4 px white ring
    backgroundColor: "{colors.crema-accent}"
    rounded: "{rounded.full}"
    size: 36px
---

## 1. Overview: The Barista's Instrument

> **As built** on branch `feat/ux-modes-theme`, 8 October 2026: all three UX stages (palette, theme and Figtree; Appearance; layouts and shot focus), the fixes from their fresh-eyes check, and "chat first, the machine on demand" (no machine column; the machine row in the top bar; the stats card in the chat; the phone's Shot tab). The sources of truth are `src/ui/palette.ts`, `src/ui/color.ts`, `src/ui/theme.ts` and the components under `src/ui/`; the why is in the specs (`docs/superpowers/specs/2026-10-07-ux-modes-and-theme-design.md` and `docs/superpowers/specs/2026-10-08-chat-first-machine-design.md`) and DECISIONS.md D80 to D92. Where a spec and the code differ, this file follows the code and says so. Since then, on branch `feat/decaid-alignment` (9 and 10 October 2026): the machine alert's buttons (Connect DE1, Connect scale, Let Decaid stop shots), Heating and the countdown on the stats card, Next step in the Shot view, Settings' key switch, drink settings and About lines, and the intake: the bean card that opens a new bag ("Which coffee is it?") and the chat's start on it, the bag photo's confirm card, and On Visualizer on shot cards and in History (`docs/superpowers/specs/2026-10-09-decaid-alignment-design.md`, DECISIONS.md D93 onward). Then, on 11 October 2026, the owner's list (DECISIONS.md D123 to D127): the tints named for coffee, the drink settings laid out by drink, Add a grinder and the coach's grinder card, the shot card's rating in words, and Taste words and Need help? above the composer. Then the drinks' views (13 October 2026, D146-D150), Settings > Machine care with its cleaning guide (15 October 2026, D152-D155), Settings > Sleep and wake (15 October 2026, D157-D160), and, the same day, TDS and EY on the shot card (D162-D170), °F (D171-D177), the overlaid shot curves, the shot a card asks about drawn faintly under it (D178-D182), and machine care's reminders (D183-D191). Then, on 24 October 2026, Settings regrouped (D232-D236; `docs/superpowers/specs/2026-10-24-settings-layout-design.md`): its own list of seven groups beside the group chosen on a tablet, the list and then a group's page on a phone, each group at its own address, everything applying as it changes, and each drink in one card.

**Creative North Star: The Barista's Instrument.** CafAI is a chat-first AI espresso dial-in coach that runs as a web skin inside Decaid, the Decent Espresso app: on the tablet mounted on a DE1 (962x602 CSS px and up, in a WebView as old as Chromium 91) and in phone browsers. The barista reads it from a step back, often with wet hands and a cup in the other, in morning daylight or evening lamplight. It should feel like a good espresso scale or a well-made grinder: calm, precise, warm, and quiet until it matters.

An instrument earns trust by being legible and by holding still. CafAI draws with tone instead of outlines and shadows (three layers of one tinted neutral), keeps its one accent for the thing to press, prints big tabular numbers, and plots a shot the way Decent's own charts do (pressure green, flow blue). Between shots the chat comes first: no graph and no dashboard on load, only a live card of the machine at the end of the chat, there until the chat moves on, and back with one tap on Stats. When a shot starts, the shot comes first: the screen under the top bar becomes the graph, the start that runs turns into Stop in its place, under the thumb that tapped it, nothing moves, and the coach says only that it is watching. Every change to the machine is written in plain words and waits for the barista's tap, and there is always a way out to Decaid.

It rejects the SaaS dashboard (metric tiles, sidebars full of charts, enterprise chrome), glassy gradients, glassmorphism and glow used as decoration, and the cartoon coffee shop (mascots, latte-art clip art, novelty fonts). It also rejects anything that needs a squint or a fingertip: small type, thin tap targets, hover-only controls.

### Two layouts

The layout is a pure function of the viewport (`src/ui/shell/layout.ts`), read again on every resize and rotation.

- **Tablet**, at least 800 px wide and 500 px tall (every Decent tablet: 962x602, 1007x602, 1140x712; iPads either way up, except an iPad mini upright). A 56 px top bar carries the navigation (Coach · Shot · History · Settings), the machine's state in words ("Heating", "Ready"), the **machine row** (Espresso, Steam, Flush, Hot water, the one that runs turning into Stop, and set apart at its end Sleep, which is Wake while the machine sleeps) and the ways out. Under it the **main pane** holds the routed screen at the window's full width: there is no machine column. When a shot starts, the main pane becomes the big graph (the Shot view) by itself, and the top bar, Stop included, stays exactly where it was. Steam, hot water and flush do the same with a view of their own (D146).
- **Phone**, anything smaller. One screen at a time under a 52 px top bar that carries the machine row (its words on its side, its icons alone upright), the machine's state in words (upright, on a 28 px line of its own under the row) and the ways out, with tabs **Coach · Shot · History · Settings** along the bottom, or as a side rail when the phone lies on its side (under 500 px tall). The Shot tab is the tablet's Shot view, laid out for the phone's width or height.

In both, the machine's readings are a live **stats card** at the end of the chat (Stats above the composer brings it back; before there is a chat, with no key or no bag yet, it sits under the coach screen's setup card), and its problems show in one slim alert under the top bar. The page never scrolls (each region scrolls inside itself), there are no edge gestures (an Android edge swipe leaves the skin), safe-area insets reach the layout only through the `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` CSS variables, and Exit and Decaid settings are on every screen. The route `#/shot` is the Shot view in both layouts, so crossing the breakpoint keeps the screen.

### Key Characteristics

- One tint, in light or dark, drives every neutral and the accent: seven named tints plus a hue slider. The colours that carry meaning (success, warning, error, info, the live dot, the graph series) never follow it.
- Colours are designed in OKLCH and shipped as plain hex, because the Chromium 91 WebView understands neither `oklch()` nor `color-mix()`.
- Contrast is enforced by a unit test across every named tint and every hue 0-359, in both modes.
- Tonal layering (background, surface, raised) with 1 px tinted lines; no shadows at rest.
- Figtree everywhere, sentence case, tabular figures for anything that changes live.
- Chat first: no graph and no machine panel on load. The machine's numbers are a live card in the chat, the four starts and Sleep are a row in the top bar beside the machine's state in words, and the graph is one tap away under Shot.
- Words wherever they fit: the top bar gives way least needed first (the places' labels under 1140 px, the row's, the wordmark's and Exit's under 960 px), and an icon alone keeps its name for screen readers and in a tooltip on hover and keyboard focus.
- 48 px minimum touch targets (the 44 px icons of an upright phone's machine row fall short); controls disable in place instead of disappearing, except where the machine row trades its starts for Stop or Wake.
- The accent marks the primary action and the current selection.
- The shot graph is Decent's: bar and ml/s on one 0-12 axis, pressure on top, the tint never on the plot.
- Motion is short (150 to 250 ms), eased out, never bouncy, and still under reduced motion.

## 2. Colors: The Tinted Bar

One tint colours the whole bar. A tint is three numbers: an OKLCH hue, the accent's chroma, and the neutral chroma (how far the backgrounds, text and lines lean toward that hue). `buildPalette(mode, tint)` in `src/ui/palette.ts` turns a tint and a mode into every colour the app draws. `src/ui/color.ts` converts OKLCH to sRGB hex in TypeScript; a colour outside sRGB keeps its lightness and hue and loses chroma until it fits, so a strong accent at an awkward hue gets duller, never lighter or darker, and the contrast tuning holds. `createCafaiTheme(palette)` in `src/ui/theme.ts` maps the palette onto MUI, and components read colours only through the theme.

The default look is **dark Crema**: the frontmatter tokens are its values. The tables below add light mode and the other tints.

### Roles

| Token | palette.ts | Read it as (MUI sx) | Dark Crema | Light Crema | Used for |
|---|---|---|---|---|---|
| bar-background | background | `background.default` | #140e09 | #faf6f2 | the page, the main pane |
| bar-surface | surface | `background.paper` | #1c160f | #fffdfb | top bar, tab bar, cards (the stats card too), composer, the prompt chips and the open taste words, the chosen Mode segment and the chosen word of a shot's rating |
| bar-raised | raised | `cafai.raised` | #282018 | #f2ece5 | tonal buttons, user bubbles, the coach note, the Mode track and the rating's track |
| bar-raised-hover | (theme.ts) | tonal variant only | #383028 | #e6e0d8 | a tonal button under a pointer (ink at 8% over raised dark, 6% light) |
| ink | ink | `text.primary` | #f4ede6 | #261d14 | text, values |
| ink-muted | inkMuted | `text.secondary` | #b8afa6 | #66584a | labels, units, helper text, inactive nav, axis labels |
| ink-disabled | (theme.ts) | tonal variant only | #766e66 | #a49d96 | a disabled tonal button's label (ink at 38% over raised) |
| line | line | `divider` | #2f2924 | #dcd8d3 | dividers, card borders, bar edges |
| crema-accent | accent | `primary.main` | #d5a776 | #835928 | primary actions and the current selection |
| accent-wash | accentSoft | `cafai.accentSoft` | #3a2d1f | #f0e9e2 | behind the current nav item and tab icon, the live strip, the coach's avatar |
| countdown-wash | countdownWash | `cafai.countdownWash` | #443627 | #e2d7cb | Go back's countdown, draining over the tonal button (D221): the accent at 16% over raised in dark, 14% in light, where accent-wash would not show |
| on-accent | onAccent | `primary.contrastText` | #1e1408 | #fefbf8 | text and icons on the accent |
| graph-grid | graph.grid | `cafai.graph.grid` | #26201b | #e9e5e0 | the plot's grid lines |
| graph-axis | graph.axis | `cafai.graph.axis` | #b8afa6 | #66584a | the plot's axis labels (ink-muted) |
| graph-pressure-guide | graph.pressureGuide | `cafai.graph.pressureGuide` | #35694c | #7dbfa5 | the pressure band of the shot drawn under another (D180) |
| graph-flow-guide | graph.flowGuide | `cafai.graph.flowGuide` | #385871 | #7db1d6 | the flow band of the shot drawn under another |
| graph-guide | graph.guide | `cafai.graph.guide` | #5e5650 | #b0a79e | the key's swatch for that band, on the card and over the Shot view's plot |
| water-wash | waterWash | `cafai.waterWash` | #26323c | #d2e0e9 | the water inside the steam, hot water and flush dial (D149) |
| milk-wash | milkWash | `cafai.milkWash` | #28221d | #e7e2de | the milk inside the steam dial |
| scene-* | scene.* | `cafai.scene.*` | (below) | | the drinks' scenes inside the dial (D220) |

The drinks' scenes (D220) take `palette.scene`, one set per mode and the same in every tint, as the fixed colours below: the warmth ramp the ring takes (`warmCold` #c9e2f2 to `warmHot` #f5c38d in dark, #2c5d7e to #b05925 in light), the milk, foam, steam, steel, the whirlpool's milk, crema and the rosetta's milk, water, the cup from above, the flush's water and the shower screen, set in OKLCH in `SCENE` (`palette.ts`) and mixed in OKLab as a run goes. A fill that sits under the dial's figures keeps ink 7:1 and ink-muted 4.5:1 on it, and the warmth ramp 3:1 on the page, in every tint (`palette.test.ts`).

`crema-accent` is simply "the accent" in the default tint; in Matcha it is Matcha's accent. MUI's `secondary` is set to ink-muted only so that nothing falls back to MUI's purple: CafAI has no secondary colour.

### Fixed colours

The same in every tint (`palette.test.ts` asserts it). OKLCH lightness, chroma and hue, then the hex.

| Token | Read it as | Dark (L, C, h) | Dark | Light (L, C, h) | Light | Used for |
|---|---|---|---|---|---|---|
| success | `success.main` | 0.80, 0.14, 155 | #6ad895 | 0.50, 0.13, 155 | #007742 | connection dots, "This bag", a saved change, the active version |
| warning | `warning.main` | 0.83, 0.13, 85 | #eec05b | 0.52, 0.12, 75 | #8d5e00 | low water, "not confirmed", possible channeling, a care step that is due |
| error | `error.main` | 0.72, 0.15, 25 | #f47b74 | 0.53, 0.18, 25 | #be2e31 | Stop in the machine row, failures, Forget key |
| on-error | `error.contrastText` | 0.20, 0.02, 25 | #1e1311 | 0.99, 0.005, 25 | #fffbfa | text on a filled error button |
| info | `info.main` | 0.74, 0.12, 245 | #65b2f1 | 0.52, 0.15, 250 | #006bb9 | MUI info alerts (an info notice in the chat is drawn in ink-muted) |
| live | `cafai.live` | 0.68, 0.19, 25 | #f75d59 | 0.58, 0.20, 25 | #d73337 | the pulsing live-shot dot |
| graph-pressure | `cafai.graph.pressure` | 0.80, 0.14, 160 | #5ed99e | 0.55, 0.14, 160 | #008758 | pressure (bar) and its target |
| graph-flow | `cafai.graph.flow` | 0.74, 0.12, 245 | #65b2f1 | 0.52, 0.15, 250 | #006bb9 | flow (ml/s) and its target |
| graph-weight-flow | `cafai.graph.weightFlow` | 0.78, 0.13, 55 | #f7a062 | 0.62, 0.15, 55 | #c9690c | weight flow (g/s) |
| graph-weight | `cafai.graph.weight` | 0.82, 0.05, 70 | #dabfa2 | 0.55, 0.06, 65 | #8a6a4c | cup weight (g) and its right-hand axis |

The spec started light-mode success at 0.55, 0.14 and warning at 0.60, 0.13; both failed the contrast sweep and became 0.50, 0.13 and 0.52, 0.12 (D80). The mockups still show the older, brighter light-mode success and warning.

### How the tinted roles are built

`n` is the tint's neutral chroma, `c` its accent chroma; every role takes the tint's hue. "X at p% over Y" is computed to an opaque hex by `blend()`: nothing in the palette is translucent.

| Role | Dark (L, C) | Light (L, C) |
|---|---|---|
| background | 0.17, n | 0.975, 0.5n |
| surface | 0.205, 1.15n | 0.995, 0.25n |
| raised | 0.25, 1.3n | 0.945, 0.8n |
| ink | 0.95, 0.9n | 0.24, 1.5n |
| inkMuted | 0.76, 1.2n | 0.47, 2n |
| line | ink at 12% over background | ink at 14% over background |
| accent | 0.76, c (Tamper 0.88) | 0.50, c (Tamper 0.36) |
| accentSoft | accent at 16% over surface | accent at 12% over surface |
| onAccent | 0.20, 2n | 0.99, 0.005 |
| graph grid | ink at 8% over background | ink at 8% over background |
| graph pressure and flow guides | the series at 45% over background | the series at 50% over background |
| graph guide (the key's swatch) | inkMuted at 45% over background | inkMuted at 50% over background |
| waterWash | graph-flow at 22% over background | graph-flow at 16% over background |
| milkWash | ink at 9% over background | ink at 9% over background |

The drinks' dial sets its number in ink and its "of" line in ink-muted over the water and the milk, so the sweep checks ink at 7:1 and ink-muted at 4.5:1 on both (the closest, 4.95:1, is ink-muted on the water in light mode at hue 152).

### The tints

The order is the order of the Appearance settings.

| Id | Name | Hue | Accent chroma | Neutral chroma | Accent, dark | Accent, light | Background, dark | Background, light |
|---|---|---|---|---|---|---|---|---|
| crema | Crema (default) | 68 | 0.085 | 0.014 | #d5a776 | #835928 | #140e09 | #faf6f2 |
| matcha | Matcha | 138 | 0.11 | 0.014 | #8ec27d | #417230 | #0c110b | #f4f8f3 |
| cold-brew | Cold Brew | 200 | 0.09 | 0.014 | #64c3c8 | #007176 | #081112 | #f2f8f9 |
| blueberry | Blueberry | 265 | 0.12 | 0.016 | #8caffe | #4160a7 | #0c0f17 | #f4f7fc |
| plum | Plum | 320 | 0.11 | 0.014 | #d09add | #7e4d8a | #120d13 | #f9f5fa |
| cherry | Cherry | 22 | 0.13 | 0.014 | #f98e8b | #a03f40 | #150d0d | #fbf5f5 |
| tamper | Tamper | 250 | 0.025 | 0.006 | #ccd9e8 | #333e4a | #0d1012 | #f5f7f9 |
| (custom) | Custom | 0-359 | 0.11 | 0.014 | from the slider | | | |

**Tamper** is nearly grey, so at the usual accent lightness its accent would read like muted text. It takes its own accent lightness, 0.88 in dark and 0.36 in light (`accentLightness` in palette.ts), so its buttons and selection still stand apart. **Custom** is any whole degree from the hue slider (rounded and wrapped into 0-359), with accent chroma 0.11 and neutral chroma 0.014.

The appearance is a setting, `{ mode: 'dark' | 'light' | 'auto', tint: <id> | { hue } }`, default dark Crema (D82). It is saved, mirrored to Decaid and exported with the other settings. Auto follows `prefers-color-scheme` and shows light wherever the WebView never reports dark. Themes are built once per mode and tint, so switching back costs nothing, and the last resolved background, surface, ink, muted, line and accent are kept in localStorage (`cafai.appearance.boot`) so the "Starting CafAI…" screen and the watchdog page in `index.html` open in the barista's colours. The page is in the look from its first frame: `index.html`'s head paints the default look (dark Crema, background #140e09, ink #f4ede6) and an ES5 script swaps in the cached background and ink, with a colour scheme to match, before the bundle runs, so a dark CafAI never opens on white. Once the app renders, the theme's CssBaseline sets the page's own background, so the boot colours never outlive a change of look.

### The One Tint Rule

Every neutral and the accent come from the tint; nothing is picked by eye. A component never writes a hex: it reads the theme (`primary.main`, `background.default`, `background.paper`, `text.primary`, `text.secondary`, `divider`, `cafai.raised`, `cafai.accentSoft`, `cafai.live`, `cafai.graph.*`). The neutrals are never plain grey: they carry the tint's neutral chroma, so a Matcha CafAI has green-black backgrounds and green-white text. A new colour is a new role in `buildPalette`, with its pairs added to the contrast sweep. Apart from the default look and the boot pages' fallbacks in `index.html`, the only literal colours are the hue slider thumb's white ring and two small black shadows (section 4).

### The Accent Is For Action Rule

The accent marks the primary action of a screen or region (a contained button: Confirm, Use this, Send, Save) and the current selection (the current nav item and tab, a chosen chip, the chosen starting profile's border, the pending change's border, the hue thumb, the focus ring). Text buttons that act take it too (Not now, Graph). Beyond that it appears only as a few small marks of CafAI itself: the wordmark, the coach's avatar, the cup on a shot card, the hand on a by-hand step, the gauge on the Stats chip, the medium-confidence chip on a starting profile, and the one large icon of an empty state. The machine row has no accent: its starts are ink, and the one coloured button there is Stop, in the error colour. It is never a heading colour, never a background for decoration, never on the plot, and there is no second accent.

### The Graph Keeps Its Colours Rule

The shot graph follows Decent's convention whatever the tint: pressure green, flow blue, weight flow orange, cup weight tan. The accent never draws a series, even when a custom hue's accent and the flow line share a hue. The shot drawn under another (D180) keeps the same hues, washed toward the page: the tint reaches it only through the page it is washed toward. The same fixed-hue idea holds for success, warning, error, info and the live dot: meaning never changes colour with the tint.

### The Contrast Is Tested Rule

`src/ui/palette.test.ts` builds the palette for every named tint and every custom hue 0-359, in both modes (734 palettes), and fails on any pair the UI draws that falls below its minimum. The worst cases measured across the sweep:

| Pair | Minimum | Worst, dark | Worst, light |
|---|---|---|---|
| ink on background, surface, raised | 7:1 | 13.69 | 13.86 |
| ink-muted on background, surface, raised | 4.5:1 | 7.38 | 5.72 |
| accent on background and surface (nav labels, links, text buttons) | 4.5:1 | 7.94 | 5.26 |
| accent on accent-wash (the current nav item's label) | 4.5:1 | 5.95 | 4.70 |
| on-accent on accent (filled buttons, chosen chips) | 4.5:1 | 8.02 | 5.50 |
| success, warning, error, info on background and surface | 4.5:1 | 6.71 | 5.11 |
| on-error on error (Stop while running) | 4.5:1 | 6.86 | 5.64 |
| chip outlines: status colours and the accent on background and surface | 3:1 | 6.71 | 5.11 |
| each graph series on background and surface | 3:1 | 7.77 | 3.53 |
| the shot under: its bands and its key's swatch on background and surface (faint by design, D180) | 1.9:1 | 2.38 | 1.97 |
| this shot's pressure and flow over their own bands | 2:1 | 3.22 | 2.13 |
| this shot's lines crossing the other bands (weight flow along the flow band; they differ in hue too) | 1.6:1 | 2.74 | 1.65 |

Some pairs the UI draws are not in the sweep. Ink and ink-muted on the accent wash (the live strip's title and numbers) measure 10.54 and 5.49:1 at worst and pass. Status colours on raised (the tonal "Forget key" button in Settings, `variant="tonal" color="error"`) are in the sweep: light-mode error was darkened from lightness 0.55 to 0.53 so it passes there too (4.90:1 at worst; 5.97:1 in dark). Colours MUI derives itself (the text of its Alerts, disabled controls) are outside the sweep. Opacity hides a colour from the sweep too, so CafAI never dims content with it: what is set aside (the starting profiles not picked, an undone version, a closed question's other answers) and every placeholder is drawn in ink-muted at full opacity, which its row covers; only a control disabled for the moment keeps MUI's faded look. Faded with opacity, the set-aside cards and chips measured 2.3 to 3.7:1 in light mode; in ink-muted they measure 6.4:1 and up in light Crema.

### The Hex Only Rule

Chromium 91 has no `oklch()`, no `color-mix()`, no relative colour syntax and no container queries. Every colour reaches CSS as `#rrggbb`, MUI runs without `cssVariables` (its CSS-variable mode can emit `color-mix()`), and the one place that needs many hues, the hue slider's rail, is 13 hex stops computed by `oklch()` in TypeScript. Translucency, where MUI adds it (hover and disabled states, ripples), arrives as `rgba()`.

### The Words Beside The Colour Rule

Colour is never the only signal. Connection dots sit beside "DE1" or "No machine" (a screen reader hears "DE1 connected"), the profile mark says "This bag" or "not confirmed", Stop says "Stop" (by name on a phone), every graph series has a label and a value, the shot drawn under another is named in its key ("Previous shot"), and states are written in words ("Ready", "Pulling a shot: pour", "Can't reach Decaid. Trying again…").

## 3. Typography: Read From a Step Back

**Figtree** sets every word: the variable font (weights 300 to 900) from `@fontsource-variable/figtree`, latin subset only, upright and italic (the chat renders `*emphasis*` in the true italic), about 20 KB per face, bundled and offline with `font-display: swap` (`src/ui/fonts.css`). Figtree's latin subset has ↑ and ↓ but not → or ←, so **CafAI Symbols**, Roboto's symbols subset at 400, 500 and 700 under a family name of its own (`src/ui/fonts-symbols.css`, unicode-range U+2190, U+2192, U+2194-2199), comes next in the stack and is fetched only when such a glyph is on screen ("18.0 g → 40.4 g", "Dose → yield"). The stack is `FONT_FAMILY` in `theme.ts`:

```
"Figtree", "CafAI Symbols", system-ui, "Helvetica", "Arial", sans-serif
```

Buttons, inputs, selects and textareas inherit it (`font-family: inherit` in CssBaseline): a browser gives form controls a typeface of their own, and x-chat's unread count on its scroll-to-newest button came out in Arial.

Use the theme's variants rather than setting sizes by hand. Because Figtree is variable, CafAI uses the in-between weights: 400 for reading, 550 for labels and quiet emphasis, 600 for buttons and strong words, 650 for numbers and headings, 700 for titles and Stop, 750 for the wordmark.

### The scale

Fixed rem sizes (product register), about 1.125 to 1.2 between steps. "Tabular" means `font-variant-numeric: tabular-nums`.

| Token | MUI variant | Size | Weight | Line height | Tracking | Figures | Use |
|---|---|---|---|---|---|---|---|
| display | `display` | 2.875rem (46 px) | 650 | 1 | -0.02em | tabular | the Shot view's pour timer (2.125rem, 34 px, on a phone: a Shot view under 600 px wide or 440 px tall) |
| readout-large | `readoutLarge` | 1.875rem (30 px) | 650 | 1.1 | -0.01em | tabular | the Shot view's five readouts (1.5rem, 24 px, on a phone, and on a tablet window under 900 px wide) |
| (unused) | `h4` | 1.75rem | 650 | 1.2 | -0.015em | | defined, not used |
| headline | `h5` | 1.4375rem (23 px) | 650 | 1.2 | -0.01em | | the stats card's state line ("Ready", "Pulling a shot: pour") |
| bar state | (sx) | 1.0625rem (17 px) | 650 | 1.25 | 0 | | the machine's state in the top bar ("Heating", "Ready"), in ink; 0.9375rem (15 px) at line height 1.4 on an upright phone's line. Its countdown, "Ready in about 3 min", is `label` in ink-muted, tabular |
| title | `h6` | 1.1875rem (19 px) | 700 | 1.3 | -0.005em | | screen titles, empty-state titles; the bag picker is set to match |
| subtitle | `subtitle1` | 1.0625rem (17 px) | 650 | 1.35 | 0 | | card titles (set to 700; the stats card's "Machine" too), names and questions (set to 600), graph captions, the profile name |
| (live strip) | `subtitle2` | 0.9375rem (15 px) | 600 | 1.4 | 0 | | the live strip's "Live shot" (set to 700), a group's name in Settings' list, a drink card's "On screen" |
| body | `body1` | 1rem (16 px) | 400 | 1.55 | 0 | | chat text (1.5 in the chat), change lines, body copy |
| body-small | `body2` | 0.9375rem (15 px) | 400 | 1.5 | 0 | | secondary text, notices, helper text, the coach's note |
| readout | `readout` | 1.1875rem (19 px) | 650 | 1.2 | 0 | tabular | the stats card's readouts |
| metric | `body1` at 650 | 1rem | 650 | 1.55 | 0 | tabular | the numbers on a shot card |
| label | `label` | 0.8125rem (13 px) | 550 | 1.3 | 0 | | readout and field labels, swatch names, the profile line's label, the stats card's "DE1" and "Scale" and its "Ready in about 3 min" |
| caption | `caption` | 0.8125rem (13 px) | 400 | 1.35 | 0 | | "target 98.5", the profile's mark, the Exit button's "to Decaid" |
| button | `button` | 1rem (16 px) | 600 | 1.25 | 0.005em | | every button (the machine row's labels 0.71875rem, 11.5 px, at line height 1.15 with no tracking, Stop's at 700) |
| wordmark | (sx) | 1.1875rem (19 px) | 750 | 24 px | 0.005em | | "CafAI" in the top bar, in the accent |

`overline` is kept for any stray use but set like `label`, in sentence case. Headings `h1` to `h3` get `text-wrap: balance` (Chromium 91 ignores it, harmlessly).

### Case and words

- **Sentence case everywhere**: "Group", not "GROUP"; "Hot water", "New bag", "Decaid settings". Buttons, tabs and toggles have `textTransform: none`; there is no uppercase overline or eyebrow.
- **The middle dot joins facts**: "v4 · Blooming Espresso", "Pour · step 3 of 3", "60.6 s · 18.0 g → 40.4 g · 1:2.2 · peak 5.4 bar", the nav's "Coach · Shot · History · Settings".
- **Short names where room is short**: the stats card's links say "DE1" and "Scale" (a screen reader hears "connected" after them), and the machine row's labels are one or two words ("Hot water").
- **The arrow shows a change**: "18.0 g → 40.4 g" (the glyph, from CafAI Symbols); the change card draws an arrow icon instead.
- **Work in progress ends in an ellipsis**: "Thinking…", "Loading v5 onto the machine…", "loading…".
- **No em dashes in copy**, and plain words for states: "Ready", "Not connected", "Can't reach Decaid. Trying again…", "Not applied. Nothing changed on the machine."

### Numbers

- Anything that changes live is set in tabular figures: the timer, the readouts, the legend values, the shot card's metrics, the live strip, the pour time in the navigation.
- One decimal for live readings ("5.0 bar", "42.0 s", "97.7 °C"), whole numbers where a decimal is noise ("148 °C" steam, "31 mm" water). The running pour time is in tenths wherever it shows, the phone's Shot tab included.
- A space always separates the number and its unit. In the stats card the unit is set smaller and quieter: 0.68em, weight 550, ink-muted. In the Shot view's readouts and the timer, the number and the unit are one string at one size, because the paint loop rewrites it every frame; the mockups and the spec's "units at about 0.6em" show them smaller there, and the code does not (yet). The Shot view's weight target, "of 50", is 0.5em, weight 550, ink-muted, on a phone too.
- A reading the machine has not given shows a dash, never a 0 and never a unit alone; legend values stay blank until there is a shot, and before any shot the timers show the dash (`DASH` in `format.ts`), not "0.0 s".
- **°F** (D171-D177): with Settings > Display > Units > Temperatures on °F, every temperature reads in °F at the precision it has in °C ("198.3 °F" for the group and "target 198.5", "298 °F" for steam and "set 302"), and a change of temperature converts without the 32 ("+1.8 °F"). Decaid's values, CafAI's change lines and the coach's words are kept as they came; the conversion happens where they show (`inTemperatureUnit` in `src/coach/temperature.ts`).

### Line length and small print

The chat lane is capped at 680 px (about 70 characters at 16 px) and the composer at 760 px, both centred in a wide pane; the prompt row (Stats, and while the taste question is open Taste words and Need help?) shares the composer's lane. Other measures: the Shot view 960 px, a Settings group's single column 760 px (its list 280 px, 300 px from a 1200 px window), the Care screen's video column 360 px, the coach's note 520 px, a notice with a progress bar 480 px, an empty-state card 460 px. The floor for text is 13 px (`label`, `caption`); only the plot's axis numbers (12 px), the phone's tab labels (12.5 px) and the machine row's labels (11.5 px) go below it.

## 4. Elevation: Tone, Not Shadow

CafAI is flat and tonal. Depth comes from three layers of the tinted neutral and from 1 px lines, never from shadows.

| Layer | Dark L | Light L | Holds |
|---|---|---|---|
| background | 0.17 | 0.975 | the page, the main pane, the Shot view, the bag header |
| surface | 0.205 | 0.995 | the bars, cards (the stats card too), settings sections, the composer, the prompt chips and the open taste words |
| raised | 0.25 | 0.945 | tonal buttons, user bubbles, the coach's note, the Mode track and the rating's track |

In dark mode each layer is a step lighter than the one under it. In light mode the surface is the lightest (cards read as paper on the page) and raised is a step darker than the page, so a tonal fill reads as pressed in, not lifted.

- **Lines**: a 1 px `line` border on every card and along the edges of regions (under the top bar and under the machine alert, right of the phone's rail, under the bag header and the History header, above the phone's tab bar). In the tablet's top bar a 1x30 px hairline in `line` parts the machine row from Decaid settings and Exit. Emphasis is a full border, never a stripe: 2 px in the accent for the pending change and the chosen starting profile, 1 px in success for the version on the machine in History.
- **No shadows at rest.** Buttons have `disableElevation`; outlined Paper is the card; `MuiPaper` sets `backgroundImage: none`, so MUI's dark-mode elevation overlays never grey the tinted surfaces. The few shadows that exist are small and functional: the chosen Mode segment and the chosen word of a shot's rating (`0 1px 2px` black at 35% in dark, 14% in light), the hue slider's thumb (`0 1px 4px` black at 50%, so it reads over any hue, plus a 10 px accent halo at 24% while dragged), x-chat's scroll-to-newest button (surface, 1 px line, MUI shadow 2) when the barista has scrolled up, and MUI's own shadow on the app's dialogs.
- **The one ring**: the chosen tint swatch gets a 3 px gap in the surface colour and then a 2.5 px ring in ink (not the accent, so it reads around every swatch colour). Nothing else wears a ring at rest.
- **Focus rings for the keyboard only**: the theme's `focusVisible` draws a 2 px solid accent outline 2 px outside the control, on `:focus-visible` only, so touch users never see it. The composer is the one exception: x-chat gives it an accent border and a 1 px accent ring on `:focus-within`, which shows on touch too and marks the typing state. Tap highlights are transparent, and a long press on a button neither selects its label nor opens a callout.
- **Layering in the main pane**: on the shot route (a tablet's Shot, a phone's Shot tab) the Shot view sits over the coach, which stays mounted (hidden) underneath. The 350 ms tap guard after an automatic switch is a transparent sheet over the main pane only, never a visible scrim; the main pane is its own stacking context, so neither the guard nor the Shot view ever reaches the top bar (or a phone's tabs).

## 5. Components: Controls That Keep Their Place

Everything here is MUI 9 with CafAI's theme, plus x-chat for the thread and uPlot for the graph. Icons are Material Icons, the Rounded set in the shell, the machine row and the stats card.

### Buttons

| Kind | MUI | Fill and text | Height | Used for |
|---|---|---|---|---|
| Primary | `variant="contained"` | accent, on-accent | 48 px | the one main action of a region or card: Confirm (a change, a bag photo's details), Use this (a starting profile, a coffee on the bean card), Send, Save key (and Save for the bridge's address and code), Open Settings, Add to Decaid (the coach's grinder card, the Add a grinder dialog), Got it (How to taste), Yes, share and OK (usage sharing's card and notice), the pause card's Open Settings (D240); the empty state's New bag (`size="large"`, 56 px) |
| Tonal | `variant="tonal"` | raised, ink; hover ink at 8% over raised | 48 px | every secondary action: the stats card's Tare, New bag in the bag header, Export, Import, Exit on a tablet, the Shot view's Next step, the bean card's Photo of the bag, the Log's Open log and Pause, Settings' Export (Your data), What's new and Report a problem (a link drawn as one, the "opens elsewhere" icon after its label) |
| Tonal, coloured | `variant="tonal" color="error"` (also `warning`, `success`) | raised, the status colour | 48 px | Forget key |
| Text | `variant="text"` | none, accent | 48 px | the quiet choice beside a primary (Not now, Keep it, usage sharing's No thanks and Turn off), the shot card's Graph link, On Visualizer (a link drawn as a text button, the "opens elsewhere" icon after its label; a plain text button that goes there on a tap while the device shares usage, D214), Settings' Add a grinder and Edit grinders in DYE2 (a link drawn as one), the dialogs' Download file, Copy and Cancel, About's Copy report and Report a problem's Copy (inside Decaid), the budget's No budget, the Log's Share, Email (a mailto: link drawn as one), Copy and Clear |
| Alert action | `variant="text" color="inherit"` | none, the alert's own text colour | 48 px | the fixes in the machine alert: Connect DE1, Connect scale, Let Decaid stop shots |
| Machine row | `variant="text" color="inherit"` | none, ink | 54x48 px (44x44 with icons alone) | Espresso, Steam, Flush, Hot water, and Sleep, which is Wake while the machine sleeps |
| Bar icon | `IconButton` | none, ink-muted | 48 px | Decaid settings in both bars, Exit on a phone and on a tablet under 960 px |
| Destructive | `variant="contained" color="error"` | error, on-error | 48 px (Stop: 54x48, 44x44 on a phone) | Stop in the machine row, the dialog's Forget key |

- **Touch targets**: the theme makes Button, IconButton, ToggleButton, Tab, ListItemButton, MenuItem and every clickable or deletable Chip at least 48 px (`TOUCH_TARGET`); text fields and native selects are 48 px too. The prompt chips above the composer (Stats, Taste words, Need help?) draw 40 px and take taps on a 48 px band. A switch (Keep my API key in Decaid) keeps MUI's own size, 38 px tall, in a row 48 px tall whose label toggles it too, so the row is the touch target. The machine row is 54x48 where it shows its words, and 44x44 with its icons alone (an upright phone, a tablet under 960 px), where it falls short of the floor; so are Decaid settings and Exit on a phone under 360 px wide (D316). Only status chips, which are not tappable, stay compact.
- **Shape**: radius 12, 16 px sides (24 px on the screen's main action), `disableElevation`, sentence case, a Rounded icon before the label where it helps recognition.
- **Hover** exists only under `@media (hover: hover)`; nothing depends on it.
- **Disabled, never removed**: a control that cannot act right now is disabled in place. A disabled tonal button keeps its raised fill and dims its label to `ink-disabled`; a disabled contained or text button takes MUI's default disabled colours. The machine row is the exception, by design: Stop takes the running start's place, a sleeping machine shows Wake alone (in Sleep's place), and a group-head machine's row is Sleep alone between runs.
- **Pending**: a tapped start, Wake, Tare or Sleep shows MUI's loading spinner in its own place (Stop has none). It is held with `aria-disabled` rather than disabled (`CommandButton.tsx`, D292), so a keyboard's focus stays on it. One command is in flight for the whole app, shared by the machine row and the stats card's Tare: while it is, a tap on a start, Sleep, Wake or Tare sends nothing, and Stop always goes. While Decaid can't be reached, the starts, Wake, Sleep, Tare and Next step are held in their places too, and Stop still goes (D207). A command is sent once per tap and never retried on its own; a failure shows in the machine alert under the top bar, in plain words, until it is closed or the next command goes.
- **Stop, as built**: there is no Stop while nothing runs. Whenever the machine runs anything (a shot, steam, flush, hot water, cleaning, descaling) or is in a state CafAI does not know (D97), the start that runs turns into Stop in its own box: filled in the error colour, on-error text at 700, the square stop icon over "Stop" (the icon alone where the row shows icons, named "Stop"). Box and place never change, so the finger that started the run finds Stop under it.

### The shell

`src/ui/shell/AppShell.tsx` draws both shells, with `LiveStrip.tsx`, `ShotTime.tsx` and `TapGuard.tsx`. One top bar element serves both layouts, and the routed screen and the machine row keep their places in the tree in every layout, so a rotation or a crossed breakpoint remounts neither: a command in flight keeps its spinner.

**Tablet**

- **Top bar**: 56 px, surface, a 1 px line below, 12 px sides, 4 px gaps (8 px from 1280 px wide). Left to right: the wordmark (a cup icon and "CafAI" in the accent, 19 px, weight 750); the places **Coach · Shot · History · Settings**, 2 px apart (4 px from 1280 px), each a 48 px text button with a Rounded icon and 8 px sides (16 px from 1280 px), the current one in the accent on the accent wash (`aria-current="page"`), the others ink-muted; a spacer; the **machine's state** (below); the **machine row** (below); a 1x30 px hairline in `line`; **Decaid settings**, a 48 px ink-muted icon button with the "opens elsewhere" icon, named for screen readers; and **Exit**, tonal, with a logout icon and two lines: "Exit" over a muted caption "to Decaid" ("Skins" outside Decaid). While a shot runs, the Shot item swaps its chart icon for the 9 px live dot and adds the pour time in ink, "Shot 42.0 s", in tabular figures inside a box 3.3em wide so the label never grows.
- **What gives way** (`topBarFit` in `layout.ts`): words wherever they fit, the least needed going first, so "Pulling a shot" stays whole beside the row inside Decaid mid-shot at every width. Under 1140 px the places show their icons alone, 48 px wide with 12 px sides (the Shot item the dot and the time); so Decent's 962 px tablet keeps the row's words and the state, the whole bar fitting with about 10 px to spare inside Decaid mid-shot. Under 960 px (an iPad upright, a narrowed window) the row shows its icons alone too, the wordmark its cup and Exit its icon (a bar icon, named "Exit to Decaid"). An icon alone keeps its name for screen readers and shows it in a tooltip on hover and keyboard focus (never on a touch, and taking no taps); a control with its words has no tooltip.
- **The machine's state** (`src/ui/machine/BarState.tsx`): between the spacer and the row, set to the row's side, the state in words in `bar state` (17 px at 650, ink): "Ready", "Heating", "Sleeping", "Steaming", "Not connected", the stats card's words, but a shot is "Pulling a shot" from start to end (its steps are the Shot view's to name). While the machine heats and time-to-ready has an estimate, "Ready in about 3 min" sits under it in `label`, ink-muted, tabular. It takes the room the bar has left and no more: too long for it, it ends in an ellipsis (its whole text is its title), and it never pushes a control. It is the app's one polite live region for the state, heard as "Machine: Heating".
- **Machine alert, then the old-engine warning**: right under the top bar, across the whole width, in the flow, so they push the screen down instead of covering a control (both below).
- **Main pane**: the routed screen at the window's full width, scrolling inside itself; there is no machine column. On the shot route the Shot view covers the coach, which stays mounted so its scroll and draft survive. For 350 ms after an automatic switch the main pane ignores taps; the top bar, Stop included, never does.

**Phone**

- **Top bar**: 52 px, surface, a line below, 16 px left (plus the left inset beside the rail, over which the bar reaches) and 4 px right: the wordmark, a spacer, the machine's state (on its side), the machine row, then **Decaid settings** and **Exit** as 48 px ink-muted icon buttons, named for screen readers ("Exit to Decaid") and in a tooltip on hover and focus. All on every screen. On its side (844x390, from 600 px wide) the row keeps its words, 54x48, and the state sits beside it as on a tablet. Upright the row is 44 px icons (its words from 440 px, wider than any common phone), and the state has a line of its own under the row, inside the bar: 28 px, the bar's left edge, the state in 15 px at 650 and the countdown after it, so the bar is 80 px. When the room runs out (a narrow phone beside the row) the word "CafAI" wraps onto a second line its 24 px box clips, so the cup stays and nothing else moves; the word is back as soon as it fits (a group-head machine's short row leaves it room), and it gives way before the state does. Narrower than the row and the ways out, the cup goes the same way. From 360 px wide everything fits. Under 360 px (a 320 px phone) the bar closes up (D316): 2 px at each edge (the buttons' own padding makes up the rest), no wordmark, the row's buttons touching, Sleep 4 px from Hot water, and Decaid settings and Exit at 44 px like the row's icons, so it fits at 320 px with 4 px to spare and no target under 44 px.
- **Under the top bar**: the machine alert, then the old-engine warning, as on a tablet.
- **Tabs**: **Coach · Shot · History · Settings** (speech, chart, history and gear icons), on surface. Upright, a bottom bar 64 px tall plus the bottom safe-area inset, a line on top, the four tabs in equal columns inside 6 px of padding. On its side (under 500 px tall), a side rail 80 px wide plus the left inset, a line on its right, the same four stacked 4 px apart and centred, the content to its right. Each tab is a button at least 48 px square (60 px tall in the rail), radius 14: its icon in a 58x30 pill above a 12.5 px label at 650. The current tab's label is in the accent, and its pill fills with the accent wash inside a 2 px accent ring (the cue that is not colour alone; at least 3:1 on the bar and on the wash in every tint, D290); the others are ink-muted on no fill, with the ring's room kept. The tabs hide while a text field has focus, so the keyboard does not leave the chat a few lines tall, and come back on blur; when a tap (on Send, say) ends the typing, they wait for the press's release, so the tap lands where it was aimed. They are navigation only.
- **Shot tab**: the tablet's Shot view, over the coach kept mounted and hidden, laid out for the phone (narrow upright, short on its side: see the Shot view below).
- **Shot tab during a shot**: the tab shows a 7 px live dot and the running time in tenths ("42.0 s", in ink, tabular) in place of its label, counting like the tablet's Shot item and the live strip, in a box 3.3em wide so it does not grow as the seconds pass 10. Its accessible name is "Shot, running, 42 seconds", rewritten once a second (not with every frame) and removed when the shot ends. After the automatic switch the content ignores taps for 350 ms; the top bar, with Stop, and the tabs never do.
- **Live strip**: at the top of the Coach tab while a shot is live or its outcome is still on its way to the chat. One 64 px button to the Shot tab on the accent wash, radius 16, 10 px from the top and 12 px from the sides, padded 14 px left and 10 px right, with 10 px gaps: the 9 px live dot and "Live shot" ("Last shot" once the pour is over) in 15 px at 700; under it the time (ink, 650) and " · 11.5 g · 5.0 bar" (13.5 px, 550, ink-muted, tabular); a 104x38 chart of pressure and flow (2 px lines, round caps, pressure on top); an ink-muted chevron. It goes once the outcome is in the chat.

**While the barista types** the layout holds its height, never its width. With a text field focused it uses the window's own width and the tallest height since typing began, so a keyboard that shortens the window never turns a tablet into a phone mid-sentence (trading the tablet's top bar for the phone's and bringing the tabs up), nor an upright phone into one on its side. A new width (a rotation, a narrowed window) takes the window as it is: a phone turned while typing is a phone on its side, never an 844x844 tablet. After blur the held height stays until the layout would be the same without it, or 500 ms at most, so a closing keyboard never flashes the other layout.

**Decaid's exit hint**: for 10 s after the skin opens, Decaid floats an exit-hint snackbar over the bottom of the screen. Nothing that must be tapped at once lives there: the machine row and Stop are in the top bar, and the phone's bottom tabs are navigation only. The composer and the prompt row sit at the bottom of the chat, as the composer always has; both can wait.

### The machine row

`src/ui/machine/MachineRow.tsx`, with `useMachineCommands.ts` (sending) and `commands.ts` (which controls are live). In the top bar on every screen, as a group named "Machine". Water moves when these run, so their rules are strict: a tap sends once, a failure is shown and never retried, and a button never moves.

- **Starts**: **Espresso**, **Steam**, **Flush** and **Hot water**, 2 px apart (touching on a phone under 360 px wide, D316). Where the bar has the room (a tablet from 960 px, a phone on its side from 600 px) each is a 54x48 text button in ink with no fill: its icon (21 px) over an 11.5 px label at 600 (line height 1.15, no tracking, never wrapped, so "Hot water" stays on one line). Elsewhere (an upright phone, a tablet under 960 px) each is its icon alone (22 px) in 44x44, named for screen readers and shown its name in a tooltip on hover and keyboard focus. They are enabled while the machine is connected and idle or heating, Decaid can be reached and no command is in flight; otherwise they are disabled in place, in MUI's disabled text colour, and a visually hidden line tells a screen reader why ("The machine is asleep. Tap Wake first.", "Not connected. Wake the DE1 and pair it in Decaid.", "Can't reach Decaid."). The machine alert says it on screen.
- **Stop**: while the machine runs anything, the start that runs becomes Stop in its own box (see Buttons): Espresso's place for a shot (espresso, skipStep), Steam's for steam and steamRinse, Flush's for flush and airPurge, Hot water's for hot water, and the first place for anything else (cleaning, descaling, and a state CafAI does not know, which the state line shows humanised and CafAI reports as drift, D97). The other starts are held. Stop puts the machine to idle and is never held behind another command. While Decaid can't be reached it stays where Decaid's last word put it, live: Decaid's REST may answer while its devices socket does not, and a Stop that does not get through shows in the machine alert like any failed Stop (D207). There is no Stop at rest (idle, schedIdle, sleeping, heating, preheating, booting, busy, needsWater, error), and none during a firmware upgrade, calibration or self test, when Sleep is held too.
- **Sleep and Wake**: the row's last button, set apart from Hot water by 8 px more than the starts' 2 px (6 px with icons alone), so a finger reaching for Hot water never finds it: **Sleep** (a moon icon over "Sleep") puts the machine to sleep, and in its own place, the same button, **Wake** (a sun) wakes it. It is held while anything runs, during a firmware upgrade, calibration or self test, without a machine, while Decaid can't be reached and while another command is in flight (the model's `sleepWake`, as the stats card's Sleep was); its spinner shows while its own command is.
- **After a run, and after a wake**: the starts stay held for 1 s (`STARTS_HOLD_MS`), so a second tap meant for Stop or Wake lands on a held start instead of starting something. Held softly (`CommandButton.tsx`'s `held`, D313): in MUI's disabled text colour with `aria-disabled`, a press on it does nothing (nor does one that went down on it and ends after the hold), and it stays a Tab stop, so a Tab in that second goes into the row rather than past it to Decaid settings. Sleep is held for that second after a run too, and Sleep and Wake for a second after either turns into the other, so the second tap of a double tap undoes nothing (a machine found asleep as the app starts is no turn, and is not held). Stop itself is never delayed.
- **From a keyboard** (D292): the focus stays on the start pressed and is on Stop when that takes its place, so a second Enter stops the run; the auto-repeat of an Enter held down sends nothing, nor does a Space let go on another action than it went down on. When the row takes the focused button away (Stop or Wake turning into held starts, Sleep into a held Wake, a start held by a run begun elsewhere) the row itself has the focus and the ring: no key does anything there, and Tab goes on into it, to the first start even while the starts are held (D313). The same when a run's view comes up with nothing focused, as after a shot started at the machine, so Stop is the next Tab stop (D293). Never after a tap, and never from a field being typed in.
- **Escape is Stop** (`useEscapeToStop.ts`, D312): while the machine runs anything Stop would stop, Escape sends Stop from any screen, wherever the focus is, but only an Escape nothing else has a use for. A dialog, a menu, a popover or picker, a tooltip (other than the name of the machine row's own focused button), or the focused control's own expanded part takes it first (and while one is open, Escape anywhere is its), a text field or a select keeps its own (the composer, the TDS field, a search), and x-chat's message list keeps the Escape that steps back to a message. A held key, a key with a modifier and an IME composition send nothing. It listens last, on the window, so whatever closes on Escape has had it first; a second Escape then stops.
- **Asleep**: the row is **Wake** alone, in Sleep's place at its end, beside "Sleeping" in the state, with its spinner while the wake is in flight.
- **Group-head controller**: a machine that starts its own runs has a row of Sleep alone until something runs, then Stop beside it (Sleep held); between runs a screen reader hears "Start on the machine". The answer is remembered across loads, so four starts never flash before the machine has said.
- **Failures** have no room here: a failed start or Stop ("Couldn't start the shot." plus Decaid's own sentence) shows in the machine alert.

### The stats card

`src/ui/machine/StatsCard.tsx`, with its pieces in `MachineStatus.tsx` and `LoadedProfile.tsx`; the chat decides when it shows (see Chat). Everything in it updates live, and each readout is its own small component, so a telemetry tick re-renders only the number that changed.

- **Card**: outlined Paper, surface, a 1 px line, radius 16, 12 px padding, 4 px above and below in the chat, a section named by its title. It lays itself out for its own width (`useOwnLayout.ts`, measured before the first paint, as Chromium 91 has no container queries): from 520 px the readouts sit four in a row; under 520 px (a phone) two by two.
- **Header**: "Machine" (subtitle at 700) and, at the right, the links: "DE1" and "Scale" in `label`, ink-muted, 12 px apart, each after an 8 px dot, filled success when connected (a screen reader hears "DE1 connected"); "No machine" and "No scale" after a hollow 2 px ring in MUI's disabled text colour when not. Decaid out of reach is the alert's to say.
- **State line**: headline (h5), not a live region (the top bar's state is, on every screen): "Ready", "Heating", "Sleeping", "Not connected", "Pulling a shot: pour" (the running step's name from the profile, when it has one). "Heating" follows the machine's own state: heating, preheating, or idle with the substate preparingForShot, which is what a warming DE1 reports (D112), so a cold machine never reads "Ready". Always one line: too long for the card ("Pulling a shot: reset temperature" on a phone), it ends in an ellipsis rather than wrapping, the whole text is its title and what a screen reader hears, and the Shot view names the step in full.
- **Countdown**: while the machine heats and Decaid's time-to-ready plugin has a fresh estimate, "Ready in about 3 min" (whole minutes, rounded up) or "Ready in under a minute" sits at the end of the state line's row: `label`, ink-muted, on one line, 12 px from the state line, on its baseline. The state line gives way to it (its ellipsis comes first), never the other way round, and nothing under the row moves when it comes or goes. Its text changes with the minute, not with every frame the plugin sends, and it goes 6 s after the plugin's last frame. Without the plugin, "Heating" stands alone.
- **Readouts**: Group, Steam, Water and Scale in a grid with 8 px gaps. Each is a label (13 px, 550, ink-muted), the value in `readout` with its unit at 0.68em, weight 550, ink-muted, and a caption line under it ("target 98.5", "No scale", or "Refill" in warning, when the value turns warning too). Every readout keeps its caption line, empty or not, so the rows line up and nothing moves when one appears. A missing value is a dash.
- **Foot**: under a 1 px line, the Profile line on the left and **Tare** at the right (tonal, 48 px). Sleep and Wake are the top bar's, in the machine row, always in reach: the card's foot was below the fold on a short screen. The Profile line: the label "Profile", then the profile's title on one line (subtitle, cut with an ellipsis, the full title in its tooltip) and a mark that keeps its place: "This bag" (success, with a check), "loading…" (ink-muted), "not confirmed" (warning, with an outlined alert icon). Offline, a muted caption beside the label says "Decaid loads it when the machine connects". Tare needs a scale (a screen reader hears "Connect a scale to tare." otherwise). Tare is held while Decaid can't be reached (Tare's hidden line says "Can't reach Decaid."); the readouts and the links keep what Decaid last sent meanwhile, under the alert that says why (D206). On a narrow card Tare has 12 px sides. A failed Tare shows in the machine alert, not on the card: the card comes and goes with the chat, and a failure must not go with it.
- **Care line** (`src/ui/care/CareDueLine.tsx`, D188): only while a step of machine care is due and Settings > Machine > Machine care's switch is on, a row under the foot, under a 1 px line 8 px down: one link, at least 48 px tall and the card's width, radius 12, 4 px sides: the cleaning icon (20 px, ink-muted), the words in body-small and ink ("Weekly clean due: 41 shots since the last"; "since 1 Oct" for a step never marked done; "2 weeks", "13 months" for the time), wrapping rather than cut, and an ink-muted chevron at the end; hover tints it only under a pointer. It names the most overdue step alone and opens its routine on the Care screen, which brings the step into view. No colour: a step that can wait days is not a problem, so it never reaches the machine alert either.

### The machine alert

`src/ui/machine/MachineAlerts.tsx`. One slim strip right under the top bar, across the whole width, only while a problem lasts, one problem at a time, the most important first. Nothing shows while the machine is fine, or before Decaid has said anything about its devices.

- **Look**: a standard MUI Alert (its tinted fill, in warning or error), at least 40 px tall, square corners, a 1 px line below, 12 px sides, 14 px text at line height 1.35. A closable alert sets its 48 px close button into the strip, so it stays as slim as the rest. It is in the flow, so it pushes the screen down rather than covering a control. The exception is a shot's or a drink's view while the machine runs something (D291): nothing under the strip moves then. The strip's place keeps the height it had as the run began; a problem that shows meanwhile lies over the view's heading row, which has no controls, and one that ends leaves its room until the run does. A machine that drops mid-run keeps it so, its alert over the heading row, until it is back or the view closes, as nothing else says the run is over (D310). A new width while it is held (a rotation, a narrowed window) gives the room the new height of the strip it was kept for, while that strip is still up; otherwise the room stays as it was, and none stays none (D311).
- **Buttons**: where one tap fixes the problem, the alert carries the fix at its end: 48 px text buttons in the alert's own text colour (never the accent), 4 px apart, so the strip is 48 px tall. The words keep at least 16em; where they would get less (a phone), the buttons drop to a line of their own under the words, at the right, rather than squeeze them. One Connect runs at a time in the whole app: the one looking shows its spinner and the other is held, both softly (`aria-disabled`, D314), so a keyboard on either keeps its place; when the button a keyboard is on goes with its alert (its device is back), the focus goes to the machine row above the strip. The words say "Looking for your DE1…" (or "Looking for your scale…") until it is done. A Connect that fails puts its reason in place of its own alert's words until the next try, or until the device is back: "No machine found. Check it is switched on and in Bluetooth range.", "Couldn't connect the DE1." and Decaid's reason, or, when the choice of device is Decaid's to make, "Couldn't connect the scale." and why: "The scale Decaid uses is not in range. Switch it on, or choose another on Decaid's scan screen.", "Decaid sees more than one scale. Choose yours on Decaid's scan screen." or "Decaid did not say which scale it uses. Choose yours on Decaid's scan screen." (for the DE1, "Couldn't connect the DE1." and the same sentences with "machine"). A Connect scale tapped in the not-connected alert that fails leaves the DE1's words in place; its reason shows in the scale's alert once the DE1 is back. A fix never acts by itself, and it does only what its label says.
- **Order**: a failed command from the machine row, the stats card or Next step ("Couldn't start the shot." plus Decaid's own sentence; error, closable, cleared by the next command), so a Stop that did not get through says so even while Decaid can't be reached; "Can't reach Decaid. Trying again…" (warning, once Decaid's devices socket has been down 2.5 s, whatever the machine was, or about 20 s more for a Decaid gone without a word; it goes when Decaid says again which devices are connected, so a machine that went away meanwhile has its own alert at once, never a moment of a live row; D206); Decaid's latest device error, in its own words with its suggestion (closable), which may be old (a failed scan stays, a failed profile upload lasts until one works), so it waits while Decaid can't be reached rather than hide why every command is held; "Not connected. Wake the DE1 and tap Connect DE1, or pair it in Decaid's settings." with **Connect DE1**, and **Connect scale** when the scale is missing too (warning, once the machine has been away for 1 s); "The machine reports an error. Check it first." (error); "Refill the water tank to continue." (warning, once the water has been low for 3 s, and gone 3 s after it recovers, so a level wobbling at the line never flickers); "Decaid is set to leave stopping shots to the skin, and CafAI does not stop them, so shots will not stop at the target weight." with **Let Decaid stop shots** (warning, while Decaid's gateway mode is Full; if Decaid keeps its setting the words become "Decaid kept its setting. Set Gateway Mode to Tracking in Decaid's settings."); "The scale is not connected. Switch it on and tap Connect scale, or pair it in Decaid's settings." with **Connect scale** (warning, once the scale has been away for 3 s while the machine is awake; while the machine runs something the button is held and the words are "The scale is not connected. Connect scale waits until the machine is done.", and over a live view a scale lost mid-run waits for the end, as the Weight readout says it, D291).
- **Old-engine warning** (D58): under the machine alert, a full-width strip in warning drawn the same way, with a 48 px dismiss button; dismissed once per engine version.

### The live shot graph

`src/ui/machine/LiveShotGraph.tsx`, drawn by uPlot from the app-wide shot recording (`shotTrace.ts`). Samples never touch React state: the canvas is repainted at most once per animation frame, and the timer and readouts are written straight into their nodes.

**The plot**

- Pressure (bar), flow (ml/s) and weight flow (g/s) share one 0-12 left axis, as on the DE1's own chart, with grid lines every 3 (0, 6, 12 when the plot is under 72 px tall). Cup weight has its own right axis from 0 to at least 50 g, its labels in the weight colour. Time runs from 0 to at least 30 s, so a fresh shot is not stretched across the width, and to the end of the shot drawn under it when that is longer (D182), so a live shot's axis holds still as it passes the previous one's time. Axis labels are 12 px Figtree in `graph-axis` ("10s", "25g"); grid lines are 1 px `graph-grid`; no ticks.
- Series, bottom to top: the shot drawn under this one, when there is one (D178-D180: the bag's previous shot while this one pulls, the shot its card asks about once done): its flow, then its pressure, as 7 px bands with round ends and joins in `graph-flow-guide` and `graph-pressure-guide`, drawn in uPlot's drawAxes hook so they lie under everything else, on the same pour clock (from its first frame after preheat); then the pressure and flow targets (dashed 6/5, 1.5 px, in their series colours), weight (1.5 px), weight flow (2 px), flow (2.5 px), pressure (2.5 px, on top). The band is told from this shot by its width and lightness, from the targets by being whole, and by its key.
- The key for the shot under, while there is one: a line of its own between the readouts and the plot, `label` in ink-muted with tabular figures, one line cut with an ellipsis: a 16x7 band in `graph-guide` (radius 3.5), 6 px from "Previous shot · v3 · 28.1 s · 36.2 g" ("Last shot of Red Brick · v2 · …" for a bag's first shot): the version the shot ran on (another app's profile by its whole title; nothing when the shot recorded none, D303), the shot's time and yield. The plot's name says it too: "Pressure, flow and weight over the shot, with the pressure and flow of your previous shot under them". Without one (before any shot, a shot whose card names none, one Decaid no longer has) there is no line and nothing under.
- Touch first: no cursor, no hover readout, no drag to zoom, no legend inside the canvas.
- Before any shot, and after a shot stopped in its preheat (which leaves no frame to plot), the plot shows "Pull a shot to see it here." (body-small, ink-muted) centred in the plotting area, on a patch of the colour beneath so no grid line strikes through it, with nothing under it, and the timer shows the dash.
- Captions: "Shot graph" before any shot, "Live shot" with the live dot while pouring, "Last shot" after, each followed in the same heading by the profile on the machine ("Last shot · Kiambu AA v4", D303). Once the chat has the shot's card, the timer and the weight switch to the card's numbers (the pour time and Decaid's settled yield), so the Shot view never says one number while the card says another.

**The Shot view** (`ShotView.tsx`: a tablet's Shot, the phone's Shot tab)

- **Layout**: it lays itself out for its own box (`useOwnLayout.ts`), as the main pane loses height to the alert and to a phone's tabs or rail. **Wide** (a tablet): across the main pane, at most 960 px wide and centred, 20 px sides, 14 px top and bottom, 10 px gaps. **Narrow** (under 600 px wide: an upright phone): 12 px sides, the step on a line of its own, the readouts two by two. **Short** (under 440 px tall: a phone on its side; short wins over narrow): 12 px sides, 8 px top, bottom and gaps, five readouts in a row. Should even the plot's minimum not fit (an alert on the smallest phone on its side), the view scrolls rather than cut off the note.
- **Header**: a 9 px live dot, "Live shot" (subtitle at 700) and, in the same heading, " · " and the profile on the machine (the workflow's title, "Kiambu AA v4", at 550 in ink-muted; D303) in every phase, so the row never changes during a run (D291); the caption and the profile take at most 60% of the row (`fit-content(60%)`) and the name gives way with an ellipsis, never its version (`TitleWithVersion.tsx`), its whole title in its tooltip; then the running step ("Pour · step 3 of 3", body-small at 550, ink-muted, on one line with its full text as its title), and the pour timer in `display` at the right (34 px when narrow or short). The step is in sentence case, as CafAI writes its own labels ("pause" shows as "Pause", "Pressure Up" as "Pressure up"); a word in capitals or mixed case ("PI", "LRv3") stays as its author wrote it. When narrow, the step has a full-width line of its own under the caption and the timer; once a shot has started that line keeps its place, empty when there is no name to show (none read yet, a step the profile does not name, the pour over), so nothing under it moves as the steps change. Wide or short, the step sits between the caption and the timer, cut with an ellipsis when it is too long.
- **Readouts**: **Pressure**, **Flow**, **Weight**, **Weight flow** and **Temperature**, each a label (13 px) with its 12x3 series swatch (none for Temperature, which the plot does not draw) over a `readout-large` value such as "5.0 bar"; Temperature is the brew temperature, Decaid's `mixTemperature` (the water entering the coffee), in the barista's unit ("92.8 °C", "199.1 °F"), with " target 93", whole degrees, at half size, ink-muted, after it while the profile sets one, and is said as "92.8 degrees Celsius, target 93"; it keeps the pour's last value after the pour, and is blank before the first pour frame, as the preheat is never recorded (D306); Weight adds " of 50" at half size, ink-muted, when a stop-at-weight target is known and there is a shot, on a phone too. A weight with no number says why in its place, without the target, at two thirds of the size (20 px, 16 px on a phone): "Scale lost" in warning as soon as the scale drops in a shot that had a weight, "No scale" in ink-muted in a shot that never did; before any shot it is blank. These replace the legend. Five in a row with 10 px between columns (wide, short), Temperature's column 1.3 times the others' so "201.8 °F target 199" fits on a phone on its side, or two by two with 16 px between columns and Temperature alone on a third row (narrow); 8 px between rows. The values are 30 px on a tablet, 24 px on a tablet window under 900 px wide, and 24 px on a phone (narrow or short; they were 18 px).
- **Plot**: it fills the rest, at least 120 px tall in every layout. The coach's note sits under it.
- **Next step** (D113): a tonal button at the end of the coach note's row under the plot. The row is a grid: the note takes the rest, Next step its own width, 10 px from the note, both aligned to the bottom; with neither showing, the row is gone. Wide, it is a skip icon and "Next step" with 16 px sides; narrow or short (a phone), the icon alone in a 48 px square, named "Next step", so the note keeps its width. It shows only while the machine pulls a shot in preinfusion or pouring and the profile has a step after the current one: never in the preheat, never on the last step, never in the top bar. It shares the app's one command in flight with the machine row (held while another command is in flight or Decaid can't be reached, its own spinner while it goes), and after a tap it stays held until the machine shows the next step, or 1.5 s, so a double tap moves one step. Its own hold is soft (`aria-disabled`, D314), so a keyboard stays on it from step to step; when it goes (the last step, the end of the pour) with the keyboard on it, the machine row has the focus, and Tab is Stop. The spec put it beside the step's name in the header; the code puts it here.

### The coach's note

`src/ui/machine/CoachNote.tsx`. While a shot runs, a small note under the plot, never over the curves, says whether the coach is watching. `role="status"`.

- A 34 px round avatar (the accent wash, a speech icon at 18 px in the accent) and, 10 px beside it, aligned to its bottom, a bubble: raised fill, ink, body-small, 14 px sides and about 9 px top and bottom, radius 16 with the corner nearest the avatar at 6 px, at most 520 px wide.
- It enters with a fade and a 6 px rise over 200 ms ease-out, instantly under reduced motion.
- It says, first match wins: "Add your API key in Settings, and I'll read your shots." / "I'm not coaching this one. Pick a bag and a starting profile, and I'll read your shots." / "This shot runs "{profile}", not {version}, so it won't be part of this dial-in." / "I'm watching, but {version} isn't confirmed on the machine yet, so this shot may not count." / "I'm watching this shot. I'll read the curves once it's done." After the pour: "Done. Reading the shot" with three 5 px ink-muted dots that pulse in turn (screen readers hear the full sentence). It is gone once the shot's card or notice is in the chat.

### The drinks' views

`src/ui/drinks/` (D146-D150; `docs/superpowers/specs/2026-10-13-drink-views-design.md`): `DrinkView.tsx`, with `DrinkDial.tsx`, `DrinkReadouts.tsx`, `DrinkTraceChart.tsx` and `DrinkSettingsCard.tsx`; what they say in `drinkModel.ts`, the switch in `drinkFocus.ts` and `useDrinkFocus.ts`, the recording in `drinkTrace.ts`. While the machine steams, pours hot water or flushes, and after, until the barista leaves.

- **Switch**: a run's start puts the main pane on `#/steam`, `#/hot-water` or `#/flush` by itself (`location.replace`, then the 350 ms tap guard over the main pane), unless a field that takes typed text has focus, Decent's video is open on the Care screen (D156), or the view is already up; a run already under way when CafAI starts takes it too. The view goes back by itself only once the drink is done, after its countdown (below, D221). The views are not places: no nav item and no tab is current on them.
- **Layout**: laid out for its own box (`useOwnLayout.ts`). Wide (a tablet): at most 960 px, 20 px sides, 14 px top and bottom; the header, then the dial at the left with the readouts over the trace 32 px beside it, then the settings card across the width with its steppers side by side; short of height (an alert under the top bar) the view scrolls rather than squeeze the dial. Narrow (under 800 px wide, where three or four steppers side by side would clip: an upright phone, an iPad mini or a small tablet upright): one column scrolling inside itself, the dial 212 px and centred, the readouts in a row of three at 24 px, the trace 56 px, the settings one row each. Short (under 440 px tall): the dial (184 px) at the left and beside it the header, the readouts and the settings card, which scrolls; no trace.
- **Header**: at least 48 px. The 9 px live dot while it runs, the machine row's icon for the drink (ink-muted), its name (subtitle at 700), then " · " and the phase in body-small at 550, ink-muted, as a polite status: Heating, Steaming, Paused, Purging, Rinsing the wand, Pouring, Flushing; then Done in the success colour after a check, or Connection lost. **Go back** (tonal, a back arrow before the label) at its end once nothing runs, never while the drink does, named for where it goes ("Go back to Settings"); it returns with `location.replace` to the screen the view took over, or the coach. **Going back by itself** (D221): once a run the view saw live ends by the machine's word (Done, not Connection lost) and the drink's Go back by itself is on (Settings > Drinks, the drink's On screen), Go back shows the seconds left after its label ("8 s", ink-muted, 550, tabular figures, 2.6em wide so the button keeps its width) over a fill in `countdown-wash` that drains from right to left, linear, over the time set; **Stay** (text, accent, 48 px, named "Stay on this screen") sits 8 px before it while it counts. On a header under 470 px wide (a phone upright), Stay and Go back take a right-aligned row of their own under the name, kept until the view goes, the name's row held at 48 px, so nothing moves under a finger. At zero it does what Go back does, then the 350 ms tap guard over the main pane. Stay (which hands the focus to Go back), any pointer down or key press elsewhere on the view, the drink starting again, another drink or a shot taking the screen, or a text field focused at zero keep the view, with Go back as before; a press on Stay or Go back acts by its own click. The phase's status tells a screen reader once, as it starts, "Done. Going back to the coach in 10 seconds." (named for where it goes); on screen it reads Done. Under reduced motion there is no fill; the seconds still count.
- **Dial**: 272 px (212 and 184 on the phones), one drawing scaled. Sixty ticks around it like a watch's bezel (every fifth longer, in `line`; the rest in `graph-grid`), a 10 px track in `raised`, and the arc over it filled to the drink's share of its target from the top, clockwise, with round caps and an 8 px tip ringed in the background colour, both in the drink's warmth colour (D218): `scene.warmCold` to `scene.warmHot`, mixed in OKLab, by the steam's time, the hot water's set temperature or the group against its target. In the middle the number in `display` (46 px; 34 and 32 px on the phones), its unit at half size in ink-muted, and "of 50 s" under it in `label` ("in 38.6 s" once hot water is done); done, a check in the success colour above the number (28 px; 22 and 19 px on the phones), where the scenes cut its circle out, so the figures never move (not for a run the machine's going away cut short). With no target the arc and the "of" line are left out; before any run the number is a dash. A finished run keeps the target it ran toward: a setting changed afterwards is for the next run. Inside the ring, behind the number, the drink's **scene** (D217-D219; `scenes/`, drawn on a canvas under the ring by `SceneCanvas.tsx`), the one picked in Settings > Drinks (the drink's card, On screen): steam's **Wand and spray** (the default: the pitcher from the side, steam jetting from the tip and rolling the milk, which warms from a cold blue-white to cream and grows as it takes air, steam rising off it), **Whirlpool** (from above: the milk turning, foam spiralling in, the tip off centre) or **Rosetta** (a cup from above, a rosetta pouring in, a leaf per twelfth of the time, the pull-through when done; in dark mode the figures carry a halo of the crema colour); hot water's **Pour** (the default: a stream from a steel spout into water rising toward the volume, rings and a splash where it lands, vapour by the temperature set) or **From above** (rings spreading from where the stream lands, the water deepening as it fills); flush's **Shower** (the default: the shower screen and thirteen streams to the drip tray, blue while the group is cool, warm at its target) or **Screen** (the screen from below, drops swelling out of its holes); and each drink's **Simple**, its scene before (milk and wisps, the milk now stopping short of the "of" line; the stream and water; the screen and streaks). A scene follows the numbers (`scenes/sceneInput.ts`): flow (and for steam pressure) against what is set drives how hard it works; the heater, or the temperature set, how much steam or vapour rises; and its colour runs cold to warm with the drink's warmth. Anything that moves and every line is cut out behind the figures with a soft edge (an ellipse round the number and its line, the check's circle once done; steam and vapour may show there at a tenth), and the fills under the figures keep ink 7:1 and ink-muted 4.5:1 (`palette.test.ts`). A screen reader hears the dial as one image named in words, "Steam time: 12 seconds of 50", rewritten only as a whole second or millilitre passes.
- **Readouts**: three, the Shot view's: a `label` with the series swatch where the trace draws it, the value in `readout-large` (30 px; 24 px on the phones) with its unit at 0.6em, weight 550, ink-muted, and a caption line kept even when empty. Steam: Steam (whole °C, "set 150"), Pressure, Flow ("set 0.8"). Hot water: Flow ("set 10.0"), Scale ("in the cup", or a dash and "No scale"), Time ("stops by 30 s"). Flush: Water ("so far"), Flow, Group ("target 93.0"). Hot water has no live temperature: the snapshot's mix temperature is not the water's then. Done, the readouts become the run's: averages over the working frames ("average") and values at the end ("at the end").
- **Trace**: the run so far, under the readouts: steam's flow and pressure on one axis from 0 to at least 3, hot water's flow (0 to at least 10) and, with a scale, its weight scaled to the volume set, flush's flow; three grid lines in `graph-grid`, no y labels, "0 s" and the right edge's time under it in `label`. Time runs to the time set (hot water's limit) or the run's own, whichever is longer. Lines 2.5 px (the weight 1.5 px), their width kept as the plot stretches, and a 7 px dot on each newest point while the drink runs.
- **Settings card**: an outlined card holding the drink's own steppers (see Settings > Drinks), its title "Steam settings" in subtitle2 and its line in body-small ink-muted: "Change these once it stops: the machine is using them now." while anything runs (every stepper held, D114, D147), "Connect the DE1 to change these.", or "Changes go to Decaid at once." The line keeps its height (two lines kept in a narrow card; on a wide one a single line beside the title, cut with an ellipsis rather than wrapped), so the steppers never move as it changes.

### Chat

`src/ui/chat/ChatSurface.tsx` (the only module that imports x-chat), `CoachScreen.tsx`, and `statsCard.ts` for the stats card's place. The chat shows once there is an API key and a bag; before that the pane holds an empty-state card, and there is no stats card and no Stats prompt.

- **Bag header**: at least 64 px, 12 px sides, 10 px gaps, a line below. The bag picker reads as the screen's title (a native select, 19 px at 700, 48 px tall, no underline); the version is quiet text beside it ("v4 · Blooming Espresso": the version in ink at 650, the rest ink-muted body-small); a bag with no version yet says "No profile yet" and, while the machine is connected, under it in caption which profile the machine still holds ("Kiambu AA v4 is still on the machine": the title in ink at 650, the words after it giving way first with an ellipsis, then the name, never its version; D304); then a spacer and **New bag** (tonal, 48 px). There is no Undo: going back to an earlier version is the coach's, on a change card (D300). On a phone New bag is a 48 px icon button with the tonal fill, named "New bag" for screen readers, and the header keeps to one row: the picker and the version give way (the version with an ellipsis), the icon never does.
- **Lane**: the thread is capped at 680 px and the composer at 760 px, centred in a wide pane; the prompt row (Stats, and while the taste question is open Taste words and Need help?) shares the composer's lane.
- **Messages**: the coach's (and the app's) messages sit on the page with no bubble, across the full lane, so their cards read as cards, under x-chat's small author label, "Coach" ("CafAI" for the app's own lines; caption size, 550, ink-muted). The barista's own words sit in a right-aligned bubble: raised fill, ink, radius 12, 8 px by 12 px. The accent is kept for actions, never for bubbles.
- **Text**: 16 px at line height 1.5; paragraphs and lists 12 px apart, lists indented 20 px, list items 2 px apart, code in monospace at 0.9em. The coach's text supports bold, italic, code and lists, never links or images; what the barista typed is shown verbatim.
- **Thinking**: while the coach works with nothing streaming yet, a row with a 16 px spinner and "Thinking…" in ink-muted body-small, adding the seconds after 3 s ("Thinking… 12 s"), so a slow reply never looks frozen. From 10 s a second line, in the same ink-muted body-small and 26 px in so it starts under the words, says what the reply waits on until its turn begins ("Waiting for Claude on your computer.", "Claude is busy right now. Trying again (3 of 10)."; D281); it is a status of its own, read once as it comes or changes. From 45 s the first line reads "Taking longer than usual… 52 s" and a text **Stop** in the accent comes in under the note, its label under the words, 48 px to touch, named "Stop waiting for the coach" for screen readers (D282). Nothing above it moves; Stop leaves the banner "You stopped waiting for the coach. Tap Retry to ask again."
- **Stats card** (D91): the machine's live card (see The stats card) as one more row at the end of the thread, on screen only, before the thinking row when there is one. The first time the chat shows in a session it follows the newest message (an empty chat too). It goes as soon as anything new lands (a message from either side, a notice, a shot card) or another bag opens, and stays gone even if what landed goes again (a progress notice does); it stays while the newest message only changes inside (a rating, a reply still streaming). It is never one of the conversation's messages, so it is never stored, exported or sent to the coach. It is CafAI's (role system) and joins the run of messages above it, so no author label of its own sits over it ("Coach" over the machine's numbers would read as advice). A visit to History and back finds it where it was; a reload starts with it shown.
- **Composer**: x-chat's compact composer on surface, a 1 px line, radius 12, 4 px padding, 8 px from the pane's sides and bottom, up to four rows of 16 px text. Its placeholder says what the coach is waiting for ("Tap an answer, or say how it tasted", "Pull a shot, or ask the coach"), in ink-muted at full opacity, as every input's placeholder is (x-chat and MUI would fade the text colour, a pair the sweep cannot check). **Send** is a 48 px square, radius 12, accent with an on-accent arrow, faded to 38% while sending is blocked (typing never is).
- **Prompts above the composer**: one row in x-chat's suggestions slot, on every chat, tablet and phone, an empty one too (an empty thread shows nothing of x-chat's own, so the row stays above the composer). It shares the composer's lane (at most 760 px, centred, never closer than 8 px to the pane's sides), with 2 px above it and 8 px between it and the composer; it wraps, and on a phone on its side it scrolls rather than push the composer off the screen. Each prompt is a chip 40 px tall, radius 20: surface inside a 1 px line, an 18 px icon and its label at 15 px, weight 600; an invisible band 5 px above and below makes its touch area 48 px, and a touch leaves no hover colour behind. **Stats** (its gauge icon in the accent) is always there: a tap posts the card after the newest message, or leaves it where it already is, and brings it into view (from its top when it is taller than the view, however far the reader had scrolled); nothing is sent, the coach is not called, and the draft stays, even while the coach works. While the taste question is open (D127), **Taste words** (a chevron after its label, up while open) and **Need help?** (an ink-muted help icon) follow it. Taste words opens a panel on a line of its own right above the composer: surface inside a 1 px line, radius 12, 8 px sides; tabs for Acidity, Sweetness, Bitterness, Body and Finish (48 px, 15 px at 600, the current one in the accent with its indicator, scrolling on a phone), the group's question in ink-muted body-small ("Does it make your mouth water?"), and its words as chips drawn like option chips (48 px, radius 24, 16 px, outlined in line; a word in the draft fills with the accent and a check). A tap puts the word into the composer's draft after a comma ("short" goes in as "short finish") and a second tap takes it out; the composer does not take the focus, so a phone's keyboard stays down, and nothing is sent until Send. Need help? opens a dialog, "How to taste": a sip, then what to notice (acidity, sweetness, bitterness, astringency, body, the finish, each as a question), "There are no wrong answers. Say what you notice, in any words." and "Your last shot is the best guide: compare the two, and say what changed.", then **Got it** (contained).
- **Usage sharing's card and notice** (`src/ui/usage/UsagePrompt.tsx`, D212): only in a build with Clarity's project, until this device answers. In the chat it comes first in the prompt row, on a line of its own the full width of the composer's lane, 8 px above Stats; before there is a chat (no key, no bag) it sits 16 px under the empty state's panel, as wide as it (at most 460 px). Either way it is outlined Paper (surface, a 1 px line, radius 16, 12 px padding), a section named "Usage sharing". The card (ask first, D211) has "Help improve CafAI?" in subtitle at 600 (an h2), 4 px over its sentence; the notice has the sentence alone. The sentence is body-small, in ink. Then, 8 px down, one wrapping row with 8 px gaps: **Yes, share** or **OK** (contained, 48 px) and **No thanks** or **Turn off** (text, 48 px), and at the row's end "What is shared", a link in body-small in the accent to the README's Privacy section, which inside Decaid opens the system browser. It first shows while no coach turn or shot runs, then stays put until answered, so nothing moves under a thumb; nothing waits on it. On a phone on its side it scrolls with the prompt row, so the composer stays whole. It is never one of the conversation's messages, so it is never stored, exported or sent to the coach; in the chat it is under the chat's `data-clarity-mask` (D214).
- **Following**: the thread keeps the newest message in view as content arrives, unless the barista scrolls up; then x-chat's scroll-to-newest button appears at the bottom of the thread.
- **A new bag** (D116): its chat opens on "Which coffee is it?" still to answer, so the thread shows from that card's top, not its end, and stays there while the rows under it grow (the card's own rows arriving, the stats card's numbers), until something newer lands, the barista acts (taps a card, sends a message) or scrolls to the end; then it follows as above. "Newer" is the thread's newest row as CafAI hands it to x-chat, which draws a new thread a moment later. A barista who scrolls the held card is reading it: the thread stops following until they act or reach the end. When the stats card shows (the first time the chat shows in a session), it is still the newest row, below the card.

### Cards

All cards are outlined Paper: surface, a 1 px line, radius 16, 12 px padding (16 px for settings sections, 24 px for empty states), 4 px above and below in the chat. Titles are `subtitle` at 700; names in lists and questions at 600. Emphasis is a full border. A card that is set aside (a starting profile not picked, an undone version) never vanishes and is never faded with opacity: it takes ink-muted, which the contrast sweep checks.

- **Shot card**: a header (an accent cup icon, "Shot 60.6 s" in subtitle at 700, " · Kiambu AA v4" in ink-muted body-small); four metrics in a grid of columns at least 104 px wide (16 px between columns, 8 px between rows): **Dose → yield**, **Ratio**, **Peak pressure** ("5.4 bar at 60 s"), **First drop**, each a `label` over a `metric`; a sparkline of pressure and flow (48 px tall, up to 360 px wide, the same 0-12 scale, 2 px lines with round joins, pressure on top, a 1 px line as its baseline, the time from the pour's start, D182) with its two legend keys stacked beside it, and on the newest shot's card only a **Graph** text button (accent, chevron, 48 px) to the full graph; under the lines, when the card's question names a shot (D178-D180), that shot's flow and pressure as 5 px bands with round ends in `graph-flow-guide` and `graph-pressure-guide`, the time running to the longer of the two, and a third key: a 12x6 band in `graph-guide` and "Previous shot" ("Last shot of Red Brick"). On a card at least 372 px wide inside its padding (a tablet, a phone on its side) it sits under the other two keys when its whole name fits in 9.5em ("Previous shot", "Last shot of Santos"); a longer name ("Last shot of Kiambu AA" and up), and any name on a narrower card (a phone upright), takes a line of its own 4 px under the curves, from their left edge, the name with the card's width and cut only beyond it, so the key never squeezes the curves and the coffee's name reads whole: beside Graph they keep 155, 125 and 85 px at 390, 360 and 320 px wide, and their 360 px on a tablet, as without the key (D192, D208); the line makes a tablet's card 14 px taller. The card measures its own width and the name as it sets on one line, on a copy out of sight and out of the layout, never the key where it is, so the key cannot swing between its places; the rule counts Graph whether the card shows it or not, so a card's key keeps its place as Graph moves on to the newest card; screen readers hear the curves as "Pressure and flow during the shot, with the pressure and flow of your previous shot under them", described "Previous shot: 28.1 s, peak pressure 9.0 bar."; possible channeling in warning with a warning icon; once Decaid's Visualizer plugin has uploaded the shot, **On Visualizer** (D121): a text button in the accent, 48 px, 4 px down, with the "opens elsewhere" icon after its label, that is a plain link to the shot's page on visualizer.coffee, which Decaid opens in the system browser (only a Visualizer shot page is ever linked); and "Compared with your previous shot?" (ink-muted body-small; a bag's first shot asks "Compared with your last shot of <coffee>?" and the very first "Compared with the coffee you usually enjoy?", D126) over five words in one row the card's width, **Much worse**, **Worse**, **About the same**, **Better**, **Much better**, on the Mode control's raised track (radius 14, 4 px padding and gaps): segments at least 48 px tall, radius 10, 15 px labels at 600 in ink-muted that wrap inside their segment on a phone (About the same in three lines at 390 px); the chosen one is surface with an ink label and the hairline shadow; it behaves as a radio group (one Tab stop, About the same until there is an answer; the arrow keys move it as in any radio group, right and down to the next word, towards Much better). A card rated with stars before D126 says "You rated it 4 of 5 stars." (ink-muted body-small) instead and asks nothing, even when a newer build also left words on it.
- **The shot card's TDS** (`parts/ShotTds.tsx`, D162-D164, D169): a fifth cell in the card's grid of numbers, "TDS" (`label`, ink-muted) over "+ Add" (body at 600 in the accent, an 18 px plus), the whole cell one button 48 px tall whose box reaches 3 px into the gaps above and below and 8 px into the gap between columns at each side, so its row stays 42 px tall and its text lines up with the other numbers'; radius 12, MUI's hover only under `(hover: hover)`, and the focus ring for a keyboard only (the cell takes the focus back only when a keyboard opened the field). On a tablet the grid's empty fifth column holds it, so the card does not grow; on a phone it takes a row. A tap opens, across the card under the numbers, an outlined field 136 px wide and 48 px tall labelled "TDS" (raised), "%" in ink-muted at its end, in tabular figures, the decimal keyboard with Done; then **Save** (contained), **Remove** (text, only while a reading is being changed) and **Cancel** (text), 8 px apart and wrapping; under them a body-small line in ink-muted (what to type, the dose and the yield the EY comes from, when the coach hears it), or why a number is not a TDS, in the error colour as an alert. With a reading, TDS ("9.25 %", two decimals, a 16 px edit icon in the accent after it; the cell is the button) and EY ("20.8 %", one decimal, or a dash) start a row of their own in the card's metric style; under them, in body-small, why there is no EY (ink-muted) or, in the warning colour after a warning icon, that an EY over 30 % is more than coffee gives up. While the coach works, Save and Remove are held and typing never is. A number keeps its unit at a line's end (a no-break space). With Show TDS and extraction off (Settings > Display > Shot cards, D246) the cell, a reading, its EY and the note under them are left out of every card, and History's shot line ends at the peak pressure; a reading given stays stored, and the coach still hears it.
- **Change card** (the coach's proposed change): the summary as its title; each change line in `body` as "Grind: 12 → 11" with the label and the old value ink-muted (the old value struck through), an ink-muted arrow icon read as "changes to", and the new value in ink at 600; by-hand steps after an accent hand icon at 600. While pending it has a **2 px accent border**, a muted line saying what Confirm will do ("Confirm saves this as v5 and loads it onto the machine."), then **Confirm** (contained, 24 px sides) and **Not now** (text). Afterwards the status replaces the buttons: a progress bar while loading, a success check with "Saved as v5", or a muted "Not applied. Nothing changed on the machine. Changed your mind? Ask the coach for it.", or an error line ("Undone. Back on the previous version." only in chats from before Undo went, D300). An earlier version brought back is a change card like any other: "Go back to v2", its first line "The recipe of Kiambu AA v2", then what moves (D301). The reasoning ("Why:", "What it changes:", their labels ink-muted) comes last, under a 1 px line, so even the longest card keeps Confirm in view when it lands at 962x602.
- **Starting profiles** (template cards): a list of cards 8 px apart; each has the name (subtitle at 600) and a small confidence chip (outlined: success for high, accent for medium, default for low), "style · shape" in ink-muted, the reason, and at the right **Use this** (contained, 48 px; a text button once a choice is made) or "In use" in the accent with a check. The chosen card gets a 2 px accent border. The others, once one is picked or the suggestions are set aside, keep their place in ink-muted: the name and the reason muted, the confidence chip muted with a line-colour outline, and Use this a disabled text button.
- **Which coffee is it?** (the bean card, `parts/BeanCard.tsx`, D115, D279): the first row of a new bag's chat, a section named by its title, "Which coffee is it?". A new coffee comes first: under the title, in ink-muted body-small, "A new coffee? Take a photo of the bag or type its details, or describe it in the chat.", then, 10 px down, **Photo of the bag** (contained, a camera icon before the label, its own spinner while the photo is made ready) and **Type the details** (tonal, a note icon before the label), 8 px apart, wrapping; both work while the library's coffees load and when Decaid is away. In a view under 500 px tall (a phone on its side) the buttons come 6 px under the title and the line 8 px under them, so the view holds the card's title and both buttons. A file that is not a photo, or one CafAI cannot open, puts a warning notice right under these two ("That file is not a photo. Take or pick a photo of the bag."); a photo the coach's model cannot read leaves the card open, with the reason in the chat. The photo goes through a hidden file input. While Decaid's coffees are read, a line 12 px under the buttons says "Looking in Decaid's beans…" in ink-muted body-small after a 16 px spinner, 10 px apart, as a status region (`role="status"`). The coffees of Decaid's bean library come under a 1 px line, 12 px down, with a heading of their own, "Already in Decaid's beans" (subtitle-small at 700), which names their list; they are plain rows inside the one card, not cards of their own, so more of them fit on a small screen: rows divided by 1 px lines (none above the first), 6 px above and below each. A row is the coffee's name (subtitle at 600, line height 1.3) and under it, in ink-muted body-small, its roaster and "Roasted 3 Sep 2026" joined by a middle dot; at the right, 12 px away, **Use this** (tonal, 48 px, 16 px sides: a quieter choice than the new coffee's photo). Every row's button shows "Use this" and is named "Use this: <coffee name>, roasted <date>" (without the date for a batch that has none), so a screen reader that lists the buttons alone hears which coffee, and which roast when two batches of one bean are listed. With no coffee in the library, the line, the heading and the rows are not drawn. Answered, the card stays where it was, closed, without its hint: where the answer's button was, the answer in the accent with a check ("Picked" on its row, "Photo of the bag", "Type the details"; "Something else" on a card answered before Type the details was offered); the picked row is marked current (`aria-current`), and the other choices keep their place in ink-muted, as disabled text buttons. A message typed in the chat sets the card aside, and it says "Set aside: you described the bag in the chat." under its title. On a phone on its side the view holds the card's title and the new coffee's buttons; the library's rows are a scroll below.
- **The bag's details** and **Check the bag's details** (the details card, `parts/BagConfirmCard.tsx`, D120, D278, D279): the coach's next row once a photo is read (the chat shows "Reading the bag…" with an indeterminate bar meanwhile), titled "Check the bag's details", or once Type the details is tapped, titled "The bag's details" and blank. The chat shows a card a tap opened from its start, however tall. While open it has the **2 px accent border**, "Read from your photo. Fix anything that is wrong, then confirm." (or, typed, "Type what the bag says. Only the name is needed; leave blank what it does not say.") in ink-muted body-small, then the fields in a grid of columns at least 220 px wide, 12 px apart: Name, Roaster, Origin, Producer or farm, Variety, Altitude and Process (outlined text fields, labels always raised, 48 px, each taking at most what CafAI keeps of that detail, 40 characters for the name; typed, an example as the placeholder, "e.g. El Paraíso"), Roast level (a native select: "Not on the bag" and the five levels), Roast date (a date field), Tasting notes across the whole width (up to four rows) and Other details across the whole width (two to six rows, at most 500 characters, its placeholder "Anything else: a lot, the harvest, a fermentation, your own notes"). A blank name shows "Needed: it names the profiles." and holds **Confirm** (contained, 24 px sides) disabled; in the error colour at once on a photo's card, and on a typed card only once the barista has been to the name and left it blank. Confirmed, the fields give way to the details as text: the name (subtitle at 600), then roaster, origin, "Produced by <producer>", variety, altitude, process, "light roast" and "Roasted 28 Sep 2026" joined by middle dots in ink-muted, then "Tasting notes: …", "Other details: …", and "Confirmed" in the accent with a check; the border goes back to the 1 px line. Set aside by a typed message, the card turns ink-muted and says "Set aside: you described the bag in the chat. These details were not saved." over what was typed. What is typed is kept on the card in the chat half a second after a change, as a field is left and as the card goes, so the card comes back with it after another screen, another bag or a reload.
- **The new bag screen's line** (`shell/HeldRunAlert.tsx`, D277): while a bag has no starting profile yet, a run the machine starts stays off the screen, and an info alert at the top of the coach's pane, above the bag header, 8 px down and 12 px from the pane's sides, says what runs in bold ("A shot is running.", "Steam is running.", "A flush is running.", "Hot water is running.") and then "You are setting up a bag, so CafAI stayed on this screen.", said to a screen reader from a status region always in the page (`HeldRunStatus`), filled while the line shows; at its right a text button in the alert's own ink names the view (**Open the shot**, Open Steam, Open Flush, Open Hot water, 48 px) and a 48 px dismiss. It goes when the run ends, or for this run once dismissed. Coming or going by itself, it guards the main pane's taps for 350 ms (`TapGuard`), as the app's own switch does; dismissed, or with a screen the barista changed, it does not. On a phone it takes the live strip's place while it shows; dismissed, the strip is the way to the shot.
- **The grinder card** (`parts/GrinderOfferCard.tsx`, D125): the coach's offer to add a grinder the barista named, which is not linked, to Decaid's grinder library; a section named "Add your grinder to Decaid". While open it has the **2 px accent border**: the title "Add Niche Zero to Decaid's grinders?" (subtitle at 700), what the coach heard in ink-muted body-small ("Burrs: 63 mm conical. A numbered dial, in steps of 0.5."), a body-small line saying what Add does ("Decaid and your other skins will list it, and CafAI uses it from then on.", or that without its step size the coach gives directions only), then, 12 px down, **Add to Decaid** (contained, 24 px sides; a spinner and "Adding…" while it works) and **Not now** (text), 8 px apart. A failed Add says why under that line in the error colour, as an alert ("Couldn't add it: … Try again, or tap Not now."), and the card stays open. Answered, the buttons give way to "Added to Decaid's grinders: CafAI uses Niche Zero now." or "Decaid already had Niche Zero: CafAI uses it now." in the accent with a check, or "Not added." in ink-muted, and the border goes back to the 1 px line. Set aside by a typed message, the card turns ink-muted and says "Set aside: you typed in the chat instead. Nothing was added."
- **Fun fact** (`parts/FactCard.tsx`, D202): an outlined card in an assistant row of its own, between the coach's line on a shot and its taste question: "Fun fact" in `label`, ink-muted, over the fact in the chat's 16 px text through RichText, then "Source: sca.coffee" in body-small, ink-muted, when there is one. No icon, no accent, nothing to tap: a nicety beside the cards that ask for a tap.
- **Empty states** (no API key, no bag): one card centred in the pane, at most 460 px wide, 24 px padding, centred text: a 40 px accent icon, a `title`, a muted body-small sentence, then a single contained button ("Open Settings", 48 px; "New bag", 56 px with 32 px sides). Under it, 16 px down, usage sharing's card or notice until this device answers (see Chat).
- **Settings' cards**: outlined Paper as every card, with 16 px padding and the title in subtitle at 700 with 8 px under it (an h3 in a tablet's group pane, under the group's h2; an h2 on a phone's group page, under its h1), each a region named by its title. Which group holds them and how they sit there is Settings' own (see Settings, below).
- **History**: a header ("History" in `title`, tonal **Export** and **Import**; 16 px sides, 12 px above, 8 px below, a line under it), then a column with 16 px padding in which the bags sit 8 px apart. A bag is a card holding one 64 px row button: its name (subtitle at 600) and details (ink-muted body-small) on the left, the shot count and the date on the right, an ink-muted chevron. A version card carries a small status chip (Active filled in success only on the one version on the machine, Current outlined on a bag's version in use that is not, Superseded outlined, Undone outlined in warning, on versions from before Undo went; D305) and dated shot rows separated by 1 px lines, their facts joined by middle dots; a shot that has a Visualizer link ends its row with **On Visualizer**, as on the shot card, at its own width. The card of the version on the machine has a 1 px success border. An undone version's card is in ink-muted throughout, its Undone chip still in warning.

### Chips

- **Option chips** (answers to the coach's questions, `parts/OptionChips.tsx`): 48 px tall, radius 24, 16 px labels, wrapping 8 px apart under the question (subtitle at 600, 8 px above the chips). At rest a chip is outlined with an ink label; chosen, it fills with the accent, its label on-accent, with a check icon. **Other** is always last, with a pencil icon, and opens a 48 px text field ("Describe it in your words"); a multi-select question, or Other, adds a contained **Send**. A single-select answer is sent on the tap. Once answered or set aside, the chosen chips stay filled and the rest turn to ink-muted with a line-colour outline: still disabled for screen readers, never faded. Only an open question waiting on the coach keeps MUI's faded disabled chips, because its answers come back. As built, the resting chip's outline is MUI's default outlined-chip grey (#616161 in dark, #bdbdbd in light), not the tinted `line` the mockup draws: prefer `line` for anything new.
- **Status chips**: small (24 px tall, 15 px text), not tappable, outlined or filled in a status colour, for confidence and version status. Never a button in disguise. A chip outlined in a status colour or the accent draws the outline in that colour, opaque (MUI's is 70%), so the sweep's 3:1 for chip outlines holds.

### Notices, alerts and dialogs

- **Notice** (a line from the app itself in the chat, `parts/Notice.tsx`): a small icon and body-small text. Info is ink-muted, icon and text; success, warning and error put the icon in their colour and keep the text in ink. With progress, a rounded bar sits under the line, indented 28 px to align with the text, with an optional caption at the right ("Try 2 of 3"), at most 480 px wide. The budget's notices (D240) are notices: "The coach has used $4.02 of your $5 budget this month." in the info tone at 80 %, "This month's coach spend reached your $5 budget." in the warning tone at 100 %.
- **The pause card** (`parts/BudgetPausedCard.tsx`, D240): in the coach's reply's place while the budget pauses it, outlined Paper (surface, a 1 px line, radius 16, 12 px padding), a section named "The coach is paused": a 20 px pause mark in the warning colour beside the line in body-small and ink ("The coach is paused: this month's spend reached your $5.00 budget. Raise it in Settings, or it starts again on 1 November."), then, 12 px down, **Open Settings** (contained, 24 px sides), which opens Settings > Coach with the usage card brought into view.
- **Alerts**: MUI Alerts with plain-word messages that name the next step, all standard, with MUI's tinted fill: the machine alert under the top bar (a failed command, a device error, the connection, the machine's error, water, gateway mode, the scale; see The machine alert) and the old-engine warning under it, the coach's error banner (with Retry and a 48 px dismiss), and the API key's and the bridge's saved and failed messages in Settings. A Settings card that applies as it changes says what a change did in the line under it instead (see Settings).
- **Dialogs**: only for confirming a destructive step (Forget the API key), an export's result, adding a grinder to Decaid (D125), How to taste (D127), What's new (D248, as How to taste: the version's notes as headings, paragraphs and bullets in body, "Released 23 Oct 2026" over them, Done) and the log view (D139, full screen; see The log). A short title, a sentence or a short form, then the actions at the right: the quiet choice as a text button, the decisive one contained ("Forget key" in error; "Done", "Add to Decaid" and "Got it" in the accent).

### Settings

`src/ui/settings/SettingsScreen.tsx` (D232-D236; `docs/superpowers/specs/2026-10-24-settings-layout-design.md`): Settings' own list of seven groups (`SettingsList.tsx`, the groups named in `groups.tsx`) and the group chosen (`GroupPage.tsx`, each group's cards in `groups/`), laid out as the shell is (`src/ui/shell/screenMode.ts`, so a keyboard shortening a tablet never turns its panes into a phone's pages mid-sentence). It is Settings' own first column, not an app-wide sidebar, and it opens a group as History opens a bag. Each group has its own address: `#/settings/coach`, `/grinder`, `/drinks`, `/machine`, `/display`, `/data`, `/about`; one this build does not know is the list.

- **The groups, in order**: **Coach** (Where the coach runs; Anthropic API key, only while the coach runs on Anthropic, D140; Model and replies; Usage and cost, only with a spend service, D239), **Grinder** (Your grinder), **Drinks** (Steam, Hot water and Flush, one card each, D235), **Machine** (Sleep and wake; Machine care), **Display** (Appearance; Units; Shot cards, D246; Screensaver), **Data and privacy** (Backup in Decaid; Your data, D244; Share usage, only in a build that shares, D212; Log), **About** (CafAI and Decaid, with What's new and Report a problem, D248).
- **Tablet**: the list is a first column, 280 px wide (300 px from a 1200 px window) with a 1 px line on its right, beside the chosen group's pane; each scrolls inside itself. `#/settings` alone shows the group opened last in this page's life, else Coach, and puts that group in the address with a replace, so Back is no trap. The Settings place in the top bar stays current on every group.
- **Phone**: `#/settings` is the list alone, at most 760 px wide, each row ending in an ink-muted chevron; `#/settings/<group>` is the group's page under a 57 px header as Machine care's: a 48 px back arrow (ink, radius 12, named "Back to Settings", a link to the list) and the group's name in `title` as the h1, a line under it. The page scrolls under its header, and the tabs stay, Settings current. A window that crosses the line keeps its route: the tablet's pane becomes the phone's page, and the other way.
- **The list**: a navigation named "Settings": the h1 "Settings" in `title`, then the search field (D236), then the rows, 4 px apart, 16 px under the column's top and 12 px from its sides. Each row is a link at least 64 px tall, radius 14, 10 px padding: a 40 px icon tile (radius 12, raised, the group's Rounded icon at 22 px in ink-muted), 12 px, the group's name (`subtitle2`, 15 px at 600) over its status line (`caption`, 13 px, ink-muted; one line, or two where a tablet's column has no room, each fact kept whole so a line breaks only after a middle dot, cut with an ellipsis after two), and at its end the dot and, on a phone, the chevron. The chosen group's row is the accent on the accent wash, as the current place in the top bar: its name in the accent, its tile filled with the accent and its icon in on-accent; never a stripe down its side. Hover tints a row only under a pointer. A row is named by its group and described by its status line. One tab stop: the chosen row (the first on a phone's list), then the row last focused; the arrow keys, Home and End move the focus between the rows, round the ends, and Enter opens the group.
- **Status lines and dots** (D236): each row's line says how its group stands (`groupStatus.ts`, read in `statusReads.ts` from what the screens already read, never a read or a poll of its own): "Opus 5.5 · $1.84 this month", "Niche Zero · 14", "Steam 50 s · Water 50 ml · Flush 10 s", "Sleeps after 30 min · Next wake 06:30", "Dark · Crema · °C", "Backed up 5 min ago", "CafAI 0.1.3 · Decaid 0.9.0"; while there is nothing live to say, the group's plain contents ("Where it runs, model, usage", "Steam, hot water and flush"). An 8 px dot in the warning colour sits at the row's end when the line says something needs the barista ("No key yet", "Paused: budget reached", "Descale due", "Backup paused", "Decaid 0.8.6 is older than checked"); the words always say it too.
- **Search** (`SettingsSearch.tsx`, `settingsIndex.ts`, `revealSetting.ts`, D236): a search landmark between the list's title and its rows, on the tablet's column and the phone's list alike. The field is 44 px (the clear button keeps 48 px by reaching past it), radius 12, raised, no outline at rest, a search icon and "Search settings" in ink-muted, 16 px text, a 2 px accent border while focused (a border, since Chromium 91 draws outlines square); **Clear the search**, a 48 px icon button, once there are words. The input is a combobox. Its results stand in for the rows and are drawn as them (64 px, radius 14, the group's icon tile, the setting's name in `subtitle2`, which may wrap, over the group's name in `caption` and ink-muted, 4 px apart), at most eight, best first; the chosen one has the hover tint and an inset 2 px accent ring. No match says `No setting matches “zzz”.` in body-small and ink-muted, as a status, and a hidden status says how many were found. The arrow keys choose a result, round the ends; Enter opens it, or the best; Escape or Clear the search brings the rows back; the words stay while Settings is open. Opening a result goes to its group's address (a phone's page), brings the setting into view in the group's own column, focuses it and washes its card.
- **A group's pane** (tablet): its own scroll, 20 px from the top and the sides (28 px sides from a 1200 px window): the group's name as an h2 in `title`, 4 px over one line in body-small and ink-muted saying what it holds ("When the machine sleeps and wakes, and how to keep it clean."), then its cards 16 px under the line and 16 px apart. From 840 px of the pane's own width (`useOwnLayout`: the 962x602 tablet's pane, 682 px, is one column; the 1280x800 tablet's, 980 px, two) the cards sit in two columns 16 px apart, top-aligned, as the group shares them out (`CardColumns` in `groupLayout.tsx`: Coach's source and key, then its model; Machine's two side by side; Display's appearance, then units and the screensaver; Data's backup and sharing, then the log). Under it they sit in one column at most 760 px wide, the first column's cards first. A group of one card (Grinder, About) keeps to one column of at most 760 px. A phone's page is one column whatever its width: its line, then its cards, 16 px padding.
- **Saving** (D234): every control applies as it changes. No card has a Save but the credentials' (Save key, and the bridge's Save for its address and code), which are never saved half typed. Model and replies and Your grinder say what a change did in one line under the card, in body-small, 8 px down, kept at its height while empty, a polite status: "Saved." in the success colour for 3 s, or "Could not save the grinder: <why>. Try again." in the error colour until a later change saves. How the coach replies and Finer is say "Saved." in that line too, unless it holds the card's own failure; their own failures stay under them. The budget has the same line under its controls ("Could not save the budget: <why>"). When Decaid's backup lands with Settings open, the open group's cards open again and read it. The model and fun facts save as they are picked (fun facts written only once chosen on this device, D198); a grinder picked from Decaid's list, and a preset grinder's setting, at once, so a pick links at once; the typed grinder name and setting when their field is left and on Enter, as the drinks' steppers take a typed value. A value left as it was saves nothing, and each save carries the whole card, so a later one carries an earlier one that failed; the coach re-reads its settings after each. A key pasted into a typed field is taken out by storage, and an info Alert under the line says "That looked like an API key, so CafAI took it out. Keys go in Settings > Coach." (D37). A pick brings the setting and the line into view, scrolling the group's own column only. The other cards applied at once before, and still do.
- **Coach > Model and replies** (`ModelCard.tsx`): **Model**, a 48 px native select of the models with their prices, always with their cents ("$0.10", D242), the chosen one's note and price as its helper text (a model no longer offered stays chosen, listed as such; while the coach runs on the computer a line says the prices do not apply), then **How the coach replies** (`EffortRow.tsx`, D243): a `label` over the Mode control's track with three segments, **Quicker**, **Balanced** and **Thorough**, Balanced until someone chooses, the chosen one's trade in body-small and ink-muted under it ("Thorough thinks longer: better on a hard dial-in, and it costs more."; on the computer "uses more of your plan" and "Claude Code on your computer follows it too."), held with its segments' words greyed and no outlines, saying why, on a model that takes no effort; it saves at once with its own line under it on failure; then **Fun facts** (`FunFactsRow.tsx`, D198), a 48 px native select with the chosen one's line as its helper text (the Bridge's own line for the web search while the coach runs on the computer).
- **Coach > Usage and cost** (`UsageCard.tsx`, `BudgetControls.tsx`, D239, D240): in the second column under Model and replies. On the API key: the month's estimated cost in `readoutLarge` ("$1.84"), "estimated this month · 412 k tokens · 63 replies" in body-small and ink-muted; a 56 px row of slots over a 1 px line, one per day of the month, the days so far as bars rising from the baseline, 3 px apart, radius 3 at the top, in the accent, today's in ink, the tallest the scale and any spend at least 2 px, each named for assistive tech ("12 Oct: $0.08"), "Each day this month" under them; three raised tiles (radius 12) for Today, Last month and All time, a `label` in ink-muted over the figure at 600; **What it went on**: Replies to you, Replies after shots, Bag photos and Web searches, each a name and its cost at the ends of a row over a 6 px meter (raised track, the accent's share); then the budget and, last, the footnote in body-small and ink-muted ("Counted on every device that uses this Decaid, at Anthropic's prices of 24 Oct 2026. Your bill is in Anthropic's Console."). The accent marks a measure here, the one place it does (the owner's choice, D239). **Monthly budget**: the drinks' stepper in whole dollars, its empty field "None" (placeholder) with **No budget** (text) beside it; a meter of the month's spend against it, success, warning from 80 %, error at 100 %, its percent beside it in words ("37 % of $5.00"); **Pause the coach at the budget**, a switch in a 48 px row, held while there is no budget, its line saying what it does or, while paused, when the coach starts again. While the coach runs on the computer the card is **Usage**: "The coach runs on your Claude plan, so there is nothing to pay per reply.", the plan's use this 5 hours and this week as meters with their percent and when each resets, then the month's and today's tokens and "≈ $1.84 on the API" in the tiles; "The plan's limit is reached for now. The coach answers again once it resets." only while Claude Code says no and a window at 100 % has not started again; the plan's block is left out when the bridge cannot be reached. What it went on and Monthly budget are titled one level under the card's title (h4 in a tablet's pane, h3 on a phone's page), as a drink card's On screen; the budget's "Saved." line sits under its controls.
- **Grinder > Your grinder** (`GrinderCard.tsx`, D62, D125): **Grinder from Decaid**, a native select over Decaid's grinder library with "Not in Decaid's list" last and the line on what CafAI will use as its helper text, or, with nothing to pick, the typed **Grinder**; **Current grinder setting** (typed, or a list for a preset grinder); **Finer is** (`GrinderDirectionRow.tsx`, D241), a `label` over the Mode control's track with **Lower numbers** (the default) and **Higher numbers**, "So the coach turns the dial the right way." under it in body-small and ink-muted, or, with no grinder named, held with nothing chosen and "Name your grinder first."; it is the grinder being saved, else the one saved (before any, the name typed), saves at once and says "Saved." in the card's line, and the same grinder linked or unlinked keeps its answer; then **Add a grinder** (text, a plus icon; there once Decaid has answered with its grinder library) and, while Decaid runs DYE2, **Edit grinders in DYE2** (text, an edit icon, a link to DYE2's Grinders page), 8 px apart, with a success Alert under them after an add ("Added Niche Zero to Decaid's grinders, and picked it."); last, "The coach uses your grinder and its dial setting to say how far to turn it." in body-small and ink-muted. Add a grinder opens a dialog, "Add a grinder to Decaid": a line saying Decaid and the other skins will see it too; Grinder, Burrs (optional) and Dial (a native select: Numbered dial or List of settings), 48 px fields; then Smallest step and Big step (optional), side by side from 600 px, over "CafAI turns the dial in these steps. Not sure? Leave them empty and the coach gives directions only.", or Settings, finest first ("With commas between them, as the grinder shows them."); a field to fix says why under it; then **Cancel** (text) and **Add to Decaid** (contained; "Adding…" while it works).
- **Fields** throughout: outlined text fields and native selects, 48 px tall, radius 12; switches at MUI's size in 48 px rows whose labels toggle them too; secondary actions tonal.

### Appearance controls

`src/ui/settings/AppearanceSection.tsx`, Settings > Display's first card. Changes show on every screen at once and are saved with the other settings.

- **Mode**: a three-part segmented control, **Dark · Light · Auto**, each with its icon, on a raised track (radius 14, 4 px padding and gaps). Segments are 48 px, radius 10, 15 px labels in ink-muted; the chosen segment is surface with an ink label and a hairline shadow. Helper text: "Auto follows this device's light or dark setting."
- **Tint**: a radio group of eight cells in four columns (10 px between rows, 6 px between columns). Each cell is one button: a 48 px circle, the tint's accent as a 9 px ring around its background (both as the current mode draws them), over its name in `label`. Custom's ring is a conic wheel of the slider's hues. The chosen cell gets the one ring (section 4) and an ink name; the others are ink-muted. A press scales the circle to 0.94. Arrow keys, Home and End move between the tints. A name that wraps on a narrow phone ("Cold Brew" at 320 px) grows down from the top of its cell, so the circles of a row stay level.
- **Custom hue**: a slider, 0 to 359, on a 30 px fully round rail whose gradient is 13 hex stops at OKLCH L 0.76, C 0.11 (every 30°, in both modes), with the thumb travelling between the centres of the rail's round ends. The thumb is 36 px: the current accent inside a 4 px white ring, with a soft shadow, a 48 px touch area, and an accent halo while dragged. Dragging previews every hue live and saves where it stops; it selects Custom.
- Helper text: "The tint colours the buttons and tints the backgrounds. Shot graph colours never change: pressure green, flow blue."
- **Temperatures** (`TemperatureUnitRow.tsx`, D172): the first row of Settings > Display > Units (`UnitsCard.tsx`), the card after Appearance (beside it on a wide pane), which it left for that card: a `label` over the Mode control's track with two segments, **°C Celsius** and **°F Fahrenheit**, the symbol where Mode has its icon (17 px at 700, hidden from screen readers, each segment named by its word). Under it in body-small and ink-muted: "Readouts, settings and the coach use it. Decaid and your profiles keep °C." °C until someone chooses. It applies at once; a failed save says "Could not save the temperature unit: …" in an error Alert, the choice kept on screen for the session.
- **Clock** (`ClockRow.tsx`, D245): the Units card's second row, drawn as Temperatures: two segments, **24-hour** over "14:30" and **12-hour** over "2:30 pm" (the samples in body-small, ink-muted), 24-hour until someone chooses, no line under it. Every clock time CafAI shows follows it.
- **Shot cards** (`ShotCardsCard.tsx`, `ShowTdsRow.tsx`, D246): a card of its own after Units, only where the display choices can be kept: **Show TDS and extraction**, a switch in a 48 px row, on by default, with "On shot cards and in History, for a refractometer's reading." under it in body-small and ink-muted.

### Drinks

Settings > Drinks (`src/ui/settings/groups/DrinksGroup.tsx` and `DrinkCard.tsx`, D114, D124, D217, D222, D235), with the ranges, steps and labels in `drinkSettings.ts`: one card for each drink, holding what the machine runs it with (Decaid's preset, held while the machine runs, written to Decaid) and then what its screen shows (CafAI's, kept on this device and live whatever the machine does). Changes apply at once: there is no Save. The stepper and its reads and writes live in `DrinkFields.tsx` and `useDrinkPresets.ts`, read once for the three cards and shared with each drink's view (D147), which shows one drink's steppers under the same rules; the arrangement (one row per setting, or the label over the stepper) is the parent's to choose.

- **Help and status**: one line over the three cards, in body-small and ink-muted: "Changes go to Decaid at once. On screen is kept on this device." When the machine's settings cannot be changed it gives way to the reason, one at a time, as a status region: "Reading Decaid's drink settings…" until Decaid answers, "Connect the DE1 to change these." while no DE1 is connected, otherwise "Not while the machine is running.", so the screen's settings, never held, read as apart. The line keeps its height (one line from 600 px, two on a phone), so the cards never move when the machine starts. Without the screens' store (a preview) the cards have no On screen, and the line says only "Changes go to Decaid at once."
- **Cards**: one per drink, Steam, Hot water and Flush, each a card named by the drink, the machine row's icon (20 px, ink-muted) before its title. From 840 px of the pane's own width the three sit side by side, 16 px apart, top-aligned, each setting a `label` in ink-muted over its control (6 px), settings 12 px apart; under it (the 962x602 tablet, a phone) they stack 16 px apart and each setting is one row: the label in body-small and ink, the control at the end, 184 px wide (on the narrowest phones what the longest label leaves, the same for every row of the card), rows 8 px apart. Labels name only the setting ("Temperature", "Volume", "Time", "Flow"); every drink lists temperature first. Then, 16 px down under a 1 px line, "On screen" in `subtitle2` (an h3 on a phone's page, an h4 in a tablet's pane) over the drink's screen settings.
- **Stepper**: one outlined field, 48 px tall, radius 12. Less and More each fill 30% of it at its ends (at least 48 px), ink icons, a pressed button filling its end of the outline; between them the value in 17 px at 600 in tabular figures, its unit beside it on the same baseline in `label` and ink-muted ("150 °C"). The value is a spin button named for its drink ("Steam time"), its value text saying the unit in words ("50 seconds"); it opens the numeric keyboard (with a decimal point for flows), Up and Down step it from what is typed, and the two buttons are out of the tab order. Focus draws the 2 px accent outline.
- **Values**: a tap moves by the field's step (1 °C; 5 s for the steam and hot water times, 1 s for the flush; 10 ml; 0.1 ml/s for steam, 0.5 ml/s for hot water and flush), as do Up and Down, and leaving the field commits what was typed. Either is clamped into the field's range and rounded (whole numbers, flows to one decimal), and the field shows the result. Only a value that changed is written; a field left alone never re-sends or clamps what Decaid holds. A step at or past the end it points to does nothing, so a value Decaid holds outside the range never moves the wrong way.
- **In °F** (`drinkUnits.ts`, D173): a temperature shows in whole °F with "°F" beside it, and Decaid still keeps whole °C. A tap, Up and Down move one whole °C, so the value moves 2 °F, or 1 °F one time in five (275, 277, 279, 280…); a typed °F is set to the nearest whole °C, and the field shows what Decaid keeps (276 becomes 277). The minimum and maximum a screen reader hears are the °C bounds in whole °F (steam 275-320, 329 on a Bengle; hot water and flush 34-212), and the value is spoken "302 degrees Fahrenheit". Times, volumes and flows do not change.
- **Unknown values**: until Decaid answers, every field shows a dash (—), disabled and without buttons, and the line says "Reading Decaid's drink settings…". A field Decaid sent that CafAI cannot read stays a dash with "CafAI could not read Decaid's value." under it in body-small and ink-muted. A dash is never replaced by a made-up value.
- **Steam off**: any steam temperature below 135 °C (steam off in Decaid) reads "Off in Decaid" across the field in body-small and ink-muted, with no buttons and no note, so the drinks stay in line. Turning steam on or off is Decaid's.
- **No DE1, or the machine running**: every machine field and button is disabled in place, the values still showing in ink-muted (only the buttons fade), and the line says why. On screen stays live.
- **Saving and failures**: a write still on its way after 0.4 s says "Saving…" under its field; a quicker one never shows it. A failed write puts that field's old value back, outlines it in the error colour and says why under it in body-small in the error colour, as an alert ("Could not save the hot water volume: …"), until the field is written again; a write of another field is kept. A failed read shows "Could not read Decaid's drink settings: …" in an error Alert under the line, with **Retry** (a 48 px text button in the Alert's colour) at its end, and the fields stay dashes.
- **On screen: Animation**: a native select, 48 px, the drink's scenes by name, the default first and Simple last (Steam: Wand and spray, Whirlpool, Rosetta, Simple; Hot water: Pour, From above, Simple; Flush: Shower, Screen, Simple), named for its drink ("Steam animation").
- **On screen: Go back by itself**: a switch at MUI's size in a 48 px row, the label toggling it too, as Sleep when idle's; on by default. **After**, while it is on: the drinks' stepper, 5 to 60 s, 5 a tap, any whole second typed, spoken "seconds"; 10 s by default. Off, in its place: "The screen stays until you tap Go back." in body-small and ink-muted.
- **On screen: saving**: each change shows at once and is saved with the other settings, as the temperature unit is; a failed save says "Could not save the drink screens: …" in an error Alert in that drink's card, under its On screen, the change kept on screen for the session, until a later change saves.

### Sleep and wake

`src/ui/settings/SleepWakeSection.tsx` (D157-D160), its reads and writes in `usePresence.ts`, its words and sums in `wakeSchedule.ts`, the wake time's dialog in `WakeTimeDialog.tsx`. Settings > Machine's first card, beside Machine care on a wide pane. It edits what Decaid keeps and does; changes apply at once: there is no Save. No machine is needed to change them.

- **Help and status**: one line in body-small and ink-muted under the title, a status region: "Reading Decaid's sleep and wake settings…" until Decaid answers, then "Decaid keeps these and acts on them while it runs, with CafAI open or not. Changes go to Decaid at once." A failed read shows "Could not read Decaid's sleep and wake settings: …" in an error Alert with **Retry**, and nothing else.
- **Sleep when idle**: a switch, "Sleep when idle", at MUI's size in a row 48 px tall (a tap on the label toggles it too). On, under it "Sleep after" in body-small and ink with the drinks' stepper at the end, 184 px wide (1 to 240 min, 5 a step), then "Using the machine, or CafAI, starts the time again." in body-small and ink-muted; off, only "The machine stays on until you put it to sleep." While a wake time's window holds the sleep off: "A wake time keeps the machine awake until 07:30." The window is Decaid's `keepAwakeUntil`, which no write's answer carries: after every change the section makes (a wake time added, changed, switched or deleted, Sleep when idle, the minutes) it reads Decaid's settings again for it, and a read that fails takes the line away rather than keep a window Decaid may no longer hold (D209). The switch moves once Decaid has answered and is held meanwhile; the minutes show what was chosen while on their way ("Saving…" after 0.4 s, as the drinks); a failure puts Decaid's value back and says why under the switch or the minutes, in body-small in the error colour.
- **Wake times**: "Wake times" in subtitle2 (an h3), then, in body-small and ink-muted as a status region, "Next wake: tomorrow at 06:30." ("today at", "tomorrow at", a day's name, "next Thursday at"), "Every wake time is off." or "No wake times yet.". The rows, earliest first, a list with hairlines over, between and under them: each row a button at least 64 px tall (radius 12) that opens the dialog, holding the time in 22 px at 650 in tabular figures (ink, or ink-muted while off: never faded), the days and the window under it in body-small and ink-muted ("Weekdays · stays awake for 1 h"), and a 20 px edit icon at its end in ink-muted; at the row's end the wake time's own switch in a 48 px label, named "Wake at 06:30, Weekdays". Then **Add a wake time** (text, a plus icon), and while no machine is connected "Decaid can wake the machine only while it is connected." in body-small and ink-muted. A switch that fails says why under the list in the error colour; a wake time deleted elsewhere says "That wake time is no longer in Decaid: it was deleted elsewhere." and the list is read again.
- **The dialog**: "Add a wake time" or "Change the wake time", MUI's dialog at most 600 px wide, 16 px from a phone's edges (16 px sides inside), scrolling inside itself. **Time**: a `label` over the hour and the minute, two outlined native selects 48 px tall (00 to 23, 00 to 59) in the rows' 22 px at 650 in tabular figures, a colon between them, rather than the browser's time field, which shows the device's own clock ("06:00 AM" in US English) where CafAI writes times in the clock chosen; on the 12-hour clock (D245) the hour runs 12, 1 to 11 and an am/pm control drawn as the days' track follows the minutes, all on one line at 390 px, and Decaid still gets "HH:MM"; "The machine takes a while to heat, so set it a little before you want coffee." under them. **Days**: a `label` over seven toggles on the Mode control's raised track, closer set (radius 14, 3 px padding and gaps, 2 px on a phone upright; each day 48 px tall, radius 11 (12 on a phone), at least 44 px wide on a 390 px phone; "Mon" to "Sun" in 15 px, ink-muted; a picked day a surface pill at 650 in ink with the hairline shadow; each named by the whole day), over what they make in body-small and ink-muted ("Weekdays", "Mon, Wed, Fri", "Every day"), or "Pick at least one day." in the error colour, which holds Add. **After waking**: a native select, "Sleep when idle, as usual" or "Stay awake for 30 min" to "Stay awake for 12 h" (a window Decaid holds outside these offered as it is), its line saying what the window does, or that it does nothing while Sleep when idle is off. A new one starts at 06:00, every day, awake for an hour. Then **Delete** (tonal, error, at the start; changing only), **Cancel** (text) and **Add wake time** or **Save** (contained); "Adding…", "Saving…" or "Deleting…" while it works, every control held and the dialog kept open. A change sends only what changed. A failure keeps the dialog open with the reason in an error Alert.

### The key switch

In Settings > Coach > Anthropic API key, under the key's field and buttons (`KeyInDecaidSwitch` in `src/ui/settings/ApiKeySection.tsx`, D99): a switch labelled "Keep my API key in Decaid", off by default, on in the accent, at MUI's own size in a row 48 px tall; a tap on the label toggles it too. Under it, in body-small and ink-muted, what it costs: "So you do not have to paste it again after a Decaid update. Any device on your network can read Decaid's store, and Decaid's backups include it." With no key saved and the switch off, it is disabled and the line says "Add a key above before turning this on."; once on, it can be turned off with or without a key. It is disabled too while the choice is read or sent. It applies at once. A toggle that cannot reach Decaid goes back and says "Could not reach Decaid: …" in the error colour under the note, so the switch never shows a state that is not real. Forget key's dialog is unchanged; when Decaid cannot delete its copy, the section's message says so in plain words.

In Settings > Coach > Where the coach runs, with Claude on my computer chosen, last under the address, the code and the Test line (`SourceInDecaidSwitch` in `src/ui/settings/CoachSourceSection.tsx`, D229, D230): a switch labelled "Keep the address and code in Decaid", drawn as the key switch but **on** by default, and with a note in body-small and ink-muted: "So you do not have to type them again after a Decaid update. Any device on your network can read Decaid's store, and Decaid's backups include it." It is disabled while the choice is read or sent, applies at once, and a toggle that cannot reach Decaid goes back and says "Could not reach Decaid: …" in the error colour under the note. A toggle this device could not keep says the device's own sentence instead ("Could not save to this device. Try again."), with Decaid put back as it was. A Save whose copy Decaid did not take says "Saved on this device. Decaid can't be reached right now, so CafAI will copy it there as soon as it can." in the section's success Alert; a choice of the computer, or of Anthropic, whose copy or delete Decaid did not take says so in an info Alert ("Decaid can't be reached right now, so CafAI will delete its copy of the address and code there as soon as it can."). When the copy brings where the coach runs back while Settings is open, the choice, the address and the code show it at once, even while the screen is still reading, unless a field was being edited.

### Data and privacy

Settings > Data and privacy: the backup into Decaid, sharing usage with CafAI's developer, and the log (below), which share two columns on a wide pane, the log in the second.

- **Backup in Decaid** (`src/ui/settings/BackupCard.tsx`, 5.15), the line that was About's: how the backup stands, in body-small at 600: "Backed up to Decaid 4 min ago" (then "5 h ago", "3 days ago"; it counts on while the card is open), "Backup paused: <reason>" or "Not backed up yet", left out while CafAI does not yet know how the backup stands (a fresh page, until Decaid's record of the last backup is read). Under it, in body-small and ink-muted, what the copy holds: "CafAI copies your bags, versions, shots and settings to Decaid, so a new device or a Decaid update gets them back. Never your API key or the bridge's code: each has its own switch in Settings > Coach for that."
- **Your data** (`src/ui/settings/ExportCard.tsx`, D244): "Your bags, versions and shots, as a file to keep or move to another device. Never your API key." in body-small and ink-muted, then **Export** (tonal), the same export and dialog as History's (`src/ui/data/ExportData.tsx`); a failure says so under it in the error colour, as an alert.
- **Share usage** (`src/ui/settings/UsageRow.tsx`, D212), which was About's: only in a build with Clarity's project, a card of its own. A switch labelled "Share usage with CafAI's developer", drawn as the key switch (Keep my API key in Decaid): on in the accent, at MUI's own size in a row 48 px tall, its label toggling it too; under it, in body-small and ink-muted, "Screens, taps and coach steps go to Microsoft Clarity, with all text hidden." It is there on every device, under either rule, and reads on while the device shares: after a yes, or under the notice rule while nobody has chosen. It applies at once, with no Save; a change is the device's answer, so the card or the notice goes. The card and the notice say "Settings > Data and privacy turns it off."

### About

Settings > About > CafAI and Decaid (`src/ui/settings/AboutCard.tsx`): "CafAI <version>", then the Decaid lines (`src/ui/settings/AboutDecaid.tsx`, D96), all in body-small.

- **Versions**: "Decaid 0.9.0 (CafAI was verified with 0.8.8)" in ink, or "Decaid version unknown (not connected)" in ink-muted. A running Decaid older than the verified one adds, in ink-muted, "Older than the Decaid CafAI was checked against; update Decaid if something does not work."
- **Drift**: only when Decaid has sent something CafAI did not expect: 8 px down, "Decaid sent 3 things CafAI did not expect", then a bulleted list indented 24 px, one entry per line as "route or channel: field and what was wrong" (each kind once, at most 50), then **Copy report**, a 48 px text button in the accent. After a copy a status line says "Copied." in success or "Copying failed. Tap the text, select all, then copy." in error. The list is in ink, not a warning colour: it is a report to send, not an alarm.
- **What's new and Report a problem** (`WhatsNew.tsx`, `ReportProblem.tsx`, D248): 16 px under the Decaid lines, 16 px apart, at their own widths. **What's new in 0.1.3** (tonal, a page icon) opens the dialog of this version's notes from the changelog, and is left out when the version has none. **Report a problem** (tonal, a link to GitHub's new issue page with the versions filled in, the "opens elsewhere" icon after its label) with "Opens GitHub's new issue page with CafAI's and Decaid's versions filled in. It needs a GitHub account, and the issue is public." under it in body-small and ink-muted; inside Decaid also "If GitHub does not open, copy the address into a browser.", the address in a read-only 48 px field and **Copy** (text), with "Copied." or the failure as a status line.

### The log

Settings > Data and privacy's last card (`src/ui/settings/LogSection.tsx`, D139), in the second column of a wide pane, and the view it opens (`LogView.tsx`). A tool for finding out what went wrong, so it reads like one: monospace for what went over the wire, the app's own type for everything said about it.

- **Section**: the summary in body-small at 600, "214 entries since 21:04, 1.2 MB" ("Nothing recorded since 21:04." when empty), read every 2 seconds and at once after Clear (never on each entry, so traffic never re-renders Settings), then in body-small and ink-muted what the log is and that it holds the barista's words, 12 px above the buttons. **Open log** is tonal; **Share**, **Email**, **Copy** and **Clear** are 48 px text buttons in the accent, each with its icon, in one wrapping row 8 px apart (Clear wraps to its own line on a phone). A button that cannot work is left out, never shown disabled: Share without the browser's share sheet, Email inside Decaid (whose window opens no mailto: link); with both gone, a line in ink-muted says to copy the log and paste it. After Copy or a failed Share, a status line under the row: "Copied the whole log." in success, "Copying failed: this browser didn't allow it." or "Sharing failed. Copy the log instead." in error. A share sheet closed without sharing says nothing.
- **View**: a full-screen dialog over every screen, with no transition (screens swap in one frame), inside the safe areas. A top row: "Log" in h6, the count in body-small and ink-muted ("214 entries", ", paused", ", 55 shown" under a filter) and a 48 px close icon. Under it one wrapping row: the filters, four 48 px chips in a radio group (All, Decaid, Live frames, Coach; the chosen one filled in the accent, the others outlined; one tab stop, the arrow keys, Home and End move the choice and the focus), then **Pause** (tonal; "Resume" and "Resume (12 new)" while paused) and the same Share, Email and Copy. Below, the list scrolls inside itself, newest first, 200 rows at a time and **Show 200 more** at its end, which hands the focus to the first row it showed; a new filter starts at the top.
- **Rows**: one line each, 44 px tall (the log is denser than the rest of CafAI, like the phone's machine row), a hairline between rows, monospace at 13 px (12 on a phone): the time (ink-muted), ↑ sent or ↓ received (a screen reader hears "sent" or "received"), the channel (REST, WS or Coach, ink-muted), what (ink, cut with an ellipsis: it gives way on a narrow screen), the status (ink; error colour when it failed: an HTTP error, no answer, a socket error or close), and the size (ink-muted, right-aligned). A live frame's status says how many after it were counted ("frame +4"). Hover tints the row with MUI's hover colour, an open row with its selected colour, and focus draws a 2 px accent ring inside it.
- **An open entry**: under its row on the hover tint, in 12.5 px monospace that can be selected: its whole line in ink-muted (with milliseconds, time taken and size, and for a frame "the 4 frames after it on this channel were counted, not kept"), its headers in ink-muted, then the body in ink, JSON pretty-printed (as it came when re-printing would change a long number), wrapping anywhere; "No body." when there is none; a coach reply adds "Stream events" and the events as they came. A body over 4,000 characters is cut there, never inside an emoji, until **Show all 87.0 KB** (a small text button) beside "Share and Copy always have all of it."; the focus then goes to the body it opened, with the accent ring only from a keyboard.

### Machine care

Settings > Machine > Machine care (`src/ui/settings/CareSection.tsx`, D152) and the screen it opens, `#/care` (`src/ui/care/`, D152-D155): Decent's cleaning routine by how often, each step with its moment in Decent's video. A reference to read at the machine, so it reads like a printed card: plain steps, nothing that moves, the video only when asked for.

- **Card**: beside Sleep and wake on a wide pane, after it in one column. "What to clean every day, week and month, with Decent's video." in body-small and ink-muted, 12 px above **Cleaning guide** (tonal, the cleaning icon), a link to `#/care`. No Save. 20 px under it, 16 px apart, what sets the reminders (D187), each applied at once: **Your water** and **Intake filter**, outlined native selects 48 px tall with their labels raised and a helper line under each in Decent's words (Not sure first; "Under 30 ppm (distilled, RO, very soft)", "30 to 120 ppm", "Over 120 ppm"; "V1 (citric acid)", "V2 (baking soda)"), then **Remind me on the stats card**, a switch at MUI's size in a row 48 px tall whose label toggles it too, over what it does in body-small and ink-muted. A change that could not be kept goes back and says "Could not save that. Try again." in the error colour under them. The Care screen's "Set it in Settings" opens Settings > Machine and brings the card into view in the group's own column (D233).
- **Place**: the screen belongs to Settings: the Settings place in the top bar and the Settings tab stay current on it. Its header is History's: 57 px, a line under it, a 48 px back arrow (ink, radius 12, named "Back to Settings", to Settings > Machine) and "Machine care" in `title`.
- **Layout**: laid out for its own box (`useOwnLayout`). From 840 px wide (every Decent tablet, an iPad on its side): two columns 20 px apart with 16 px sides, 12 px under the header, from the left as a Settings group is; on the left, at most 680 px wide (the chat's lane, so a line stays readable on a big tablet), the routines over the routine's card (12 px apart), the card scrolling inside its column; on the right, 360 px wide, the video card, which stays put. Under 840 px (phones, an upright iPad): one column at most 760 px wide (as a Settings group) that scrolls as one, its scroll bar at the screen's edge: the routines, the video card at the column's width, the routine's card. Both arrangements keep the same elements in the same order, so turning a tablet upright keeps the video playing.
- **The routines**: a tab list named "How often", drawn as the Mode control: a raised track (radius 14, 4 px padding and gaps) with **Daily**, **Weekly**, **Monthly**, **As needed** in equal columns, each at least 48 px, radius 10, 15 px at 600 in ink-muted (wrapping inside its segment on a narrow phone); the chosen one surface with an ink label and the hairline shadow, changing in 200 ms. One tab stop; the arrow keys, Home and End move the choice and the focus, round the ends. The chosen routine is in the address (`#/care/weekly`), replaced, not pushed.
- **A routine's card**: outlined Paper (surface, a 1 px line, radius 16, 16 px sides), the routines' tab panel. Its header: the routine's name (subtitle at 700) over how often (body-small, ink-muted: "On days you pull shots.", "Once a week.", "Every two to four weeks.", "When your water, the steam or a move calls for it."), the routine's own moment at the right, a line under. Then the steps as a numbered list, a 1 px line between them, 12 px above and below each: on the wide layout a 28 px number in a raised circle (label at 650, ink-muted; hidden from screen readers, the list says the order), none on the narrow one; the title (subtitle at 600, an h3); when (label, ink-muted); how (body-small, ink); where to run it (label, ink-muted: "From streamline: …"); the note where Decent's video and pages differ (an outlined 16 px info icon and label, ink-muted); a link to Decent's page (a text button in the accent with the "opens elsewhere" icon). A step's moment sits beside its title: on the wide layout it keeps a column of its own down the step, so the words line up step after step; on the narrow one the words under the title take the whole width. A step without a moment has no column for one. A number and its unit never part at a line's end ("60 °C", "500 ml": a no-break space, `keepUnits`). Last, under a line, the sources in caption, ink-muted.
- **A step's last time** (`StepCare.tsx`, D183, D186): every step beyond Daily ends, 8 px under its words, with one row that wraps: its last time in body-small, ink-muted ("Last done 9 days ago · 41 shots since", "Not marked done yet · 23 shots since 1 Oct", "Last done 2 days ago · due in 5 days"), set apart by middle dots; **Due** first, in the warning colour at 600, once it is; **Done today** in the success colour at 600 after a 16 px check, the day it was marked; **Undo** (text, 48 px) after a mark until the page reloads; and **Mark done** (tonal, 48 px, a check icon, 16 px sides) at the row's end, its spinner while Decaid's totals are read, named "Mark done: <the step>". On a phone the button drops to a line of its own at the right. The line is a polite live region. A mark or an Undo that could not be saved says "Could not save that. Try again." under the row in the error colour, as an alert, and the step stays as it was. The descale and the intake filter add, over the row, what reminds them in body-small and ink-muted ("Your water is 30 to 120 ppm: CafAI reminds you after a year, or 1,500 shots.") and **Set it in Settings** or **Change it in Settings** (a text button link, 48 px). Daily's steps have no row. The stats card's line opens a step brought into view in its own scrolling column.
- **A moment**: a 48 px text button in the accent at the end of its step's row, 10 px up so it sits on the title's line: a play-circle icon and the time in tabular figures ("1:48"). Where the player plays in place it is a button ("Play from 1:48: Flush the group head"), and the one playing takes the accent wash and `aria-pressed`; elsewhere a link to YouTube at that time ("Watch from 1:48 on YouTube: …") with a 16 px "opens elsewhere" icon after the time.
- **The video card**: outlined Paper, radius 16, 12 px padding. Before a tap, CafAI's own poster (nothing from YouTube): a 16:9 button in raised, radius 12, a 64 px accent circle with an on-accent play triangle over "Play Decent's video" at 600; then the title (subtitle at 600), "Decent Espresso Tech · 22 min · 2022" (body-small, ink-muted), "Loads from YouTube when you tap play." (caption, ink-muted) and **Watch on YouTube** (a text-button link, the "opens elsewhere" icon after it). Narrow, until a tap, one short row instead: a 48 px accent circle and "Decent's video · 22 min" (body-small at 600) over the same caption, the whole row one button. Playing: YouTube's player in the poster's place (16:9, radius 12), then "Playing from 11:11: Steam Rinza through the wand" (body-small, the time at 600) and the title with the channel in ink-muted, then Watch on YouTube; narrow, a tap scrolls the player into view. Where it cannot play in place (inside Decaid off Android): no poster; the title, the details, "Decaid opens the video in your browser: each time starts it at that step." and Watch on YouTube.
- **Focus and names**: a tap on the poster gives the focus to the player it opens (the poster is gone); a moment keeps it. The poster and the short row are described by "Loads from YouTube when you tap play.", the video's title is a heading (h2) under the screen's, and the steps keep their list role (WebKit drops it from an unmarked list). The short row's card clips nothing, so its focus ring shows.
- **A short screen** (a phone on its side): in one column the player is no taller than the room under the header, less 8 px, and narrows to keep 16:9, centred, so all of it is in view once brought there.
- **A drink meanwhile** (D156): while the video is open, a drink starting leaves Care on screen (Stop takes its place in the top bar as always); with the video closed, the drink's view takes the screen as anywhere, and Go back returns to Machine care. A shot takes the screen either way.
- **Links**: inside Decaid plain links, which Decaid opens in the system browser; in a browser a new tab, so CafAI stays open.

### Screensaver

`src/ui/saver/` (D223-D228, docs/superpowers/specs/2026-10-22-screensavers-design.md). The one place for play (PRODUCT.md): classic screensavers redrawn in code with coffee, shown only while the machine sleeps and nobody is at it. Never clip art, mascots or novelty fonts there either.

- **The overlay** (`SaverOverlay.tsx`): the shell's last child, drawn through a portal over everything, the top bar and any dialog left open included, the whole screen edge to edge. Inside Decaid only, once Decaid has confirmed the machine asleep for 3 s without a break and the screen has gone untouched for the wait chosen (Starts after, a minute by default, D247). It dims the tablet to the brightness chosen (Dims the screen to, 30 by default; or leaves the barista's lower brightness) and holds the screen on; 30 minutes on it turns black (#000) and lets the screen go, for Android's own timeout; the page shown again starts it over. Named "Wake the machine" for assistive tech ("Close the preview" for a Preview).
- **The tap**: anywhere, a press, a touch or a click, and any key, is swallowed whole: nothing underneath ever sees it, and a clear sheet stays until the finger lifts and 350 ms after. It clears the screensaver and wakes the machine with the Wake button's own command, so Wake's spinner and any error show in the top bar and the machine alert, as always; while no wake can be sent it only clears.
- **Colours**: always the dark palette of the barista's tint, whatever the mode: the page's dark colour behind everything, ink and ink-muted for words and outlines. The colours that carry meaning elsewhere (pressure green, flow blue) may be used as colours here, and coffee's own: roasts' browns, crema gold, amber, espresso brown, milk, porcelain, copper, brass and steel, each at least 3:1 on the page where it carries the picture.
- **Lit, not flat** (D249): the one place where light is drawn: soft gradients for volume, a key light and a rim light, the sheen of metal, glass, glaze and oily beans, a soft glow where there is a light. Made for a screen dimmed to 30: the subject and any words carried by midtones and lights, never by near-black detail. A fixed object (a cup, a glass) drifts a few pixels a minute, against burn-in.
- **Drawn in code**: Canvas 2D as Chromium 91 has it (no `roundRect`, `createConicGradient`, `reset` or `letterSpacing`) and as WebKit has it (no `ctx.filter`), Figtree and the device's own fonts, no images and no libraries; Espresso Pipes alone draws with WebGL1, written by hand, no extension needed (D262). At most 30 frames a second, a backing scale of the device's pixel ratio up to 1.5, a fresh canvas for each start, paused while the page is hidden. A screensaver that cannot start, or throws, or loses its WebGL context, gives way to Nightstand for the rest of that showing, and says so in the console (D251).
- **Nightstand** (D260): a bedside clock, text drawn by React. The day small above the time, as the device writes one ("Friday 24 October", "Friday, October 24"), 3 % of the screen's shorter side (15 to 26 px) at 500 in ink-muted; the time in the clock the barista chose (D245: 24 hours unless 12-hour was chosen, its am or pm at 0.3 em after the figures), 23 % of the shorter side (72 to 216 px), weight 300, tabular, tracked in 2 % and lined up with the words, in ink, over a very faint warm glow (the scenes' warm end at 9 % in the middle of a radial gradient); under it, 2.7 % of the shorter side (14 to 23 px) in ink-muted, each under a 1 px hairline in the line colour, the next wake time ("Wakes at 06:00", "Wakes Sunday at 06:30" beyond a day), the bag on the machine and the last shot as History writes it ("Last shot: 28.1 s · 18.0 g → 36.4 g · 1:2.0 · peak 8.9 bar"), each only when known. Each minute the block fades out where it was (700 ms) and in at a seeded place at least a tenth of the screen from every edge (1.1 s); under reduced motion it jumps there.
- **The canvas ones**, as the design's section 7 draws them: the **Bouncing Portafilter**, a portafilter drawn as a logo mark over "CafAI" and the ESPRESSO oval, glowing softly in its roast, crossing to the next roast in 300 ms at each wall (D255, D256); **Espresso Pipes**, copper, brass, chrome and anodised pipes growing through a grid under a studio's light, now and then a pressure gauge, a valve wheel or an espresso cup on its saucer (D261-D263); **Beanfield**, lit roasted beans rolling toward you out of a roaster's warm glow, the seven stages from green coffee's grey-green to French (D264-D266); **Rising Steam**, a lit porcelain cup of coffee, its steam backlit, the scene drifting (D258, D259); **Lava Latte**, a thick glass of coffee lit from below like a lava lamp, its cream shaded round (D267-D269); **Brew Rain**, water falling from a group head's shower screen as coffee's own glyphs and words, brewing from pale water to amber into a cup of crema (D252-D254); and **Latte Art**, a lit porcelain cup from straight above, an unseen pitcher pouring a heart, a tulip, a rosetta and a swan in turn, each named small under the saucer and admired 12 s before the cup clears (D228, D270-D273).
- **Settings > Display > Screensaver** (`src/ui/settings/ScreensaverSection.tsx`): after Units, applied at once, no Save. **Screensaver**, a switch in a 48 px row, on by default; **Which**, an outlined native select 48 px tall with its label raised: "A different one each day" first (the default, its helper "Today: Beanfield"), then the eight by name, one that needs WebGL where it cannot start greyed out with "Espresso Pipes needs WebGL, which can't start on this device." under the line; **Starts after** and **Dims the screen to** (D247), two more such selects: 1, 2, 5, 10 or 15 minutes (the default a minute) and 10 % to 60 % in tens (the default 30); the line in body-small and ink-muted, its minutes the ones chosen: "Shows once the machine has been asleep and the screen untouched for a minute. A tap wakes the machine. The screen stays on, dimmed, for 30 minutes.", and on a phone or a computer "Only on the Decent tablet: here, Preview shows it."; then **Preview** (tonal, a play icon): today's or the chosen one, full screen, a tap closes it; it never dims, holds the screen or wakes the machine. A save that fails says "Could not save the screensaver: …" in an error Alert under it.

### Motion

- **State changes take 150 to 250 ms and ease out.** The coach's note and the live strip enter over 200 ms ease-out (a fade with a 6 px rise for the note, a 4 px drop for the strip). The Mode segments, the words of a shot's rating and the tint swatches change in 200 ms (MUI's `shorter`, its standard curve); the composer's focus border in 250 ms.
- **The live dot** pulses while a shot runs: opacity 1 to 0.35 and back over 1.6 s, ease-in-out, looping; it holds still at full opacity under reduced motion. It is 7 px in the phone's Shot tab and 9 px elsewhere. A drink's view shows it too while the drink runs.
- **The drinks' dial** (D149, D219): while the machine runs, its scene moves frame by frame on its canvas, as fast as the drink works (a steam that sputters, sputters); once the run ends a scene settles for at most 3 s (the milk calming, a whirlpool coasting to a stop, the pull-through, the last drops) and then holds still. Simple keeps D149's loops: the waves slide one length in 4.2 s (2.2 s for the milk), each wisp rises and fades over 3.6 s, 1.2 s after the last, the streams fall in 0.6 to 0.8 s. Under reduced motion nothing loops: each reading draws one still frame, so the level, the leaves and the colours still follow the run. The arc, its tip and the level are readings: they ease 250 ms linear from one frame to the next, and move at once under reduced motion. The done check enters with a fade and a 6 px rise over 200 ms ease-out.
- **Going back by itself** (D221): Go back's fill drains linearly over the countdown; under reduced motion there is no fill and only the seconds count.
- **Search's wash** (D236): the card of a setting opened from Settings' search lies in `accent-wash` for 1.2 s, fading in and out over 200 ms; none under reduced motion, where the focus alone shows it.
- **"Reading the shot"**: three 5 px dots, opacity 0.3 to 1 over 1.2 s, each 0.2 s after the last; still under reduced motion.
- **Press feedback**: MUI's ripple on buttons, which animates only when the device has no reduced-motion preference; the tint swatches scale to 0.94 instead.
- **No bounce, spring, parallax or route transitions.** Screens swap in one frame. An automatic swap (a shot starting, the coach coming back) uses `location.replace`, so Back goes where the barista went, and is followed by the 350 ms tap guard on the main pane, never the top bar.
- **Every animation has a still alternative** under `prefers-reduced-motion: reduce`: CafAI's own animations switch off (`animation: none`), and a global CssBaseline rule settles everything else at once, MUI's spinners and indeterminate progress bars included. Their meaning is always in the words beside them ("Thinking… 12 s", "Loading v5 onto the machine…").
- **The screensaver** (D226): shown only while the machine sleeps and nobody is there, it moves for as long as it shows, slowly, at 30 frames a second, as the drinks' dial does while a drink runs, and it is the one place that may bounce (the portafilter off the screen's edges). The CSS rule cannot still a canvas, so under reduced motion each screensaver paints its still instead, again each minute (Rising Steam's moved to its drift's next place, a pixel or so); Nightstand fades out and in at its new place each minute, and under reduced motion jumps there (a jump is not motion).

## 6. Do's and Don'ts

### Do

- **Do keep every control where it is while a shot starts.** Disable instead of removing; let only the main pane change; put Stop in the place of the start that runs, enabled whenever the machine runs, and never under the tap guard.
- **Do let the shot own the screen while it runs**: the big graph, the timer and Stop; the coach's note under the plot, never over the curves.
- **Do keep text that changes during a shot to one line** (the state line, the Shot view's step), and keep a line that comes and goes in its place, empty: a wrap or a new line moves everything under it, Stop included.
- **Do read every colour from the theme** and add a new role to `buildPalette` (and its pairs to `palette.test.ts`) when nothing fits.
- **Do give each region or card one contained button** for its main action (Send in the chat, Confirm on a change card, Use this on a starting profile) and make every other action tonal (or a text button for the quiet choice beside a primary). The machine row is the exception: five equal text buttons (the four starts and Sleep), and Stop, filled in the error colour, while something runs. So is the bean card: each coffee's row keeps its contained Use this, as each starting profile's card does, because the rows are equal choices drawn in one card only to fit more.
- **Do make anything tappable at least 48 px** and space them 8 px apart. The machine row is the exception: 54x48 boxes 2 px apart where it shows its words, 44x44 with its icons alone; Sleep is set 8 px further off.
- **Do set live numbers in tabular figures** with a space before the unit, one decimal for live readings, and a dash for a value the machine has not given.
- **Do write states in words beside their colour**, in sentence case, in plain language, with the next step in an error, and where they can be read from a step back: the machine's state is in the top bar on every screen, not only in a card that scrolls away.
- **Do put the fix in the alert when one tap can fix the problem** (Connect DE1, Let Decaid stop shots), and let the tap do only what its label says.
- **Do hold a button after a tap until the machine shows the result** when a second tap would do more than the first (Next step). Stop needs no hold: a second Stop does no more than the first.
- **Do follow the machine's own state for what it is doing** (Heating, Ready); a plugin may add a number, never the state.
- **Do show a change in plain words and wait for a tap** before anything reaches the machine; put the decision before the reasoning.
- **Do keep Exit and Decaid settings on every screen**, in every layout, during a shot too.
- **Do give every animation a still alternative** under reduced motion, and keep motion between 150 and 250 ms (the drinks' dial while a drink runs and the screensaver move for as long as they show: D219, D226).
- **Do check new screens at 962x602** (the smallest Decent tablet) and at 390x844 and 844x390, in dark and light, in Crema, Matcha and Tamper.

### Don't

- **Don't put must-tap controls at the bottom of the screen in the first 10 s** after the skin opens: Decaid's exit hint covers it. The phone's bottom tabs are navigation only, and Stop is never down there.
- **Don't use `oklch()`, `color-mix()`, MUI's `cssVariables`, container queries or other post-Chromium-91 CSS.** Compute colours to hex in TypeScript.
- **Don't colour graph series with the tint**, and don't change Decent's convention (pressure green, flow blue, bar and ml/s on one 0-12 axis).
- **Don't add a second accent**, and don't use the accent for headings, decoration or anything on the plot.
- **Don't use side-stripe borders** (a coloured left edge) for emphasis: use the full 2 px accent border, as the pending change card does.
- **Don't use uppercase eyebrows**, overlines in capitals, or letter-spaced labels.
- **Don't use shadows or elevation for cards**, and don't let MUI's dark-mode elevation overlays grey a surface.
- **Don't use glassy gradients, glassmorphism or glow**; the only gradients are the hue rail and the Custom swatch, and they show hues, and inside a drink's dial the soft fades that draw steam, vapour, a surface's gloss and a pitcher's rim, which have no edge (D220), and inside a screensaver the light that draws a thing: the gradients, sheen and soft glow of metal, glass, glaze, steam and a lamp (D249).
- **Don't build metric tiles or a dashboard of charts**; one graph, drawn like Decent's, with the numbers beside it, and the machine's numbers in one card in the chat that goes when the chat moves on.
- **Don't use mascots, latte-art clip art, novelty fonts** or emoji in the interface. The steam dial's Rosetta (D217) is a scene the barista picks, its leaves the steam's time: a reading, not clip art.
- **Don't let the page scroll or add edge gestures**; a region scrolls inside itself.
- **Don't send a machine command or change one of Decaid's settings without a tap, or retry one on its own.**
- **Don't show a 0 for a reading Decaid did not send**, and don't write back a setting the barista did not change.
- **Don't rely on hover**, a cursor, or drag on the graph: hover styles live only under `@media (hover: hover)`.
- **Don't draw a colour pair the contrast sweep does not check, and don't dim content with opacity**: a faded colour is a pair the sweep never sees (set-aside cards and chips fell to 2.3 to 3.7:1 in light mode that way). Set content aside in ink-muted instead; only a control disabled for the moment keeps MUI's faded look.
- **Don't use em dashes in interface copy.**
