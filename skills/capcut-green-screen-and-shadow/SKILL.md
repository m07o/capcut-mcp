---
name: capcut-green-screen-and-shadow
description: >-
  Remove green screen or background from a clip/image in CapCut and build a
  realistic soft 3D drop-shadow layer underneath it, then group both into a
  compound clip. Use whenever placing a 3D object, prop, or cutout subject.
---

# Chroma Key / Remove BG + 3D Drop Shadow

1. **Remove Background on Main Layer:**
   - Green screen footage: `capcut_set_chroma_key` `color: "#00FF00"`, `intensity: 0.75`.
   - Portrait/object photo or video: `capcut_set_matting` `enabled: true`.
   - Optional minimal tone grade: `capcut_set_color_adjust` `saturation: -0.5`, `exposure: 0.1`, `contrast: 0.1`.

2. **Create the Shadow Layer Underneath:**
   - `capcut_duplicate_segment` with `newTrack: true` (place its `trackRenderIndex` below the main clip).
   - Turn it pure black: `capcut_set_color_adjust` `shadowSilhouette: true`.
   - Soften it: `capcut_add_effect` `slug: "blur"`, `bindSegmentId: <shadowSegmentId>`, `value: 1.0`.
   - Reduce opacity & offset slightly: `capcut_set_props` `opacity: 0.55`, `posX: 0.02`, `posY: -0.02`.

3. **Group Both:**
   - `capcut_create_compound_clip` with `[shadowSegmentId, mainSegmentId]` so both move and scale together.
