---
name: capcut-minimal-object-scene
description: >-
  Build an Object-Centered Viral Minimal Reel scene in CapCut: white background
  with soft filmstrip shade, chroma-keyed 3D/rotating central object with
  blurred black drop shadow, animated circle backdrop, bold + boxed + curved
  minimal typography, pen curved lines with mask, and global chromatic/blur/zoom
  polish. Use when the video focuses on a single central object, icon, or product.
---

# Object-Centered Minimal Reel Scene

Follow this exact layer stack (bottom to top, each on its own track via `capcut_add_track`):

1. **Canvas & Background (Tracks 0–1):**
   - `capcut_set_canvas` with `ratio: "9:16"`, `fps: 30`.
   - `capcut_add_shape` `shape: "solid"`, `color: "#FFFFFF"`.
   - Add soft shade: either `capcut_add_shape` `shape: "shadow"`, `opacity: 0.25` OR apply `capcut_add_mask` `slug: "filmstrip"`, `invert: true`, `feather: 75` on a slightly darkened background (`white: -0.4`).

2. **Animated Circle Backdrop (Track 2):**
   - `capcut_add_shape` `shape: "circle"`, `color: "#333333"`, `width: 700`, `height: 700`.
   - `capcut_add_keyframes`: `scale` from `0.5` at `0s` to `1.2` at `1.0s` with `easing: "cubic-ease"`.

3. **Central Object + Drop Shadow (Tracks 3–4):**
   - `capcut_add_video` (or `capcut_add_image`) for the central object (set `speed: 2.0` if slow).
   - If green screen: `capcut_set_chroma_key` `color: "#00FF00"`, `intensity: 0.75`.
   - `capcut_set_color_adjust`: `saturation: -0.5`, `exposure: 0.1`, `contrast: 0.1`.
   - `capcut_duplicate_segment` onto a track *below* the object → `capcut_set_color_adjust` `shadowSilhouette: true` → `capcut_add_effect` `slug: "blur"`, `bindSegmentId`, `value: 1.0` → `capcut_set_props` `opacity: 0.6`.
   - Group object + shadow with `capcut_create_compound_clip`.

4. **Typography & Decorative Details (Tracks 5–8):**
   - Dash accents: `capcut_add_text` `"---"`, `color: "#333333"`, `fontSize: 13`, `curve: 45`, `capcut_add_animation` `kind: "in"`, `slug: "type-1"`, `durSec: 1.5`.
   - Main word: `capcut_add_text` `bold: true`, `fontSize: 30`, `color: "#333333"`, `capcut_add_animation` `kind: "in"`, `slug: "type-2"`.
   - Highlighted word: `capcut_add_shape` `shape: "rectangle"`, `color: "#333333"` with `capcut_add_animation` `kind: "in"`, `slug: "slide-right"` + white text on top with `type-1`.
   - Micro background text: `capcut_add_text` `fontSize: 5`, `color: "#333333"`, `opacity: 0.7`.
   - Pen texture: `capcut_add_shape` `shape: "curved_line"`, `strokeColor: "#666666"`, `opacity: 0.5`, `capcut_add_mask` `slug: "circle"`, `invert: true`.

5. **Global Scene Polish:**
   - `capcut_create_compound_clip` on the foreground layers → `capcut_add_effect` `slug: "chromatic-quirk"`, `value: 0.25` + `slug: "blur"`, `durSec: 0.7`, `value: 0.4`.
   - `capcut_add_keyframes` on the compound clip: `scale` `1.3 -> 1.0` and `rotation` `10 -> 0` over `0s -> 1.0s` with `easing: "cubic-ease"`.
