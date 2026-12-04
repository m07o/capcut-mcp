---
name: capcut-glow-lyrics-and-beat-text
description: >-
  Create glowing beat-synced lyric and hook text animations in CapCut (TR EDITZ
  style): bold centered lyrics timed to music beats with edge-glow, pop-up/fade
  entrances, and optional chromatic/shake accents.
---

# Glow Text & Beat-Synced Lyric Edits

1. **Dark/Contrasted Backdrop:**
   - Darken underlying footage slightly (`capcut_set_color_adjust` `brightness: -0.2, contrast: 0.15`) so glowing text pops.

2. **Beat-Synced Lyric Segments:**
   - Place each 1–3 word lyric phrase at its exact beat timestamp (`capcut_add_text` `bold: true`, `fontSize: 38–48`, `color: "#FFFFFF"`, `hasShadow: true`).
   - Add entrance animation (`capcut_add_animation` `kind: "in"`, `slug: "pop-up"` or `"fade-in"`, `durSec: 0.2`) + exit (`"fade-out"`, `durSec: 0.15`).

3. **Neon Glow Polish:**
   - Group lyric segments or apply `capcut_add_effect` (`slug: "edge-glow"`, `value: 0.35`) and optional `capcut_apply_beat_hits` (`style: "flash"` or `"hard-shake"`) on major bass drops.
