---
name: capcut-counter-and-digit-scroll
description: >-
  Build retention-boosting number animations in CapCut: rapid counting numbers
  with motion blur, slot-machine vertical digit/timeline scrolls inside a
  feathered rectangle mask, and circular countdown timer rings.
---

# Counters, Digit Scrolls & Timer Rings

1. **Rapid Counting Numbers (0 → Target):**
   - Create sequential `capcut_add_text` segments of `0.1s` each (e.g. `100,000`, `245,000`, `512,000`, ..., `1,000,000`) on one text track.
   - Group all number segments with `capcut_create_compound_clip` and add `capcut_add_effect` (`slug: "motion-blur"`, `value: 0.5`).

2. **Slot-Machine Digit / Timeline Scroll:**
   - For each digit column (or timeline list like `"Jan\nFeb\nMar..."`), create a multi-line `capcut_add_text` (`0\n1\n2...\n9`).
   - Keyframe `position_y` from top digit to target digit over `1.0–2.0s` (`easing: "cubic-out"`), staggering each column slightly.
   - Group with `capcut_create_compound_clip`, apply `capcut_add_mask` (`slug: "rectangle"`, `size: 0.15`, `feather: 25`) to reveal only one row, and add `motion-blur` (`value: 0.3`).

3. **Countdown Timer Ring:**
   - Base gray ring: `capcut_add_shape` `shape: "circle"`, `color: "#00000000"`, `strokeColor: "#4B5563"`, `strokeWidth: 24`.
   - Active blue ring on top: `capcut_add_shape` `shape: "circle"`, `color: "#00000000"`, `strokeColor: "#3B82F6"`, `strokeWidth: 24` + `capcut_add_animation` `kind: "out"`, `slug: "fade-out"` (or animate a `capcut_add_mask` reveal).
   - Place timed countdown numbers (`10`, `9`, ..., `1`) in the center.
