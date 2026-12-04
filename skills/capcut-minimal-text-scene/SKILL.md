---
name: capcut-minimal-text-scene
description: >-
  Build a Text-Centered 3D Depth Viral Minimal Reel scene in CapCut: white
  background, giant 200pt bold italic stroked background word at 20% opacity,
  subtle shadow overlay, central bold title with supporting words, 3D prop
  slowed to 0.4x with quad-ease Y/rotation keyframes, thick curved pen line,
  and global cubic-ease zoom. Use for quote, hook, or typography-led scenes.
---

# Text-Centered 3D Depth Minimal Reel Scene

1. **Canvas & Background (Tracks 0–2):**
   - `capcut_set_canvas` `ratio: "9:16"`, `fps: 30`.
   - `capcut_add_shape` `shape: "solid"`, `color: "#FFFFFF"`.
   - Giant background word: `capcut_add_text` `fontSize: 200`, `bold: true`, `italic: true`, `borderWidth: 1`, `borderColor: "#333333"`, `opacity: 0.2`, `posX: 0`, `posY: 0`.
   - Subtle shadow overlay: `capcut_add_shape` `shape: "shadow"`, `color: "#000000"`, `opacity: 0.1`.

2. **Main Text Composition (Tracks 3–5):**
   - Place the primary hook/word in the center with a bold font (`capcut_add_text` `bold: true`, `hasShadow: true`, `shadowAlpha: 0.25`).
   - Place smaller supporting words around the center; keep animations minimal (`fade-in` or `type-1`).

3. **3D Prop / Key Element (Track 6):**
   - `capcut_add_video` (or image) with `speed: 0.4` for smooth slow-motion.
   - `capcut_add_keyframes`: at `0s` slightly lower (`posY: -0.15`, `rotation: 0`) → at `3.0s` target position & tilt (`posY: 0.05`, `rotation: 12`) with `easing: "quad-ease"`.

4. **Thick Curved Accent & Global Zoom (Track 7):**
   - `capcut_add_shape` `shape: "curved_line"`, `strokeColor: "#666666"`, `strokeWidth: 40`, `opacity: 0.4`.
   - `capcut_create_compound_clip` on the composition → `capcut_add_keyframes` `scale` `1.0 -> 1.2` over `0s -> 3.0s` with `easing: "cubic-ease"`.
