---
name: morning-routine
title: Make my usual coffee and a milk drink before work
dimensions: [device, input, moment, time]
routes: [/#/, /#/shot, /#/steam, /#/hot-water, /#/flush]
tags: [machine, everyday, drinks]
budget_steps: 40
---

# Make my usual coffee and a milk drink before work

## Goal

"It's 7 am. I want to wake the machine, pull my usual shot, steam some milk, rinse up and put the machine back to sleep, without thinking about the app."

## Relevant persona dimensions

- **device:** Every machine control must be one tap away; on a phone the machine row and tabs compete for space, and on a landscape phone height is scarce.
- **input:** Touch users tap once from a step back; keyboard users need to reach Stop instantly; screen-reader users need each machine state announced.
- **moment:** With a cup in one hand they glance rather than read; settled they look around at what the screens offer.
- **time:** Rushed wants the shortest path through every step and leaves if a screen holds them up.

## Starting state

A returning user at `/?demo=1&mockSpeed=4#/` with a key and bags (Kiambu AA at v4 is open). Before the first step, put the machine to sleep as the night would have: `__CAFAI_MOCK__.player.command('sleeping')`.

## Stages and decision points

### 1. Waking up

- **They choose between:** Wake in the top bar, or waiting to see whether it wakes by itself.
- **How the basis for choosing depends on the persona:** Rushed hits the first obvious control; hands-full reads the state from a step back.
- **What they need from the app here:** To see it is warming up, how far along it is, and when it is ready.

### 2. Pulling the usual shot

- **They choose between:** The Espresso button in the app, or the machine's own group-head button (simulate with `__CAFAI_MOCK__.player.start()`).
- **How the basis for choosing depends on the persona:** A regular presses the machine itself and expects the app to follow.
- **What they need from the app here:** The Shot screen to appear by itself, a clear end of the shot, and no pressure to rate it when they are in a hurry.

### 3. Steaming milk

- **They choose between:** Steam from the top bar; stopping it early, or letting it run to the preset.
- **How the basis for choosing depends on the persona:** Rushed wants steam immediately after the shot, so the short hold after a run must not feel broken.
- **What they need from the app here:** A big, readable steam view, Stop within reach, then an obvious way back.

### 4. Rinsing up

- **They choose between:** Flush, Hot water, or leaving it.
- **How the basis for choosing depends on the persona:** Hands-full wants the same button in the same place every time.
- **What they need from the app here:** Consistent drink views; Go back's 10-second countdown must not surprise them.

### 5. Putting it to sleep, and a care reminder

- **They choose between:** Looking for a Sleep control or walking away; acting on Weekly clean due now or later.
- **How the basis for choosing depends on the persona:** Rushed won't go hunting; a relaxed persona may follow the care link.
- **What they need from the app here:** To find Sleep without thinking, and a care reminder they can act on or leave.

## Invariants

- The machine row stays in the same place and always shows what is running.
- Stop works first time on every screen.
- After each drink, the app returns to where they came from, or clearly offers to.

## Success criteria

- The whole routine runs with no dead ends, no hunting for a control, and no tap swallowed without explanation.
- A rushed persona finishes it without reading anything longer than a label.
