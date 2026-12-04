---
name: capcut-bounce-and-physics-keyframes
description: >-
  Master keyframe pacing and physics in CapCut: slow vs dramatic zooms,
  cubic/quad easing curves, smooth color shifts across clips/text, and
  multi-bounce gravity physics on the Y-axis.
---

# Keyframe Pacing, Color Shifts & Bounce Physics

1. **Slow vs Dramatic Zooms (`capcut_add_keyframes`):**
   - **Slow Cinematic Zoom:** `scale` `1.0` at `0s` → `1.15` at clip end (`easing: "cubic-ease"`).
   - **Dramatic Punch-In:** `scale` `1.0` at `0s` → `1.35` at `0.35s` (`easing: "cubic-out"`).

2. **Color Shift Over Time:**
   - Keyframe `saturation`, `contrast`, and `brightness` from `0s` (`0.0`) to end of clip (e.g. `saturation: -0.6, brightness: -0.2`) for smooth mood transitions.

3. **Gravity & Decreasing Bounce Physics (Y-Axis):**
   - Drop from top (`posY: 0.9`) at `0s` to floor (`posY: -0.6`) at `0.5s` (`easing: "cubic-in"`).
   - Add decreasing bounce peaks every `0.3–0.4s`:
     - `0.5s`: `-0.6` → `0.7s`: `-0.2` (`cubic-out`) → `0.9s`: `-0.6` (`cubic-in`)
     - `1.05s`: `-0.4` (`cubic-out`) → `1.2s`: `-0.6` (`cubic-in`)
     - `1.3s`: `-0.52` (`cubic-out`) → `1.4s`: `-0.6` (`cubic-in`).
