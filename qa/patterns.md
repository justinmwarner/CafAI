# UI patterns: CafAI

The conventions this app already follows, derived from PRODUCT.md, DESIGN.md (sections 5 and 6), `src/ui/theme.ts` and the screens. During runs every screen is checked against them, and equivalent decision points within a journey must behave alike. A contradiction is a `pattern` finding even when nothing is technically broken.

Each pattern has a stable ID (cite it in findings as `patterns: [P3]`), the rule, where it comes from, and how to check it in a running UI. Known exceptions are listed so they are not re-filed.

## P1 — 48 px touch targets

- **Rule:** Every control is at least 48 px tall and wide, for wet thumbs.
- **Evidence:** PRODUCT.md Design Principle 2; `TOUCH_TARGET` in `src/ui/theme.ts`.
- **Check:** `window.__qa.smallTargets(48)` on each screen; tap neighbouring controls on the phone layouts.
- **Known exceptions:** Machine row 54x48 on a tablet and 44x44 on a phone; prompt chips draw 40 px inside a 48 px hit band; Log rows and the Settings search field are 44 px; switches are 38 px inside 48 px rows.

## P2 — Every machine change is the barista's

- **Rule:** The coach never changes the machine by itself. A change is shown in plain words on a change card and reaches the machine only after Confirm, with Not now beside it and Undo after it.
- **Evidence:** PRODUCT.md Design Principle 4; `src/ui/chat/parts/DiffCard.tsx`.
- **Check:** The loaded profile and version stay the same until Confirm. Not now and Undo leave a clear, true statement of what is on the machine.
- **Known exceptions:** None.

## P3 — Always a way out

- **Rule:** Exit and Decaid settings are reachable on every screen, in every layout.
- **Evidence:** PRODUCT.md Design Principle 5; `src/ui/shell/AppShell.tsx`.
- **Check:** Both controls are visible on each screen and viewport, including drink views. Never click them here: they leave the app.
- **Known exceptions:** The full-screen Log view covers them until it is closed (`src/app/App.tsx`). Report it only if it traps the user.

## P4 — The shot comes first

- **Rule:** While a shot runs, the graph and Stop own the screen, nothing moves under a thumb, and Stop works at once.
- **Evidence:** PRODUCT.md Design Principle 1; `src/ui/machine/ShotView.tsx`.
- **Check:** During a shot the layout stays still, Stop responds first time, and no dialog or card takes focus.
- **Known exceptions:** A 350 ms tap guard after automatic screen switches, and starts held for 1 s after a run ends. Both are deliberate.

## P5 — Errors say what happened and what to do, in place

- **Rule:** Errors appear inline, in plain words, and name the next step: a coach banner with Retry and Dismiss, a machine alert strip with fix buttons, or "Could not save…" by the field. There are no toasts.
- **Evidence:** DESIGN.md "Notices, alerts and dialogs" (line 844) and section 6 (line 980); no `Snackbar` in `src/`.
- **Check:** Force errors (bad key, overloaded coach, disconnected machine). The message is specific and the next step works.
- **Known exceptions:** None.

## P6 — Settings apply at once

- **Rule:** Settings save the moment they change, with no Save button; only credentials have one. A change takes effect wherever it is used.
- **Evidence:** `src/ui/settings/`; DESIGN.md section 5.
- **Check:** Change a setting, leave, come back and reload with `mockPersist=1`: it sticks and shows up in the screens that use it.
- **Known exceptions:** "Saved." lines appear only on some cards (Model, Grinder, budget). The inconsistency itself may be filed once.

## P7 — Destructive steps ask first

- **Rule:** An action that loses something asks in a dialog or can be undone.
- **Evidence:** "Forget the API key?" in `src/ui/settings/ApiKeySection.tsx`; DESIGN.md line 844 onward; Mark done and Undo on Care.
- **Check:** Each destructive control either confirms or offers Undo.
- **Known exceptions:** Wake-time Delete, Log Clear and TDS Remove act at once. File them only if a persona loses something they wanted.

## P8 — Disabled, not removed, and says why

- **Rule:** A control that cannot be used right now stays visible, disabled, with its reason in words.
- **Evidence:** The machine row in `src/ui/shell/AppShell.tsx`; DESIGN.md section 5.
- **Check:** While asleep, disconnected or mid-shot, unavailable controls are visibly disabled and a reason is nearby.
- **Known exceptions:** The machine row changes by state: the running action becomes Stop, and Wake appears alone during sleep. GHC mode empties it.

## P9 — Readable from a step back

- **Rule:** Big tabular numbers, high contrast in every tint and in light and dark, and colour is never the only signal.
- **Evidence:** PRODUCT.md Accessibility; Decent's green pressure and blue flow for graphs.
- **Check:** Live numbers do not jitter in width; states are written in words; check light, dark and one tint.
- **Known exceptions:** None.

## P10 — Back goes where you came from

- **Rule:** Tapped navigation can be undone with Back; automatic switches (shot start, coach return) add no history entries.
- **Evidence:** `src/ui/router.ts`.
- **Check:** Walk Coach, Shot, History, a bag, Settings, a group and Care; use browser Back and each in-app back control; you land where you expect.
- **Known exceptions:** In-app back controls look different in places ("All bags" text button, icon arrows in Settings and Care, tonal Go back on drink views). File this only if a persona is actually confused.

## P11 — Dialogs are rare

- **Rule:** Dialogs are for destructive steps and a few results; everything else stays in the page or the chat.
- **Evidence:** DESIGN.md "Notices, alerts and dialogs" (line 844).
- **Check:** Note any dialog that interrupts a routine flow; focus is trapped and returns to the trigger on close.
- **Known exceptions:** Export, Add a grinder, wake-time, What's new and How to taste dialogs.

## P12 — Motion is calm and optional

- **Rule:** Every animation has a still alternative under reduced motion; only the screensaver and a running drink's dial keep moving.
- **Evidence:** PRODUCT.md Accessibility and Anti-references.
- **Check:** With `browser_emulate_media` reduced motion, nothing essential is lost and nothing bounces.
- **Known exceptions:** Screensavers are the one playful place.
