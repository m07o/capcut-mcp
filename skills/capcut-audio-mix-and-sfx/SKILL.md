---
name: capcut-audio-mix-and-sfx
description: >-
  Mix voiceover, background music, and sound effects (SFX) in CapCut: keep
  narration on its own track, duck music volume smoothly with volume keyframes
  when speech plays, and place whoosh/pop/click SFX aligned to visual hits.
---

# Audio Mixing, Music Ducking & SFX Sync

1. **Separate Audio Tracks:**
   - Create dedicated tracks via `capcut_add_track` (`type: "audio"`): `voiceover`, `music`, and `sfx`.
   - Add voiceover (`capcut_add_audio`) at `volume: 1.0`.
   - Add background music at `volume: 0.25–0.35`.

2. **Music Ducking Under Voiceover:**
   - Use `capcut_add_keyframes` on the music segment (`property: "volume"`):
     - Before speech: `0.35`
     - `0.3s` into speech: `0.12` (`easing: "ease-in-out"`)
     - End of speech + `0.3s`: `0.35`

3. **SFX Sync on Visual Events:**
   - Place short SFX clips (`whoosh`, `pop`, `riser`, `click`) on the `sfx` track at the exact `atSec` of keyframe entrances, highlight-box slides, or scene transitions (`volume: 0.6–0.8`).
