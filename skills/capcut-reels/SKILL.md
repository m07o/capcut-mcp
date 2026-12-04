---
name: capcut-reels
description: >-
  Edit and assemble CapCut desktop drafts programmatically via the capcut MCP
  server, including viral minimal motion-graphics reels: 9:16 canvas, procedural
  shapes/gradients/grids/curved lines, keyframes with cubic/quad easing curves,
  masks (filmstrip, circle, rectangle, split), chroma key, smart matting,
  duplicated drop-shadow silhouettes, compound clips, effects, animations, and
  rich/curved text.
---

# CapCut Reels & Motion Graphics Pipeline

This skill drives real CapCut desktop projects through the **capcut MCP** (`capcut_*` tools).

## The Golden Rule
**Close CapCut on the draft before saving.** CapCut autosaves on a timer and will clobber your edits. All times at the tool boundary are in **seconds**.

## Workflow

1. **Inspect or Clone.**
   - `capcut_list_drafts` → `capcut_clone_draft` (with `empty: true` for a fresh reel) → `capcut_set_canvas` (e.g. `ratio: "9:16"`, `fps: 30`).
   - Use `capcut_list_presets` to search exact slugs for masks, effects, transitions, and animations.

2. **Build the Background & Composition (separate tracks per overlapping layer).**
   - Always create a dedicated track (`capcut_add_track`) for each overlapping layer so `capcut_validate` reports zero single-track overlaps.
   - `capcut_add_shape` with `shape: "solid"` (e.g. `#FFFFFF`), `"gradient"`, `"grid"`, `"circle"`, `"rounded_rect"` (with `cornerRadius` + `colorEnd`), `"shadow"`, or `"curved_line"` (Pen-style Bezier curves).
   - Apply soft shading or cutouts with `capcut_add_mask` (`filmstrip`, `circle`, `rectangle`, `split`, `feather`, `invert`, `roundCorner`).

3. **Add Subject, Remove Background & Create Depth Shadows.**
   - `capcut_add_video` / `capcut_add_image` → remove green screen with `capcut_set_chroma_key` (`color: "#00FF00"`, `intensity: 0.75`) or AI cutout with `capcut_set_matting`.
   - **Drop-shadow technique:** `capcut_duplicate_segment` onto a track below the subject → `capcut_set_color_adjust` with `shadowSilhouette: true` → `capcut_add_effect` (`slug: "blur"`, `bindSegmentId`) → lower `opacity` (`0.5–0.6`) with `capcut_set_props`.

4. **Animate with Keyframes, Easing & Presets.**
   - `capcut_add_keyframes` on `scale`, `position_x`, `position_y`, `rotation` using `easing: "cubic-ease"`, `"cubic-out"`, `"quad-ease"`, or `"ease-in-out"`.
   - `capcut_add_animation` for `in` / `out` / `combo` presets (`typewriter`, `fade-in`, `pop-up`, etc.).
   - `capcut_add_text` / `capcut_set_text_style` for bold/italic/stroke/shadow/curved (`curve`) typography.

5. **Group & Polish with Compound Clips + Global Effects.**
   - `capcut_create_compound_clip` to group scene layers so you can apply a unified zoom/rotation keyframe or global effect (`capcut_add_effect`, e.g. `blur` or `chromatic-aberration`) across the whole composition.

6. **Validate & Save.**
   - `capcut_validate` → ensure CapCut is closed → `capcut_save`.
   - Reopen in CapCut to preview and export.
