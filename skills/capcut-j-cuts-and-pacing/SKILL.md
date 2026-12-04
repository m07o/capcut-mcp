---
name: capcut-j-cuts-and-pacing
description: >-
  Apply J-cuts and audio-first pacing in CapCut for talking-head Reels: keep
  audio on a separate track, trim dead air, lead incoming audio 0.1–0.3s before
  the visual cut so speech flows seamlessly, and group audio before captioning.
---

# J-Cuts & Audio-First Pacing

1. **Separate Audio & Cut Dead Air:**
   - Place narration/dialogue on its own `audio` track (`capcut_add_audio`), or trim pauses tightly with `capcut_split_segment` / `capcut_trim_segment`.

2. **Create J-Cuts Between Clips:**
   - Start the next clip's audio `0.15–0.3s` **before** the visual cut (`audioAtSec = nextVideoAtSec - 0.2`) while trimming the outgoing video clip (`capcut_trim_segment`) to meet the incoming video cleanly.
   - This eliminates awkward breath gaps and keeps retention high.

3. **Keep Captions Gap-Free:**
   - When generating or placing captions across J-cut clips, align text segments directly to the continuous audio timeline rather than individual video clip boundaries.
