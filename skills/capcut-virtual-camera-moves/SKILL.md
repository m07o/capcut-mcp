---
name: capcut-virtual-camera-moves
description: Apply 65 procedural virtual camera moves (punch-ins, dollies, handheld, whips, impacts, tilts) aimed at a subject focus point without revealing black canvas edges.
---

# CapCut Virtual Camera Moves (65 Presets)

Use this skill to add dynamic camera motion to static shots, B-roll, or talking-head clips.

## Workflow
1. **Discover Presets**:
   - Call `capcut_list_camera_moves` (optionally filtered by `category`: `zoom`, `drift`, `handheld`, `whip`, `impact`, `rotation`).
2. **Choose Move by Scene Intent**:
   - **Emphasis / Hook**: `punch_in`, `crash_zoom`, `snap_zoom`, `step_zoom_in`.
   - **Cinematic B-Roll**: `slow_push`, `slow_pull`, `drift_left`, `drift_right`, `cinema_float`.
   - **Documentary / Vlog**: `handheld_subtle`, `breathing`, `float_figure8`.
   - **Beat Drops / Phonk / Hype**: `bass_thump`, `bounce_hit`, `impact_jolt`, `whip_left`, `whip_right`.
3. **Aim & Apply Safely**:
   - Pass `focusX` and `focusY` (normalized `-1..1`, e.g. from `capcut_view_frames`) so zooms lock onto the speaker's face or product. Position offsets are automatically clamped so no black edges ever appear.
   - Use `replace: true` if re-animating a time range.
