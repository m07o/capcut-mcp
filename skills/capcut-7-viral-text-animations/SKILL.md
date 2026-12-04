---
name: capcut-7-viral-text-animations
description: >-
  Create all 7 viral CapCut text animation styles: word-by-word pop/inline/centered,
  Bounce Up, Bouncy Slide Up, Bouncy Slide Up with Glow Pops, Mixed-Font Text
  Composition, SaaS sliding text animation, and Apple-style Text Highlighter bar.
---

# 7 Viral Text Animation Styles

1. **Word-by-Word Variations (0.15–0.3s per word):**
   - **Center Pop:** Place each word on its own text segment sequentially at center (`posX: 0, posY: 0`) with `pop-up` (`capcut_add_animation`).
   - **Inline Sentence Builder:** Place each word on its own track/layer positioned side-by-side (`posX` offset) so the sentence builds left-to-right; keep earlier words visible until sentence end.
   - **Centered-Line Builder:** Each new segment contains the cumulative words so far, keeping the growing line centered.

2. **Bounce Up & Bouncy Slide Up:**
   - **Bounce Up:** `capcut_add_keyframes` on `scale`: `0 -> 1.08` (`0.1s`, `cubic-out`) → `1.0` (`0.2s`, `cubic-ease`).
   - **Bouncy Slide Up:** `position_y` `-0.2 -> 0.02 -> 0.0` over `0.3s` (`cubic-out`), paired with `capcut_add_animation` `kind: "in"`, `slug: "blur"` (`durSec: 0.25`), then group all words with `capcut_create_compound_clip` and add a global `scale` `1.4 -> 1.0` + `posX` slide (`cubic-out`).

3. **Bouncy Slide Up with Glow Pops:**
   - On a dark background, duplicate each word layer, set an accent color (`#A855F7` / `#38BDF8`), trim to `0.2s`, add `fade-out` + `capcut_add_effect` (`slug: "edge-glow"`, `value: 0.35`).

4. **Mixed-Font Text Composition:**
   - Pick 1 primary keyword (`bold: true`, `fontSize: 48`, `#111111`), surround it with smaller secondary words (`fontSize: 18–24`, `#4B5563` / `#9CA3AF`, italic/script) in a tight cluster, and animate with `slide-up` / `fade-in`.

5. **SaaS Text Animation:**
   - Reveal words with bouncy slide-up, style the final keyword as `bold: true, italic: true` in an accent color (`#3B82F6`), group into a Compound Clip, and keyframe `position_x` (`cubic-ease`) so the active phrase glides smoothly into center.

6. **Apple-Style Text Highlighter:**
   - Place a `rounded_rect` highlight bar (`color: "#BAE6FD"`, `cornerRadius: 0`) behind the text + two thin vertical cursor lines with dot caps on left/right.
   - Animate the right handle + highlight bar `scaleX` / `split` mask from left to right over `1.0s` with `easing: "cubic-ease"`.
