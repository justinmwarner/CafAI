---
id: forget-key-asks-first
title: Forgetting the API key asks first and can be cancelled
route: /?mockSpeed=4#/settings/coach
viewport: ipad
tags: [settings, destructive]
---

**Given** the fake key `sk-ant-qa` is saved in Settings > Coach
**When** the barista taps Forget key
**Then** a dialog titled "Forget the API key?" appears and the key is still saved
**And** cancelling closes the dialog, returns focus to Forget key, and the coach still has its key
