---
name: capcut-smooth-keyframe-motion
description: >-
  Apply smooth keyframe animations with CapCut easing curves (cubic-ease,
  cubic-out, quad-ease, ease-in-out) for zooms, pop-outs, rotations, and
  position slides. Use instead of static transforms whenever motion is needed.
---

# Smooth Keyframe Motion & Easing Graphs

Always pair at least 2 keyframes per property via `capcut_add_keyframes` (`timeSec` is relative to segment start):

- **Smooth Zoom-In / Camera Push:**
  `scale` `1.0 -> 1.25` (or `1.3 -> 1.0` for punch-in) with `easing: "cubic-ease"`.
- **Pop-Out Entrance:**
  `scale` `0.5 -> 1.0` + `position_y` `-0.15 -> 0.0` with `easing: "cubic-out"`.
- **3D Tilt / Float:**
  `position_y` + `rotation` (`0 -> 10` deg) with `easing: "quad-ease"`.
- **Never use alpha keyframes for fades** (CapCut ignores `KFTypeAlpha` on render); use `capcut_add_animation` with `slug: "fade-in"` / `"fade-out"` instead.
