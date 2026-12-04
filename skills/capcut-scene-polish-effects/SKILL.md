---
name: capcut-scene-polish-effects
description: >-
  Final polish pass for a CapCut minimal reel scene: group all layers into a
  compound clip, add subtle chromatic-quirk, blur-to-sharp intro, or wide-angle
  3D depth, and apply a smooth global cubic-ease zoom/rotation.
---

# Final Scene Polish (Compound Clip + Effects + Global Motion)

1. **Group Scene Layers:** `capcut_create_compound_clip` on the foreground/scene segments so effects and camera motion affect everything uniformly.
2. **Subtle Visual Effects (pick 1–2):**
   - **Chromatic Accent:** `capcut_add_effect` `slug: "chromatic-quirk"`, `value: 0.25` (keep subtle).
   - **Blur Intro:** `capcut_add_effect` `slug: "blur"`, `atSec: 0`, `durSec: 0.65`, `value: 0.4`.
   - **3D Wide-Angle Depth:** `capcut_add_effect` `slug: "wide-angle"`, `value: 0.2`.
3. **Global Camera Motion:**
   - `capcut_add_keyframes` on the compound clip: `scale` `1.25 -> 1.0` (or `1.0 -> 1.2`) and optional `rotation` `10 -> 0` with `easing: "cubic-ease"` or `"cubic-out"`.
