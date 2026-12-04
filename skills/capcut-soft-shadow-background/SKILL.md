---
name: capcut-soft-shadow-background
description: >-
  Create clean minimal white/light backgrounds with soft vignette/filmstrip
  shading or subtle feathered grid overlays in CapCut. Use at the start of any
  minimal aesthetic reel before placing foreground elements.
---

# Clean Minimal Background with Soft Shade & Grid

1. **Set Vertical Canvas:** `capcut_set_canvas` `ratio: "9:16"`, `fps: 30`.
2. **Base White Layer:** `capcut_add_shape` `shape: "solid"`, `color: "#FFFFFF"` on its own background track.
3. **Add Soft Depth (choose one):**
   - **Filmstrip Shade:** Duplicate or darken a white layer (`capcut_set_color_adjust` `white: -0.4`), then apply `capcut_add_mask` `slug: "filmstrip"`, `invert: true`, `feather: 75`.
   - **Shadow Overlay:** `capcut_add_shape` `shape: "shadow"`, `color: "#000000"`, `opacity: 0.12` on a track above the white base.
   - **Feathered Grid:** `capcut_add_shape` `shape: "grid"`, `color: "#000000"`, `fillAlpha: 0.1`, `gridSpacing: 80`, then `capcut_add_mask` `slug: "circle"`, `size: 0.65`, `feather: 40`.
