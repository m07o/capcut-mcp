---
name: capcut-popout-card-mask
description: >-
  Create a rotated gradient rounded-rectangle card where a character or object
  smoothly pops out from inside the frame while its bottom edge stays cleanly
  masked inside the card. Use for character cards, UI cards, and portraits.
---

# 3D Pop-Out Gradient Card with Rectangle Mask

1. **Create Gradient Card:**
   - `capcut_add_shape` `shape: "rounded_rect"`, `width: 650`, `height: 850`, `color: "#7DD3FC"`, `colorEnd: "#1E3A8A"`, `cornerRadius: 25`, `rotation: 4`.
2. **Animate Subject Inside → Out:**
   - Place subject on track above card.
   - `capcut_add_keyframes`: `scale` `0.6 -> 1.0` and `position_y` `-0.15 -> 0.0` over `0s -> 2.0s` with `easing: "cubic-out"`.
3. **Clip Unwanted Bottom Overflow:**
   - Group subject + shadow via `capcut_create_compound_clip`.
   - Apply `capcut_add_mask` `slug: "rectangle"`, `roundCorner: 10`, `rotation: 4` matching the card's bounds so the subject emerges from inside the box cleanly.
