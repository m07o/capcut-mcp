---
name: capcut-troll-phonk-freeze-edit
description: >-
  Create Skull Face / Troll Phonk edits in CapCut: build up to a beat drop,
  freeze the frame, shift to high-contrast dark B&W, overlay a skull/troll
  graphic, and hit with white-flash + hard-shake.
---

# Skull Face / Troll Phonk Beat-Drop Edit

1. **Build-Up Clip:**
   - Normal clip up to the beat drop (`capcut_add_video`), optionally sharpened (`capcut_enhance_clip`).

2. **Freeze Frame & Dark High-Contrast Grade at Beat Drop:**
   - Call `capcut_freeze_frame` at the beat-drop timestamp for `durSec: 1.5–2.5`.
   - Grade the frozen frame to gritty dark B&W (`capcut_set_color_adjust` `saturation: -1.0, contrast: 0.6, brightness: -0.25`).

3. **Overlay Skull/Troll Graphic + Flash & Hard Shake:**
   - Place skull/troll PNG (`capcut_add_image` on a track above) with `capcut_add_keyframes` (`scale` `1.4 -> 1.0`, `easing: "cubic-out"`).
   - Call `capcut_apply_beat_hits` at `[dropSec]` with `style: "flash"` and another call with `style: "hard-shake"` (`intensity: 0.85`).
