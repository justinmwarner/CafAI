---
id: key-card-first-run
title: A new user is told to add a key, and the machine stays usable
route: /?mockSpeed=4#/
viewport: ipad
tags: [first-run, coach]
---

**Given** a fresh browser context with no CafAI data
**When** the app finishes loading at `/?mockSpeed=4#/`
**Then** the Coach shows "Add your Anthropic API key to start coaching" with an Open Settings button
**And** Espresso, Steam, Flush, Hot water, Decaid settings and Exit are visible in the top bar (do not click the last two)
