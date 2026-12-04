---
name: capcut-liquid-text-and-glow-outline
description: >-
  Create Liquid Text motion (chroma-keyed green text over an animated wave
  shape) and Glowing Outline borders around clips/images in CapCut.
---

# Liquid Text & Glowing Outline Borders

1. **Liquid Text Effect:**
   - Background: `capcut_add_shape` `shape: "solid"`, `color: "#0F172A"` + `capcut_add_mask` `slug: "circle"`, `invert: true`, `feather: 60`.
   - Wave layer (middle track): `capcut_add_shape` `shape: "wave"`, `color: "#38BDF8"`, `width: 1200`, `height: 600`. Keyframe `position_x` and `position_y` (`easing: "ease-in-out"`) so the wave flows across the text.
   - Text cutout (top track): `capcut_add_text` `bold: true`, `fontSize: 48`, `color: "#00FF00"`, `borderWidth: 8`, `borderColor: "#38BDF8"`.
   - Group text + BG into a Compound Clip (`capcut_create_compound_clip`) and apply `capcut_set_chroma_key` (`color: "#00FF00"`, `intensity: 0.75`) so the animated wave shows inside the letters, then top with `edge-glow`.

2. **Glowing Outline Around Clips/Images:**
   - Place a slightly larger (`1.04x` scale) colored `rounded_rect` (`cornerRadius: 15`) behind the main clip.
   - Apply `capcut_add_mask` `slug: "split"`, `rotation: 45`, `feather: 25` to the border layer + `capcut_add_effect` (`slug: "edge-glow"`, `value: 0.4`).
