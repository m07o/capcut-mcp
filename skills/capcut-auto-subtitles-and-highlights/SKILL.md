---
name: capcut-auto-subtitles-and-highlights
description: Import SRT/VTT subtitles, highlight power words in gold/cyan, and bulk-restyle all captions across a CapCut timeline in one call.
---

# CapCut Auto Subtitles & Keyword Highlights

Use this skill whenever the user has `.srt`/`.vtt` captions or wants consistent viral subtitles across a video.

## Workflow
1. **Import SRT/VTT with Keyword Highlighting**:
   - Call `capcut_add_subtitle` with `srtPath` (or raw `srt` string).
   - Set `posY: -0.55` (bottom third, above TikTok/Reels UI), `fontSize: 12`, `bold: true`, `color: "#FFFFFF"`, `borderWidth: 0.08`, `borderColor: "#000000"`, `hasShadow: true`.
   - Pass `highlightWords: ["key", "secret", ...]` and `highlightColor: "#FFD700"` so key terms pop automatically inside each cue.
   - Optionally pass `animation: "pop_up"` or `"fade_in"` for snappy entrance.
2. **Bulk Restyle Existing Captions**:
   - If captions already exist on a draft and need a uniform look, call `capcut_restyle_captions` with `dryRun: true` first to preview matched segments, then apply with `dryRun: false`.
