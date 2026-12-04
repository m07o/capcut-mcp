---
name: capcut-twixtor-speed-ramps
description: >-
  Create smooth Twixtor-style slow-motion and velocity speed-ramp edits in
  CapCut synced to music beats, paired with smooth zoom-outs, camera shake,
  and optical-flow export settings.
---

# Twixtor Slow-Motion & Velocity Speed Ramps

1. **Constant Twixtor Slow-Mo vs Velocity Curve:**
   - **Constant Slow-Mo:** Set `speed: 0.3` or `0.4` via `capcut_set_props` (best for smooth single-action shots).
   - **Beat-Synced Speed Ramp:** Call `capcut_set_speed_curve` with `preset: "fast-to-slow"`, `"slow-to-fast"`, `"fast-slow-fast"`, or `"montage"` (or custom `points: [{ x: 0..1, y: speed }]`) so the clip snaps fast on the beat and slows down smoothly.

2. **Smooth Zooms (Skip Graphs Under 0.5s):**
   - For clips longer than `0.5s`, pair `scale` keyframes (`1.7 -> 1.0` for zoom-out, or `1.0 -> 1.7` for zoom-in) with `easing: "cubic-out"` or `"cubic-ease"`.
   - For ultra-short clips (`< 0.5s`), use `"linear"` keyframes because the cut is too fast for easing curves to be noticeable.

3. **Impact Effects:**
   - Add `capcut_add_effect` (`slug: "camera-shake"`, `durSec: 0.4`, `value: 0.45`) on beat hits.
   - When exporting in CapCut Desktop, enable **Optical Flow** (for smooth interpolated frames) and export at `60fps` (or `120fps` via frame interpolation) with high bitrate (`30–50 Mbps` for 1080p).
