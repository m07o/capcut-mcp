---
name: capcut-ui-mockups-and-cards
description: >-
  Build animated SaaS/social UI mockups and cards in CapCut: Instagram post
  mockups with circular avatar and screen-recording inside, DM notification
  bubbles, option bars, and User Skills progress-bar cards using shapes, masks,
  and keyframes.
---

# Animated Social & SaaS UI Mockups

1. **Option Bars / DM Notification Bubbles:**
   - Card base: `capcut_add_shape` `shape: "rounded_rect"`, `color: "#3F3F46"`, `colorEnd: "#18181B"`, `cornerRadius: 35–55`, `opacity: 0.4–0.8`.
   - Avatar: `capcut_add_image` → `capcut_add_mask` `slug: "circle"`.
   - Sender/message/timestamp: `capcut_add_text` (`bold: true` for sender, smaller gray for `"Now"`, body text below).
   - Group all card layers with `capcut_create_compound_clip` and slide in with `capcut_add_keyframes` (`position_y` + `easing: "cubic-out"`).

2. **Instagram Post / Phone Screen Mockup:**
   - Place phone/post frame (`capcut_add_image`).
   - Place screen recording (`capcut_add_video`) on a track above/inside it, scale to fit, and crop with `capcut_add_mask` `slug: "rectangle"`, `roundCorner: 15`.
   - Group frame + screen recording + avatar into a Compound Clip and animate (`position_y` + `scale` with `cubic-out`).

3. **Progress-Bar / Skills Card:**
   - Base `rounded_rect` card + 3 thin `rounded_rect` bars (`cornerRadius: 20`) + small icons + title text → group with `capcut_create_compound_clip` and animate in/out.
