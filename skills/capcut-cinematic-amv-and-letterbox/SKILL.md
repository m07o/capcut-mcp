---
name: capcut-cinematic-amv-and-letterbox
description: >-
  Create Cinematic Transition & Movie/AMV edits (Titanic / Fictic style) in
  CapCut: 2.35:1 black letterbox bars, 4K sharpen enhancement, dialogue intro
  leading into beat-synced Twixtor speed ramps, and smooth blur/dissolve cuts.
---

# Cinematic Movie / AMV Edit with Letterbox & 4K Sharpen

1. **Sharpen Footage & Add Cinematic Letterbox:**
   - Run `capcut_enhance_clip` (`sharpen: 1.0`, `upscale4k: false/true`) on key hero clips for crisp detail.
   - Add cinematic black bars across the full timeline: `capcut_add_shape` `shape: "letterbox"`, `color: "#000000"`, `atSec: 0`, `durSec: <totalDuration>` on a top overlay track.

2. **Dialogue Intro → Beat Drop:**
   - Start with clean dialogue audio (`capcut_add_audio`) and slow-zooming establishing shots (`scale` `1.0 -> 1.12`, `easing: "cubic-ease"`).
   - On the beat drop, switch to `capcut_set_speed_curve` (`preset: "fast-to-slow"`) + `capcut_apply_beat_hits` (`style: "zoom-punch"` or `"hard-shake"`).

3. **Cinematic Transitions & Grade:**
   - Connect clips with `capcut_add_transition` (`slug: "dissolve"` or `"vertical-blur-ii"`, `durSec: 0.4`).
   - Apply subtle cinematic grade (`capcut_set_color_adjust` `contrast: 0.15, shadows: -0.1, saturation: -0.1`).
