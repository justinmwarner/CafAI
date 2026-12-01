---
name: when-things-go-wrong
title: Something broke, get me back to making coffee
dimensions: [device, know-how, moment, time]
routes: [/#/, /#/shot, /#/settings/coach, /#/settings/data]
tags: [errors, recovery, resilience]
budget_steps: 40
---

# Something broke, get me back to making coffee

## Goal

"The app or the machine did something odd in the middle of my routine. Tell me what's wrong in words I understand, and what to do, so I can still get a coffee."

## Relevant persona dimensions

- **device:** Alert strips and banners must fit on a phone without hiding Stop or the chat input.
- **know-how:** A newcomer can't interpret 529 or websocket; an expert wants the details in the log.
- **moment:** Hands full, they will only read a short line from a step back.
- **time:** Rushed will give up on the coach and just pull a shot, if that path stays open.

## Starting state

A returning user at `/?demo=1&mockSpeed=4#/` for the machine stages. For the key stages, a fresh context at `/?mockSpeed=4#/`. Failures are injected as world events through `window.__CAFAI_MOCK__` or by entering the test keys. The persona only sees their effect.

## Stages and decision points

### 1. The key is wrong

- **They choose between:** Retry, Dismiss, or going to Settings, after saving `sk-ant-invalid` and trying to start a bag.
- **How the basis for choosing depends on the persona:** A newcomer doesn't know what a key is, let alone why it was refused.
- **What they need from the app here:** The cause, where to fix it, and the conversation intact after the fix.

### 2. The coach is overloaded mid-reply

- **They choose between:** Retry now, wait, or carry on without the coach (save the key `sk-ant-overloaded`).
- **How the basis for choosing depends on the persona:** Rushed abandons the coach and expects the machine to work.
- **What they need from the app here:** A calm message, a Retry that keeps their typed text, and machine controls that still work.

### 3. The machine or scale drops out

- **They choose between:** Waiting, or looking for something to fix. Trigger with `__CAFAI_MOCK__.state.setMachineConnected(false)` and `setScaleConnected(false)`, then back to true, both while idle and during a shot.
- **How the basis for choosing depends on the persona:** Hands-full needs to see it from a step back; an expert checks what happened to the shot's data.
- **What they need from the app here:** A clear state, disabled controls with a reason, and automatic recovery when it comes back.

### 4. Decaid goes away, or the network drops

- **They choose between:** Waiting, retrying, or leaving the app. Trigger with `__CAFAI_MOCK__.setDecaidAway(true)` then false, and `browser_network_state_set` offline then online.
- **How the basis for choosing depends on the persona:** A rushed persona reloads the page; an expert reads the message.
- **What they need from the app here:** Honest status, and CafAI returning by itself when the connection does.

### 5. Finding out what happened

- **They choose between:** Settings > Data > Open log, or ignoring it.
- **How the basis for choosing depends on the persona:** An expert reads the log; a newcomer should not need it to recover.
- **What they need from the app here:** A log that can be read and filtered, and a way back out of it.

## Invariants

- The machine controls, especially Stop, are never blocked by a coach or network error.
- No error loses what the barista typed or the bag's data.
- Every error says what to do next, in plain words.
- When the cause clears, the app recovers without a page reload.

## Success criteria

- After each failure the persona knows what went wrong and what to do, and gets back to a working state without reloading or leaving CafAI.
