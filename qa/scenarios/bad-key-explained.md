---
id: bad-key-explained
title: A rejected key is explained in plain words with a way to fix it
route: /?mockSpeed=4#/
viewport: ipad
tags: [errors, coach]
---

**Given** the key `sk-ant-invalid` is saved and the Coach shows "Dial in your first bag"
**When** the barista starts a new bag and sends "Kiambu AA, Kenya, light roast"
**Then** an error says the key was refused, in plain words, without a raw status code as the main message
**And** it offers the next step (Settings, Retry or Dismiss), and the typed coffee is not lost
