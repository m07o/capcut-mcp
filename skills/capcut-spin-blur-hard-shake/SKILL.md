---
name: capcut-spin-blur-hard-shake
description: >-
  Create high-energy Fictic / TR EDITZ Spin + Blur + Hard Shake beat-sync edits
  in CapCut using rotation keyframes, camera-shake, blur, and speed ramps.
---

# Spin + Blur + Hard Shake Beat-Sync Edit

1. **Cut Clips to Beats & Apply Twixtor Speed Ramps:**
   - Trim each clip to end cleanly on a beat (`capcut_trim_segment`), and apply `capcut_set_speed_curve` (`preset: "fast-slow-fast"` or `"fast-to-slow"`).

2. **Apply Spin + Blur + Hard Shake on Beat Drops:**
   - Call `capcut_apply_beat_hits` with `beatsSec: [...]`, `style: "spin-blur"`, `durSec: 0.35`, `intensity: 0.7`, `segmentId` (rotates `0 -> 360` with `cubic-out` + adds `camera-shake` and `blur` on separate effect tracks).
   - For non-spinning hard-shake hits, use `style: "hard-shake"`.

3. **Transition Between Clips:**
   - Add `capcut_add_transition` (`slug: "vertical-blur-ii"` or `"rgb-glitch"`, `durSec: 0.25`) between fast beat clips.
