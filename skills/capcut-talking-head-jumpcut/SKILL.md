---
name: capcut-talking-head-jumpcut
description: Automatically remove silent pauses from talking-head footage with alternating punch-in zooms, inspect frames for safe text/crop placement, and duck background music under speech.
---

# CapCut Talking-Head Jump Cut & Auto-Ducking

Use this skill for podcasts, talking-head Reels, YouTube explainers, or vlogs with pauses.

## Workflow
1. **Inspect Framing First**:
   - Call `capcut_view_frames` (e.g. `maxFrames: 4`) to inspect the speaker's face position (`focusX`, `focusY`) and headroom before choosing zoom or caption placement.
2. **Preview & Cut Pauses**:
   - Call `capcut_detect_pauses` (`noiseDb: -35`, `minSilenceSec: 0.6`) to see how much dead air will be cut.
   - Call `capcut_add_video_without_pauses` with `padSec: 0.08` and `punchInZoom: 1.12` (aimed at `punchInFocusX`/`punchInFocusY`) so every other jump cut punches in smoothly to hide the cut.
3. **Add Background Music with Auto-Ducking**:
   - Call `capcut_add_background_music` with `volume: 0.38`, `duckVolume: 0.12`, `fadeInSec: 1.5`, `fadeOutSec: 2.0`, `loop: true`.
   - The music automatically loops to match the timeline and ducks smoothly during speech segments.
4. **Ripple Fixes**:
   - If you trim or remove a clip later, use `capcut_ripple_edit` (`rippleAll: true`) so subtitles and overlays stay in sync.
