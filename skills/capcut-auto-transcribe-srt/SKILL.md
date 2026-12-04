---
name: capcut-auto-transcribe-srt
description: Generate a clean .srt subtitle file from raw talking-head video or audio using local Whisper before importing captions into CapCut with capcut_add_subtitle.
---

# CapCut Auto-Transcribe to SRT (Pre-Production)

Use this skill whenever the user supplies a raw talking-head video without an `.srt`/`.vtt` file and wants captions/subtitles.

## Workflow
1. **Check for Existing Captions**:
   - First check if a `.srt` or `.vtt` file already exists next to the video.
2. **Generate `.srt` Locally via Whisper**:
   - Run local Whisper CLI (or `faster-whisper` / `whisper.cpp`) on the source media to output a timed `.srt` file:
     ```bash
     whisper "/path/to/video.mp4" --model small --output_format srt --output_dir "/path/to/output"
     ```
   - For short Reels/TikToks, keep lines concise (3–5 words per cue) so captions never cover the speaker's face.
3. **Import into CapCut**:
   - Pass the generated `srtPath` to `capcut_add_subtitle` with `posY: -0.55`, `bold: true`, `highlightWords`, and `animation: "pop-up"` or `"fade-in"`.
   - If pauses were removed via `capcut_add_video_without_pauses`, transcribe AFTER exporting/rendering or align cues to the cut timeline.
