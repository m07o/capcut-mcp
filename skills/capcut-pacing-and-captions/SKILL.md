---
name: capcut-pacing-and-captions
description: >-
  Structure viral short-form pacing and timed captions in CapCut: tighten dead
  air with split/trim, trigger a visual beat every 1.5–3 seconds, and place
  short, punchy 2–4 word captions synced to voiceover timestamps.
---

# Viral Pacing & Timed Captions

1. **Hook & Pacing Rules:**
   - First `0–2s` must have immediate motion (zoom keyframe, text reveal, or pop-out).
   - Introduce a visual change (new text, highlight box, camera zoom, or scene switch) every `1.5–3.0s`.
   - Remove dead air / pauses in voiceover or talking-head clips using `capcut_split_segment` + `capcut_delete_segment` + `capcut_move_segment`.

2. **Punchy Short-Form Captions:**
   - Keep captions to `2–4` words per segment on a dedicated `text` track.
   - Use `capcut_add_text` (`bold: true`, `fontSize: 28–36`, `alignment: "center"`, `posY: -0.35` or center) + `capcut_add_animation` (`kind: "in"`, `slug: "pop-up"` or `"type-1"`, `durSec: 0.2`).
   - For emphasized keywords, pair with a dark highlight box (`capcut-minimal-typography`).
