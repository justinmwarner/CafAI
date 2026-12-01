---
id: not-now-keeps-the-recipe
title: Not now on a proposed change leaves the recipe and the machine as they were
route: /?demo=1&mockSpeed=4#/
viewport: ipad
tags: [coach, change-card]
---

**Given** the demo seed is open on Kiambu AA at v4 with a taste question waiting, and the barista has answered "Sour / sharp", so a change card is showing
**When** the barista taps Not now
**Then** the bag header still shows v4 and the coach says the recipe is unchanged
**And** the machine's loaded profile is unchanged (`__CAFAI_MOCK__.state.getMachineProfile().title`), with no Undo offered for a change that never happened
