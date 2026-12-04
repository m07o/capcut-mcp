---
name: capcut-blend-overlays-and-shake-cuts
description: >-
  Use Screen blend mode for glitch/light-leak video overlays, freeze frames to
  extend short animations, and shake+blur cuts + glow accents for high-energy
  viral Reels in CapCut.
---

# Screen-Blend Overlays, Freeze Frames & Whip-Shake Cuts

1. **Screen-Blend Light Leaks & Glitch Overlays:**
   - Place overlay video above your main footage (`capcut_add_video` with `blendMode: "screen"`, or `capcut_set_props` `blendMode: "screen"`).
   - Adjust `speed` (e.g. `1.2`) and align the peak flash/glitch directly over the cut point.

2. **Extend Short Animations with Freeze Frame:**
   - When a 3D icon/chart animation finishes too early, call `capcut_freeze_frame` on that segment (defaults to the final frame) for `durSec: 1.5–3.0` so the graphic stays visible while you finish speaking.

3. **Whip-Shake + Blur Across Cuts:**
   - Place a short `capcut_add_effect` (`slug: "shake"`, `durSec: 0.35`, `value: 0.5`) + `capcut_add_effect` (`slug: "blur"`, `durSec: 0.35`, `value: 0.4`) centered across the cut (`atSec = cutSec - 0.17`).

4. **Subtle Glow on Text & Icons:**
   - Group text/icon layers with `capcut_create_compound_clip` and apply `capcut_add_effect` (`slug: "edge-glow"`, `value: 0.2`) so neon/purple highlights pop against dark vignettes.
