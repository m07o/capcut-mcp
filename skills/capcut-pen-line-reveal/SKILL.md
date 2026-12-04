---
name: capcut-pen-line-reveal
description: >-
  Draw smooth curved vector-style lines (Pen tool style) in CapCut and apply
  feathered circle or split masks for subtle background texture and line-reveal
  animations.
---

# Curved Pen Line Texture & Mask Reveal

1. **Generate Curved Line:**
   - `capcut_add_shape` `shape: "curved_line"`, `strokeColor: "#9CA3AF"` (or `"#666666"`), `strokeWidth: 20–40`, `width: 800`, `height: 500`, `opacity: 0.4–0.6`.
   - Pass custom `points: [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]` for custom cubic Bezier curves.
2. **Mask for Texture or Reveal:**
   - **Soft Texture:** `capcut_add_mask` `slug: "circle"`, `invert: true`, `feather: 50`.
   - **Line Reveal:** `capcut_add_mask` `slug: "split"`, `feather: 30`, `rotation: 0`.
