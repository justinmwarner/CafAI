---
id: fahrenheit-reaches-the-screens
title: Choosing Fahrenheit changes every temperature and survives a reload
route: /?mockSpeed=4&mockPersist=1#/settings/display
viewport: ipad
tags: [settings, units]
---

**Given** a fresh context with the app on Settings > Display
**When** the barista picks °F under Units
**Then** the Shot screen and the Steam and Hot water drink settings show temperatures in °F
**And** after a reload the choice is still °F
