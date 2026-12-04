---
name: capcut-transitions-and-flow
description: >-
  Connect multiple scenes smoothly in CapCut using transitions (dissolve,
  rgb-glitch, vertical-blur-ii, pull-in, light-sweep-ii, black-fade) and clean timeline
  ordering across compound clips. Use when assembling a multi-scene reel.
---

# Multi-Scene Transitions & Flow

1. **Keep Scenes Sequential on Main Track:**
   - Group each completed scene into a Compound Clip (`capcut_create_compound_clip`), or place scenes sequentially (`Scene 2 atSec = Scene 1 endSec`).
   - Verify zero single-track overlaps with `capcut_validate`.

2. **Attach Transitions to the Outgoing Scene:**
   - Always attach `capcut_add_transition` to the **first** (outgoing) segment of the pair:
     - Minimal/clean cut: `slug: "dissolve"`, `durSec: 0.35–0.5`
     - Tech/energetic beat: `slug: "rgb-glitch"` or `"urban-glitch"`, `durSec: 0.3`
     - Fast zoom beat: `slug: "vertical-blur-ii"` or `"pull-in"`, `durSec: 0.35`
     - Light flash accent: `slug: "light-sweep-ii"` or `"white-flash"`, `durSec: 0.3`
   - Search all available transitions with `capcut_list_presets` (`category: "transitions"`).
