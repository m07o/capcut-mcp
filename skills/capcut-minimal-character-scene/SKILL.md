---
name: capcut-minimal-character-scene
description: >-
  Build a Character-Based Pop-Out Viral Minimal Reel scene in CapCut: white
  background, 10% opacity grid with feathered circle mask, rotated gradient
  rounded-rectangle card, character popping out of the card with rectangle mask
  clipping and blurred shadow, supporting quotes, pen line reveal, and wide-angle
  3D depth. Use when featuring a person, portrait, or character.
---

# Character-Based Pop-Out Minimal Reel Scene

Follow this layer stack (each overlapping layer on its own track via `capcut_add_track`):

1. **Canvas, White BG & Feathered Grid (Tracks 0–1):**
   - `capcut_set_canvas` `ratio: "9:16"`, `fps: 30`.
   - `capcut_add_shape` `shape: "solid"`, `color: "#FFFFFF"`.
   - `capcut_add_shape` `shape: "grid"`, `color: "#000000"`, `fillAlpha: 0.1`, `gridSpacing: 80` → `capcut_add_mask` `slug: "circle"`, `size: 0.65`, `feather: 40`.

2. **Gradient Rounded Card (Track 2):**
   - `capcut_add_shape` `shape: "rounded_rect"`, `width: 650`, `height: 850`, `color: "#7DD3FC"`, `colorEnd: "#1E3A8A"`, `cornerRadius: 25`, `rotation: 4`.

3. **Pop-Out Character + Clipped Shadow (Tracks 3–4):**
   - `capcut_add_image` (or `capcut_add_video`) for the character; if needed, `capcut_set_matting` `enabled: true`.
   - Position so the head/upper body extends slightly outside the top of the card.
   - `capcut_add_keyframes`: start at `0s` smaller & lower inside the card (`scale: 0.6, posY: -0.15`) → `2.0s` full pop-out (`scale: 1.0, posY: 0.0`) with `easing: "cubic-out"`.
   - Duplicate character below (`capcut_duplicate_segment`) → `capcut_set_color_adjust` `shadowSilhouette: true` → `capcut_add_effect` `slug: "blur"`, `bindSegmentId`, `value: 1.0` → `capcut_set_props` `opacity: 0.5`.
   - Group character + shadow with `capcut_create_compound_clip`, then apply `capcut_add_mask` `slug: "rectangle"`, `roundCorner: 10` sized to the card so the bottom edge clips cleanly inside the card.

4. **Character Details & Curved Line (Tracks 5–7):**
   - Add character name, quote, and short tagline via `capcut_add_text` in varied sizes with `capcut_add_animation` (`fade-in`, `pop-up`).
   - `capcut_add_shape` `shape: "curved_line"`, `strokeColor: "#D1D5DB"`, `strokeWidth: 35`, `opacity: 0.6` → `capcut_add_mask` `slug: "split"`, `feather: 30`.

5. **Global 3D Depth Polish:**
   - `capcut_create_compound_clip` on scene layers → `capcut_add_keyframes` `scale` `1.25 -> 1.0` over `0s -> 2.0s` (`easing: "cubic-out"`) + `capcut_add_effect` `slug: "wide-angle"`, `value: 0.2`.
