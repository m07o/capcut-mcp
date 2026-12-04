---
name: capcut-cinematic-color-grade
description: >-
  Apply a clean cinematic talking-head color grade (soft contrast, crushed
  shadows/blacks, subtle saturation, clarity/sharpness) and a dark feathered
  vignette behind text so captions and overlays pop.
---

# Cinematic Talking-Head Color Grade & Text Vignette

1. **Subtle Talking-Head Color Grade:**
   - Apply via `capcut_set_color_adjust` on talking-head segments:
     - `contrast: -0.25`, `shadows: -0.08`, `black: -0.03`, `saturation: -0.04`, `highlights: -0.1`, `sharpness: 0.2`, `clarity: 0.15`.
   - For cool/bluish UI or icon accents, lower `temperature: -0.2`.

2. **Vignette Trick for Text Readability:**
   - Place a black solid layer (`capcut_add_shape` `shape: "solid"`, `color: "#000000"`, `opacity: 0.65`) on a track **below** your text/graphics and **above** the main footage.
   - Apply `capcut_add_mask` with `slug: "circle"` (or `"split"`), `invert: true`, `feather: 70` so the edges or lower third darken smoothly and white/purple text pops clearly.
