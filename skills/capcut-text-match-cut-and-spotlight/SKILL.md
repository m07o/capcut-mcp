---
name: capcut-text-match-cut-and-spotlight
description: >-
  Create documentary Text Match-Cuts (rapid 0.17s screenshots centered on a
  keyword with yellow Multiply highlight bar, tick SFX, vignette, wide-angle,
  and motion blur), Spotlight Mask text reveals, and Light Sweep highlights.
---

# Documentary Text Match-Cut, Spotlight Mask & Light Sweep

1. **Documentary Text Match-Cut:**
   - Place 4–8 article/Wikipedia screenshots sequentially (`0.17s` / 5 frames each), scaling and positioning each so the target keyword sits dead-center.
   - Place a yellow highlight bar (`capcut_add_shape` `shape: "rectangle"`, `color: "#FACC15"`, `blendMode: "multiply"`) over the center keyword, revealed with a `split` mask.
   - Add `tick` SFX at every `0.17s` cut point.
   - Group all layers (`capcut_create_compound_clip`) and apply `vignette`, `chromatic-quirk` (`value: 0.2`), `wide-angle` (`value: 0.25`), and `motion-blur` (`value: 0.5`).

2. **Spotlight Mask Text Reveal:**
   - Group text in `capcut_create_compound_clip`, apply `capcut_add_mask` (`slug: "circle"`, `size: 0.25`, `feather: 15`), animate across the text, then expand the mask size at the end + add `edge-glow`.

3. **Light Sweep & Cinematic Intro:**
   - Duplicate subject/text, brighten (`brightness: 1.0`), apply rotated `filmstrip` mask (`rotation: -45`, `feather: 15–70`), and group with `edge-glow` + subtle `scale` `0.8 -> 1.0` zoom.
