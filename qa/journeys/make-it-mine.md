---
name: make-it-mine
title: Set CafAI up for my machine and my habits
dimensions: [device, input, know-how, time]
routes: [/#/settings, /#/settings/grinder, /#/settings/drinks, /#/settings/machine, /#/settings/display, /#/settings/data, /#/care]
tags: [settings, care, display]
budget_steps: 45
---

# Set CafAI up for my machine and my habits

## Goal

"I want this to feel like mine: my grinder, Fahrenheit and a 12-hour clock, a look I like, my milk steaming time, when the machine wakes, and to know what the coach is costing me."

## Relevant persona dimensions

- **device:** On a tablet Settings is list and detail; on a phone it is a list, then a page, then back.
- **input:** Keyboard users tab through many switches and radios; screen-reader users need each group and setting named.
- **know-how:** A newcomer may not know what a grinder setting or Dims to means; an expert expects precise ranges.
- **time:** Rushed uses search; relaxed browses every group.

## Starting state

Fresh context at `/?mockSpeed=4&mockPersist=1#/`, then a key saved (`sk-ant-qa`). Reload once midway to check what sticks.

## Stages and decision points

### 1. Finding a setting

- **They choose between:** Browsing the seven groups, or the search field.
- **How the basis for choosing depends on the persona:** Rushed searches grinder or fahrenheit; relaxed reads the groups.
- **What they need from the app here:** Groups that match how they think, and search that finds synonyms.

### 2. My grinder

- **They choose between:** Picking from the library, adding a new grinder, and setting the grind and which way is finer.
- **How the basis for choosing depends on the persona:** A newcomer doesn't know which direction is finer; an expert owns a grinder not in the list.
- **What they need from the app here:** To add theirs without leaving for DYE2, and to see the coach use it.

### 3. Units and look

- **They choose between:** °C or °F, 12 or 24 hour, Dark, Light or Auto, tints and hue.
- **How the basis for choosing depends on the persona:** Each choice should show up at once; contrast must survive a tint.
- **What they need from the app here:** A preview of the effect, and the values changing everywhere they appear (Shot, drink views).

### 4. Drinks, sleep and care

- **They choose between:** Steam, hot water and flush presets; the sleep timer and wake times; the cleaning guide.
- **How the basis for choosing depends on the persona:** A regular sets a wake time for 6:45; a newcomer wonders what each maintenance step means.
- **What they need from the app here:** Clear units and ranges, and a wake time they can add, edit and delete with confidence.

### 5. Screensaver, coach cost, my data

- **They choose between:** Screensaver choice and Preview; model, reply style and monthly budget; Export and backup.
- **How the basis for choosing depends on the persona:** A budget-minded persona checks what a bag costs and sets a cap.
- **What they need from the app here:** To get out of Preview easily, to understand the cost numbers, and to know what leaves the device.

## Invariants

- A changed setting is saved at once and is still there after a reload.
- A unit or clock change reaches every screen that shows that value.
- Back from any sub-screen returns to the right group.

## Success criteria

- Every setting the persona wanted is found within a few taps, and each change visibly took effect where it is used.
