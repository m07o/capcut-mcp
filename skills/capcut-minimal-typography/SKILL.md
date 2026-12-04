---
name: capcut-minimal-typography
description: >-
  Style minimal viral reel typography in CapCut: giant low-opacity stroked
  background words, bold primary titles with typewriter/type-2 animations,
  sliding highlight-box captions, curved dash accents, and micro decorative text.
---

# Minimal Viral Typography & Highlight Boxes

1. **Primary Title:** `capcut_add_text` `bold: true`, `fontSize: 30–40`, `color: "#333333"` + `capcut_add_animation` `kind: "in"`, `slug: "type-2"` (or `"typewriter"`).
2. **Highlight-Box Word:**
   - Background box: `capcut_add_shape` `shape: "rectangle"`, `color: "#333333"`, `width: 360`, `height: 90` + `capcut_add_animation` `kind: "in"`, `slug: "slide-right"`.
   - Text on top: `capcut_add_text` `color: "#FFFFFF"`, `bold: true` + `capcut_add_animation` `kind: "in"`, `slug: "type-1"`.
3. **Giant Background Watermark Word:**
   - `capcut_add_text` `fontSize: 200`, `bold: true`, `italic: true`, `borderWidth: 1`, `borderColor: "#333333"`, `opacity: 0.2`.
4. **Curved Dash Accents & Micro Text:**
   - Dashes: `capcut_add_text` `"---"`, `fontSize: 13`, `curve: 45`, `color: "#333333"`.
   - Micro detail: `capcut_add_text` multi-line `fontSize: 5`, `color: "#333333"`, `opacity: 0.7`.
