---
name: capcut-multi-agent-director
description: >-
  Orchestrate a 3-role multi-agent video editing pipeline (Director -> Builder ->
  Critic/QA) using structured JSON handoffs and capcut-mcp tools. Use when
  autonomously planning, building, and quality-checking a complete CapCut reel.
---

# Multi-Agent Editing Pipeline (Director → Builder → Critic)

To avoid token waste and circular chat, run edits through **3 structured roles** with a **maximum of 2 Critic revision loops**:

## Role 1: Director (Creative Planner)
- **Input:** Topic, script, voiceover timestamps, and available media files.
- **Job:** Break the video into `1.5–3.5s` scenes, select the matching scene skill (`capcut-minimal-object-scene`, `capcut-minimal-character-scene`, or `capcut-minimal-text-scene`) + supporting skills (`capcut-audio-mix-and-sfx`, `capcut-transitions-and-flow`, `capcut-pacing-and-captions`).
- **Output (Structured JSON Plan):**
  - `canvas`: `{ ratio: "9:16", fps: 30 }`
  - `scenes[]`: `{ index, startSec, durSec, archetypeSkill, palette, layers[], textOverlays[], keyframes[], effects[], transitionToNext }`
  - `audio`: `{ voiceover, music, sfx[] }`

## Role 2: CapCut Builder (Executor)
- **Input:** The Director's JSON Plan.
- **Job:** Execute the plan via `capcut_*` tools:
  1. `capcut_clone_draft` (`empty: true`) → `capcut_set_canvas`.
  2. Create a separate track (`capcut_add_track`) for each overlapping layer.
  3. Build shapes, media, chroma/matting, duplicated shadows, masks, animations, and keyframes with easing (`cubic-ease`, `cubic-out`, `quad-ease`).
  4. Group scenes with `capcut_create_compound_clip`, apply global effects/transitions, and mix audio.

## Role 3: Critic / QA Reviewer (Validator)
- **Input:** Unsaved in-session draft.
- **Job:** Run `capcut_read_timeline` and `capcut_validate` and verify:
  1. `validation.ok === true` (zero single-track overlaps, zero render_index clashes, zero missing media).
  2. Canvas is `9:16` (or requested ratio) and duration matches the audio/script.
  3. Motion keyframes exist on foreground/camera layers with easing (no static flat scenes, and no alpha keyframes used for fades).
  4. Text overlays are legible and timed inside their scene bounds.
- **Output:** `{ status: "PASS" | "FAIL", fixes: [...] }`.
  - If `FAIL`, Builder applies only the listed `fixes` and Critic re-checks (max 2 loops).
  - Once `PASS`, ensure CapCut is closed and call `capcut_save`.
