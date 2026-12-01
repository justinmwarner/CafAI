---
name: second-bag-and-history
title: Try a new bag, then get back to the recipe I loved
dimensions: [device, know-how, coach-trust, time]
routes: [/#/, /#/history, /#/settings/data]
tags: [bags, history, versions]
budget_steps: 40
---

# Try a new bag, then get back to the recipe I loved

## Goal

"The Kiambu was great last week. I want to see what made it work, try this new bag, and still be able to go straight back to the Kiambu recipe."

## Relevant persona dimensions

- **device:** History's list, then bag, then shot detail is a long way down on a phone; a landscape phone has very little height for a version list.
- **know-how:** A hobbyist compares versions by their numbers; a newcomer just wants the good one.
- **coach-trust:** Skeptical wants to see the coach's past changes and undo one; trusting lets it pick.
- **time:** Rushed wants to switch bags in two taps.

## Starting state

A returning user at `/?demo=1&mockSpeed=4#/`, with Kiambu AA at v4 and Santos. The demo seed resets on every load, so do not reload during this journey.

## Stages and decision points

### 1. Finding what worked

- **They choose between:** The History tab, the bag picker, or asking the coach.
- **How the basis for choosing depends on the persona:** A hobbyist reads version cards; a newcomer looks for a star or a best marker.
- **What they need from the app here:** To see which version was good and why, without opening every shot.

### 2. Starting the new bag

- **They choose between:** New bag (library coffee, photo, typed details or chat) and the existing Santos bag.
- **How the basis for choosing depends on the persona:** Rushed picks the fastest route; an expert types full details.
- **What they need from the app here:** Confidence that the Kiambu recipe is safe, and a clear sign of which bag is now active.

### 3. Changing their mind on a change

- **They choose between:** Confirm, Not now, the Undo on the card, or the Undo in the bag header.
- **How the basis for choosing depends on the persona:** Skeptical undoes a confirmed change and checks what the machine now holds.
- **What they need from the app here:** A truthful statement of what is on the machine after every step.

### 4. Going back to the Kiambu

- **They choose between:** The bag picker in the chat header, or History.
- **How the basis for choosing depends on the persona:** Rushed expects one tap to load it; an expert checks the version and profile.
- **What they need from the app here:** The recipe loads on the machine with a clear confirmation, and the old conversation is still there.

### 5. Keeping a copy

- **They choose between:** Export from History or Settings > Data.
- **How the basis for choosing depends on the persona:** A cautious persona wants a backup before trying new things.
- **What they need from the app here:** To know what the export contains and where it went.

## Invariants

- Switching bags never changes another bag's versions.
- Which bag and version is on the machine is visible and true at all times.
- Undo restores both the version and the machine.

## Success criteria

- They get from the new bag back to the Kiambu's best version without guessing, and can say which recipe is on the machine.
