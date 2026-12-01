---
name: first-bag-dial-in
title: Get from a fresh install to a better second shot
dimensions: [device, input, know-how, coach-trust, moment]
routes: [/#/, /#/settings/coach, /#/shot, /#/history]
tags: [first-run, coach, shot]
budget_steps: 45
---

# Get from a fresh install to a better second shot

## Goal

"I just installed CafAI and opened a new bag. Help me get a decent shot out of it, and make the next one better, without me having to understand everything first."

## Relevant persona dimensions

- **device:** On a phone the coach, shot and history are separate tabs and the live strip matters; on the smallest tablet height is tight; on a landscape phone the rail replaces the tabs.
- **input:** Touch users need chips and big buttons over typing; keyboard users need a sensible order through the chat; screen-reader users need the shot's progress and the coach's replies announced.
- **know-how:** A newcomer reads yield and TDS literally and needs plain words; an expert wants the actual numbers of a proposed change.
- **coach-trust:** Trusting taps Confirm; skeptical reads the reason first, taps Not now, then changes their mind.
- **moment:** With hands full they will not type a coffee description and look for the fastest route; settled they type the details.

## Starting state

Fresh browser context at `/?mockSpeed=4&mockPersist=1#/`. No key, no bags. The mock machine and scale are connected.

## Stages and decision points

### 1. First impression and getting the coach working

- **They choose between:** Reading the key card, opening Settings, or just trying the machine buttons.
- **How the basis for choosing depends on the persona:** A newcomer doesn't know what an Anthropic API key is or where to get one; a hands-full barista wants to pull a shot first.
- **What they need from the app here:** A clear reason for the key, where to get it, and that the machine works without it. Use the fake key `sk-ant-qa`.

### 2. Telling the coach about the coffee

- **They choose between:** A coffee from Decaid's library, a photo of the bag, typing the details in a form, or writing in the chat.
- **How the basis for choosing depends on the persona:** Hands-full prefers one tap; an expert types origin, roast and process; a newcomer may not know the process at all.
- **What they need from the app here:** To see which route is quickest, and to get past fields they cannot answer.

### 3. Choosing a starting profile

- **They choose between:** The suggested profiles.
- **How the basis for choosing depends on the persona:** A newcomer needs "which one should I pick" answered; an expert compares what each does; skeptical wants to know why this one.
- **What they need from the app here:** A recommendation, plain differences, and a clear sign of what is now loaded on the machine.

### 4. Pulling the shot and reading it

- **They choose between:** Watching the Shot screen, staying on the coach, or stopping early.
- **How the basis for choosing depends on the persona:** A phone user may miss the screen change; a screen-reader user needs the state changes; a newcomer doesn't know what good looks like.
- **What they need from the app here:** The live graph and Stop, then a clear end of the shot and a way back to the coach.

### 5. Tasting and the one change

- **They choose between:** Taste chips, taste words, Need help?, typing, then Confirm, Not now or Undo on the change card.
- **How the basis for choosing depends on the persona:** A newcomer can't tell sour from bitter and needs help; skeptical reads the why and may refuse; trusting confirms at once.
- **What they need from the app here:** To understand exactly what will change before it reaches the machine, and to be able to reverse it.

### 6. Second shot and looking back

- **They choose between:** Pulling again, or checking History.
- **How the basis for choosing depends on the persona:** A hobbyist compares the two shots; a newcomer wants to know whether it got better.
- **What they need from the app here:** To see what changed between the shots and which version they are on.

## Invariants

- The machine's loaded profile changes only after a Confirm or an explicit Use this.
- The chat keeps its place; nothing the barista needs scrolls away while a shot runs.
- The app always shows which bag and version is on the machine.
- Exit and Decaid settings stay reachable (never click them).

## Success criteria

- The persona reaches a confirmed v2 and a second shot without dead ends or guessing what a control does.
- At every decision they could tell what would happen next, and could undo the change.
