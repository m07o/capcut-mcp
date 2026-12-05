#!/usr/bin/env node
// capcut-mcp: MCP stdio server exposing CapCut draft-editing & motion-graphics tools.
// Editing tools accumulate in an in-memory session (open -> edit -> edit -> save);
// nothing touches disk until capcut_save. All times are in SECONDS at the tool boundary.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { CapCutDraft, cloneDraft, listDrafts, listPresets, detectPauses, viewFrames, analyzeAudioBeats, detectSceneCuts, listCameraMoves, DRAFTS_DIR } from './core.js';

const US = 1e6;
const open = new Map();                       // name -> live CapCutDraft (unsaved edits)
const get = name => { if (!open.has(name)) open.set(name, new CapCutDraft(name)); return open.get(name); };
const ok = obj => ({ content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] });
const err = e => ({ content: [{ type: 'text', text: 'ERROR: ' + (e && e.message || e) }], isError: true });
const wrap = fn => async (a) => { try { return ok(await fn(a)); } catch (e) { return err(e); } };
const sec = v => v == null ? undefined : Math.round(v * US);

// media-placement option shape shared by add_video/image/audio
const placeOpts = {
  atSec: z.number().describe('start time on the timeline, seconds'),
  durSec: z.number().optional().describe('duration (default: full media length or 5s for images)'),
  srcStartSec: z.number().optional().describe('in-point inside the source file, seconds'),
  trackIndex: z.number().int().optional().describe('target track (index in the tracks list); a new track is made if omitted'),
  trackRenderIndex: z.number().int().optional().describe('layer order; higher = on top'),
  scale: z.number().optional(), posX: z.number().optional(), posY: z.number().optional(),
  rotation: z.number().optional(), opacity: z.number().optional(), volume: z.number().optional(), speed: z.number().optional(),
  blendMode: z.enum(['normal', 'screen', 'multiply', 'overlay', 'darken', 'lighten', 'add', 'hard_light', 'soft_light']).optional(),
};
const optsFrom = a => ({ atUs: sec(a.atSec), durUs: sec(a.durSec), srcStartUs: sec(a.srcStartSec),
  trackIndex: a.trackIndex, trackRenderIndex: a.trackRenderIndex, scale: a.scale, posX: a.posX, posY: a.posY,
  rotation: a.rotation, opacity: a.opacity, volume: a.volume, speed: a.speed, blendMode: a.blendMode });

const s = new McpServer({ name: 'capcut', version: '0.2.0' });

// ---- Project & Timeline ----
s.tool('capcut_list_drafts', `List CapCut drafts in ${DRAFTS_DIR} with duration and lock status.`, {}, wrap(async () => ({ draftsDir: DRAFTS_DIR, drafts: listDrafts() })));

s.tool('capcut_read_timeline', 'Read a draft: canvas, fps, tracks, every segment (id, media, times, layer, keyframes). Reads live unsaved session if open, otherwise disk.',
  { draft: z.string() }, wrap(async ({ draft }) => (open.has(draft) ? open.get(draft) : new CapCutDraft(draft)).timeline()));

s.tool('capcut_clone_draft', 'Copy a draft folder to a new name (valid scaffolding). empty:true clears all clips/tracks for a fresh build.',
  { base: z.string(), newName: z.string(), empty: z.boolean().optional() },
  wrap(async ({ base, newName, empty }) => cloneDraft(base, newName, { empty: !!empty })));

s.tool('capcut_set_canvas', 'Set canvas aspect ratio (9:16, 16:9, 1:1, 4:5, 3:4, 4:3), pixel dimensions, and fps.',
  { draft: z.string(), ratio: z.enum(['9:16', '16:9', '1:1', '4:5', '3:4', '4:3']).optional(),
    width: z.number().int().optional(), height: z.number().int().optional(), fps: z.number().optional() },
  wrap(async ({ draft, ratio, width, height, fps }) => get(draft).setCanvas({ ratio, width, height, fps })));

s.tool('capcut_list_presets', 'Search available CapCut slugs in enums.json (masks, transitions, scene_effects, image_intros, image_outros, text_intros, text_outros).',
  { category: z.string().optional().describe('e.g. masks, transitions, scene_effects, text_intros, image_intros'),
    search: z.string().optional().describe('keyword filter e.g. blur, chromatic, wide, type, slide, fade, filmstrip'),
    freeOnly: z.boolean().optional().describe('if true, excludes VIP/Pro-only presets') },
  wrap(async ({ category, search, freeOnly }) => listPresets({ category, search, freeOnly })));

// ---- Media & Procedural Shapes ----
s.tool('capcut_add_video', 'Add a video clip at a time on a track. Session edit; call capcut_save to persist.',
  { draft: z.string(), file: z.string(), ...placeOpts },
  wrap(async (a) => get(a.draft).addVideo(a.file, optsFrom(a))));

s.tool('capcut_add_image', 'Add an image at a time on a track.',
  { draft: z.string(), file: z.string(), ...placeOpts },
  wrap(async (a) => get(a.draft).addImage(a.file, optsFrom(a))));

s.tool('capcut_add_audio', 'Add an audio clip at a time on a track.',
  { draft: z.string(), file: z.string(), ...placeOpts },
  wrap(async (a) => get(a.draft).addAudio(a.file, optsFrom(a))));

s.tool('capcut_add_shape', 'Generate a crisp PNG shape/background/gradient/grid/shadow/letterbox/wave/curved_line into the draft and place it on the timeline.',
  { draft: z.string(),
    shape: z.enum(['solid', 'gradient', 'circle', 'rectangle', 'rounded_rect', 'grid', 'shadow', 'letterbox', 'wave', 'curved_line', 'line']),
    atSec: z.number(), durSec: z.number().optional(),
    width: z.number().int().optional(), height: z.number().int().optional(),
    color: z.string().optional().describe('hex e.g. #FFFFFF or #333333'),
    colorEnd: z.string().optional().describe('gradient end hex e.g. #0033AA'),
    gradientAngle: z.number().optional().describe('gradient angle in degrees (default 135)'),
    cornerRadius: z.number().optional().describe('rounded rectangle corner radius in px'),
    strokeColor: z.string().optional().describe('hex stroke/line color'),
    strokeWidth: z.number().optional().describe('stroke/line thickness in px'),
    points: z.array(z.array(z.number()).length(2)).optional().describe('control points [[x,y], ...] for curved_line/line (2=line, 3=quadratic, 4=cubic Bezier)'),
    gridSpacing: z.number().optional().describe('grid cell spacing in px'),
    barRatio: z.number().optional().describe('letterbox bar height ratio (default 0.12)'),
    fillAlpha: z.number().optional().describe('0..1 fill alpha'),
    trackIndex: z.number().int().optional(), trackRenderIndex: z.number().int().optional(),
    scale: z.number().optional(), posX: z.number().optional(), posY: z.number().optional(),
    rotation: z.number().optional(), opacity: z.number().optional() },
  wrap(async (a) => get(a.draft).addShape({ ...a, atUs: sec(a.atSec), durUs: sec(a.durSec) })));

// ---- Text & Rich Styling ----
s.tool('capcut_add_text', 'Add a text overlay with optional bold/italic/stroke/shadow/background/curve styling.',
  { draft: z.string(), text: z.string(), atSec: z.number(), durSec: z.number().optional(),
    fontSize: z.number().optional(), fontName: z.string().optional(), color: z.string().optional().describe('hex e.g. #ffffff'),
    bold: z.boolean().optional(), italic: z.boolean().optional(), underline: z.boolean().optional(),
    alignment: z.enum(['left', 'center', 'right']).optional(),
    borderWidth: z.number().optional(), borderColor: z.string().optional(),
    hasShadow: z.boolean().optional(), shadowColor: z.string().optional(), shadowDistance: z.number().optional(),
    letterSpacing: z.number().optional(), lineSpacing: z.number().optional(), shadowAlpha: z.number().optional(),
    bgColor: z.string().optional(), bgAlpha: z.number().optional(), bgRoundRadius: z.number().optional(),
    curve: z.number().optional().describe('curved text angle (-360..360, 0=off)'),
    posX: z.number().optional(), posY: z.number().optional(), opacity: z.number().optional(),
    trackIndex: z.number().int().optional(), trackRenderIndex: z.number().int().optional() },
  wrap(async (a) => get(a.draft).addText(a.text, { ...a, atUs: sec(a.atSec), durUs: sec(a.durSec) })));

s.tool('capcut_set_text_style', 'Update rich styling (text, font, size, color, bold, italic, stroke, shadow, bg box, curve, alignment, spacing) on an existing text segment.',
  { draft: z.string(), segmentId: z.string(), text: z.string().optional(),
    fontSize: z.number().optional(), fontName: z.string().optional(), color: z.string().optional(),
    bold: z.boolean().optional(), italic: z.boolean().optional(), underline: z.boolean().optional(),
    alignment: z.enum(['left', 'center', 'right']).optional(),
    letterSpacing: z.number().optional(), lineSpacing: z.number().optional(),
    borderWidth: z.number().optional(), borderColor: z.string().optional(),
    hasShadow: z.boolean().optional(), shadowColor: z.string().optional(), shadowDistance: z.number().optional(), shadowAlpha: z.number().optional(),
    bgColor: z.string().optional(), bgAlpha: z.number().optional(), bgRoundRadius: z.number().optional(),
    curve: z.number().optional().describe('curved text angle (-360..360, 0=off)'),
    alpha: z.number().optional(), opacity: z.number().optional() },
  wrap(async ({ draft, segmentId, ...opts }) => get(draft).setTextStyle(segmentId, opts)));

// ---- Tracks & Segment Ops ----
s.tool('capcut_add_track', 'Add a new track (video | audio | text | sticker | effect | filter).',
  { draft: z.string(), type: z.enum(['video', 'audio', 'text', 'sticker', 'effect', 'filter']).optional(), name: z.string().optional() },
  wrap(async ({ draft, type, name }) => ({ trackIndex: get(draft).addTrack(type || 'video', name) })));

s.tool('capcut_move_segment', 'Move a segment to a new start time and optionally another track.',
  { draft: z.string(), segmentId: z.string(), atSec: z.number(), trackIndex: z.number().int().optional() },
  wrap(async ({ draft, segmentId, atSec, trackIndex }) => get(draft).moveSegment(segmentId, sec(atSec), trackIndex)));

s.tool('capcut_trim_segment', 'Change a segment start / duration / source in-point (seconds).',
  { draft: z.string(), segmentId: z.string(), atSec: z.number().optional(), durSec: z.number().optional(), srcStartSec: z.number().optional() },
  wrap(async ({ draft, segmentId, atSec, durSec, srcStartSec }) => get(draft).trimSegment(segmentId, { atUs: sec(atSec), durUs: sec(durSec), srcStartUs: sec(srcStartSec) })));

s.tool('capcut_split_segment', 'Split a segment into two at a timeline time.',
  { draft: z.string(), segmentId: z.string(), atSec: z.number() },
  wrap(async ({ draft, segmentId, atSec }) => get(draft).splitSegment(segmentId, sec(atSec))));

s.tool('capcut_duplicate_segment', 'Duplicate a segment with its own independent material (great for creating shadow layers).',
  { draft: z.string(), segmentId: z.string(), atSec: z.number().optional(), newTrack: z.boolean().optional(),
    trackIndex: z.number().int().optional(), trackRenderIndex: z.number().int().optional() },
  wrap(async ({ draft, segmentId, atSec, newTrack, trackIndex, trackRenderIndex }) =>
    get(draft).duplicateSegment(segmentId, { atUs: sec(atSec), newTrack, trackIndex, trackRenderIndex })));

s.tool('capcut_freeze_frame', 'Extract a freeze frame from a video segment at atSec (default: end of clip) and place it for durSec (auto-ripples colliding clips if ripple:true).',
  { draft: z.string(), segmentId: z.string(), atSec: z.number().optional(), durSec: z.number().optional(), trackIndex: z.number().int().optional(), ripple: z.boolean().optional() },
  wrap(async ({ draft, segmentId, atSec, durSec, trackIndex, ripple }) => get(draft).freezeFrame(segmentId, { atSec, durSec, trackIndex, ripple })));

s.tool('capcut_delete_segment', 'Remove a segment.',
  { draft: z.string(), segmentId: z.string() }, wrap(async ({ draft, segmentId }) => get(draft).deleteSegment(segmentId)));

s.tool('capcut_set_props', 'Set static transform / opacity / volume / speed / visibility on a segment.',
  { draft: z.string(), segmentId: z.string(), scale: z.number().optional(), scaleX: z.number().optional(), scaleY: z.number().optional(),
    posX: z.number().optional(), posY: z.number().optional(), rotation: z.number().optional(), opacity: z.number().optional(),
    volume: z.number().optional(), speed: z.number().optional(), visible: z.boolean().optional(),
    blendMode: z.enum(['normal', 'screen', 'multiply', 'overlay', 'darken', 'lighten', 'add', 'hard_light', 'soft_light']).optional() },
  wrap(async (a) => get(a.draft).setProps(a.segmentId, a)));

// ---- Motion Graphics: Keyframes, Beat Sync, Enhance, Speed Curve, Masks, Chroma, Color, Effects, Animations, Compound ----
s.tool('capcut_apply_beat_hits', 'Apply beat-synced effects & motion (hard-shake, spin-blur, flash, glitch, zoom-punch) at an array of beat timestamps (seconds).',
  { draft: z.string(), beatsSec: z.array(z.number()).min(1),
    style: z.enum(['hard-shake', 'spin-blur', 'flash', 'glitch', 'zoom-punch']).optional(),
    durSec: z.number().optional(), intensity: z.number().optional(), segmentId: z.string().optional(), trackIndex: z.number().int().optional().describe('target video track index for zoom-punch/spin-blur when segmentId is omitted') },
  wrap(async ({ draft, ...opts }) => get(draft).applyBeatHits(opts)));

s.tool('capcut_enhance_clip', 'Sharpen (and optionally 4K Lanczos upscale) a video/image clip using ffmpeg for crisp high-quality edits.',
  { draft: z.string(), segmentId: z.string(), sharpen: z.number().optional(), upscale4k: z.boolean().optional() },
  wrap(async ({ draft, segmentId, sharpen, upscale4k }) => get(draft).enhanceClip(segmentId, { sharpen, upscale4k })));

s.tool('capcut_set_speed_curve', 'Apply a Twixtor-style speed ramp / velocity curve (fast-to-slow, slow-to-fast, fast-slow-fast, montage, or custom points [{x:0..1, y:speed}]).',
  { draft: z.string(), segmentId: z.string(),
    preset: z.enum(['fast-to-slow', 'slow-to-fast', 'fast-slow-fast', 'montage']).optional(),
    points: z.array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0.1).max(10) })).optional() },
  wrap(async ({ draft, segmentId, preset, points }) => get(draft).setSpeedCurve(segmentId, { preset, points })));

s.tool('capcut_add_keyframes', 'Add keyframes with easing curves (linear, ease-in, ease-out, ease-in-out, cubic-in, cubic-out, cubic-ease, quad-ease, smooth) to a segment. timeSec is relative to segment start.',
  { draft: z.string(), segmentId: z.string(),
    easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-in', 'cubic-out', 'cubic-ease', 'quad-ease', 'smooth']).optional(),
    keyframes: z.array(z.object({
      property: z.string().describe('position_x (or x), position_y (or y), scale (uniform_scale), scale_x, scale_y, rotation, alpha (opacity), saturation, contrast, brightness, volume'),
      timeSec: z.number().describe('seconds from segment start'),
      value: z.number(),
      easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out', 'cubic-in', 'cubic-out', 'cubic-ease', 'quad-ease', 'smooth']).optional(),
    })) },
  wrap(async ({ draft, segmentId, keyframes, easing }) => get(draft).addKeyframes(segmentId, keyframes, easing)));

s.tool('capcut_add_mask', 'Add a shape mask (split/linear, filmstrip/mirror, circle, rectangle, heart, stars) with feather, invert/reverse, and roundCorner.',
  { draft: z.string(), segmentId: z.string(), slug: z.string().describe('split, filmstrip, circle, rectangle, heart, stars (or aliases linear, mirror, star)'),
    centerX: z.number().optional().describe('-1..1'), centerY: z.number().optional().describe('-1..1'),
    size: z.number().optional().describe('fraction of canvas height e.g. 0.5'),
    rectWidth: z.number().optional().describe('rectangle width fraction 0..1'),
    rotation: z.number().optional().describe('degrees'),
    feather: z.number().optional().describe('0..100'),
    invert: z.boolean().optional().describe('reverse mask'),
    roundCorner: z.number().optional().describe('rectangle corner radius 0..100') },
  wrap(async ({ draft, segmentId, slug, ...opts }) => get(draft).addMask(segmentId, slug, opts)));

s.tool('capcut_remove_mask', 'Remove mask from a segment.',
  { draft: z.string(), segmentId: z.string() },
  wrap(async ({ draft, segmentId }) => get(draft).removeMask(segmentId)));

s.tool('capcut_set_chroma_key', 'Remove green screen / background color on a video segment via chroma key.',
  { draft: z.string(), segmentId: z.string(), color: z.string().optional().describe('hex color e.g. #00FF00'),
    intensity: z.number().optional().describe('0..1 (e.g. 0.75)'), shadow: z.number().optional().describe('0..1') },
  wrap(async ({ draft, segmentId, color, intensity, shadow }) => get(draft).setChromaKey(segmentId, { color, intensity, shadow })));

s.tool('capcut_remove_chroma_key', 'Remove chroma key from a segment.',
  { draft: z.string(), segmentId: z.string() },
  wrap(async ({ draft, segmentId }) => get(draft).removeChromaKey(segmentId)));

s.tool('capcut_set_matting', 'Enable or disable Smart Remove Background (AI portrait matting) on a video/image segment.',
  { draft: z.string(), segmentId: z.string(), enabled: z.boolean().optional() },
  wrap(async ({ draft, segmentId, enabled }) => get(draft).setMatting(segmentId, enabled !== false)));

s.tool('capcut_set_color_adjust', 'Adjust color/tone (brightness, contrast, saturation, exposure, white, shadows, black, clarity, temperature, sharpness) or turn a layer into a black shadowSilhouette.',
  { draft: z.string(), segmentId: z.string(),
    brightness: z.number().optional().describe('-1..1'), contrast: z.number().optional().describe('-1..1'),
    saturation: z.number().optional().describe('-1..1'), exposure: z.number().optional().describe('-1..1'),
    white: z.number().optional().describe('-1..1'), highlights: z.number().optional().describe('-1..1'), shadows: z.number().optional().describe('-1..1'),
    black: z.number().optional().describe('-1..1'), clarity: z.number().optional().describe('0..1'),
    temperature: z.number().optional().describe('-1..1'), sharpness: z.number().optional().describe('0..1'),
    shadowSilhouette: z.boolean().optional().describe('true = pull curves/brightness down to pure black silhouette for drop shadows') },
  wrap(async ({ draft, segmentId, ...opts }) => get(draft).setColorAdjust(segmentId, opts)));

s.tool('capcut_add_effect', 'Add a scene/character effect or filter (e.g. blur, chromatic, wide-angle) on an effect/filter track.',
  { draft: z.string(), slug: z.string().describe('effect slug from capcut_list_presets, e.g. blur, chromatic, wide-angle'),
    atSec: z.number(), durSec: z.number().optional(),
    value: z.number().optional().describe('master intensity 0..1'),
    params: z.array(z.number()).optional().describe('per-knob adjust_params values 0..1'),
    bindSegmentId: z.string().optional().describe('optional segmentId to target (otherwise global composite)'),
    resourceId: z.string().optional(), effectId: z.string().optional(),
    isFilter: z.boolean().optional(), trackIndex: z.number().int().optional() },
  wrap(async ({ draft, ...opts }) => get(draft).addEffect(opts)));

s.tool('capcut_add_animation', 'Add an intro (in), outro (out), or combo (group) animation to a video, image, or text segment (e.g. typewriter, fade-in, pop-up, slide-right).',
  { draft: z.string(), segmentId: z.string(), kind: z.enum(['in', 'out', 'combo']),
    slug: z.string().describe('animation slug from capcut_list_presets'),
    durSec: z.number().optional().describe('animation duration in seconds (default 0.5)'),
    resourceId: z.string().optional(), effectId: z.string().optional(), name: z.string().optional() },
  wrap(async ({ draft, segmentId, ...opts }) => get(draft).addAnimation(segmentId, opts)));

s.tool('capcut_add_transition', 'Add a transition (e.g. dissolve, rgb-glitch, vertical-blur-ii, pull-in) after a segment.',
  { draft: z.string(), segmentId: z.string(), slug: z.string().optional(), durSec: z.number().optional(), isOverlap: z.boolean().optional() },
  wrap(async ({ draft, segmentId, slug, durSec, isOverlap }) => get(draft).addTransition(segmentId, { slug, durSec, isOverlap })));

s.tool('capcut_set_bg_blur', 'Set background blur level (1..4) on a segment.',
  { draft: z.string(), segmentId: z.string(), level: z.number().int().min(1).max(4).optional() },
  wrap(async ({ draft, segmentId, level }) => get(draft).setBgBlur(segmentId, level)));

s.tool('capcut_set_bg_color', 'Set background fill color on a segment.',
  { draft: z.string(), segmentId: z.string(), color: z.string() },
  wrap(async ({ draft, segmentId, color }) => get(draft).setBgColor(segmentId, color)));

s.tool('capcut_create_compound_clip', 'Group 2+ segments into a single Compound Clip so you can animate, mask, or apply effects to all of them together.',
  { draft: z.string(), segmentIds: z.array(z.string()).min(2), name: z.string().optional(), trackIndex: z.number().int().optional() },
  wrap(async ({ draft, segmentIds, name, trackIndex }) => get(draft).createCompoundClip(segmentIds, { name, trackIndex })));


// ---- Subtitles, Bulk Restyle, Audio Fade & Auto-Ducking, Silence Removal, Camera Moves, Frame Inspection, Stickers & Crop ----
s.tool('capcut_add_subtitle', 'Import SRT/VTT subtitles (raw text or srtPath) with styling, keyword highlighting, and optional entrance animation.',
  {
    draft: z.string(),
    srt: z.string().optional().describe('raw SRT or WebVTT content'),
    srtPath: z.string().optional().describe('path to .srt or .vtt file'),
    trackIndex: z.number().int().optional(),
    trackRenderIndex: z.number().int().optional(),
    offsetSec: z.number().optional(),
    fontSize: z.number().optional(),
    color: z.string().optional(),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    fontName: z.string().optional(),
    bgColor: z.string().optional(),
    bgAlpha: z.number().optional(),
    bgRoundRadius: z.number().optional(),
    borderWidth: z.number().optional(),
    borderColor: z.string().optional(),
    hasShadow: z.boolean().optional(),
    shadowColor: z.string().optional(),
    posX: z.number().optional(),
    posY: z.number().optional(),
    alignment: z.enum(['left', 'center', 'right']).optional(),
    highlightWords: z.array(z.string()).optional().describe('words/phrases to highlight inside each caption'),
    highlightColor: z.string().optional().describe('hex color for highlighted words (default #FFD700)'),
    animation: z.string().optional().describe('text intro animation slug/name'),
  },
  wrap(async ({ draft, ...opts }) => get(draft).addSubtitle(opts)));

s.tool('capcut_restyle_captions', 'Restyle all text/caption segments on a track (or all text tracks) in one call, with optional dryRun preview.',
  {
    draft: z.string(),
    trackIndex: z.number().int().optional().describe('omit to restyle all text tracks'),
    fontSize: z.number().optional(),
    color: z.string().optional(),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    fontName: z.string().optional(),
    bgColor: z.string().optional(),
    bgAlpha: z.number().optional(),
    bgRoundRadius: z.number().optional(),
    borderWidth: z.number().optional(),
    borderColor: z.string().optional(),
    hasShadow: z.boolean().optional(),
    shadowColor: z.string().optional(),
    posX: z.number().optional(),
    posY: z.number().optional(),
    scale: z.number().optional(),
    opacity: z.number().optional(),
    alignment: z.enum(['left', 'center', 'right']).optional(),
    animation: z.string().optional(),
    animDurSec: z.number().optional(),
    dryRun: z.boolean().optional(),
  },
  wrap(async ({ draft, ...opts }) => get(draft).restyleCaptions(opts)));

s.tool('capcut_set_audio_fade', 'Set audio fade-in and fade-out durations (seconds) on an audio or video segment.',
  { draft: z.string(), segmentId: z.string(), fadeInSec: z.number().min(0).optional(), fadeOutSec: z.number().min(0).optional() },
  wrap(async ({ draft, segmentId, fadeInSec, fadeOutSec }) => get(draft).setAudioFade(segmentId, { fadeInSec, fadeOutSec })));

s.tool('capcut_add_background_music', 'Add background music across the full timeline (auto-looping, fades, and auto-ducking volume keyframes under speech).',
  {
    draft: z.string(),
    file: z.string().describe('path to music audio file'),
    volume: z.number().min(0).max(2).optional().describe('normal music volume in gaps (default 0.4)'),
    duckVolume: z.number().min(0).max(2).optional().describe('ducked music volume under speech (default 0.12)'),
    fadeInSec: z.number().min(0).optional(),
    fadeOutSec: z.number().min(0).optional(),
    loop: z.boolean().optional().describe('loop music if shorter than timeline (default true)'),
    speechTrackIndex: z.number().int().optional().describe('track index containing speech (default track 0)'),
    duckMarginSec: z.number().min(0).optional(),
    trackIndex: z.number().int().optional(),
  },
  wrap(async ({ draft, file, ...opts }) => get(draft).addBackgroundMusic(file, opts)));

s.tool('capcut_detect_pauses', 'Detect silent pauses in a video/audio file using ffmpeg silencedetect (preview before cutting).',
  {
    file: z.string(),
    noiseDb: z.number().optional().describe('silence threshold in dB (default -35)'),
    minSilenceSec: z.number().optional().describe('minimum pause duration in seconds (default 0.6)'),
  },
  wrap(async ({ file, noiseDb, minSilenceSec }) => detectPauses(file, { noiseDb, minSilenceSec })));

s.tool('capcut_add_video_without_pauses', 'Add a talking-head video with silent pauses automatically removed (jump cuts) and optional alternating punch-in zoom.',
  {
    draft: z.string(),
    file: z.string(),
    targetStartSec: z.number().optional(),
    noiseDb: z.number().optional(),
    minSilenceSec: z.number().optional(),
    padSec: z.number().optional().describe('breathing room around speech in seconds (default 0.08)'),
    punchInZoom: z.number().optional().describe('e.g. 1.12 to alternate punch-in zoom on every other jump cut'),
    punchInFocusX: z.number().optional(),
    punchInFocusY: z.number().optional(),
    trackIndex: z.number().int().optional(),
  },
  wrap(async ({ draft, file, ...opts }) => get(draft).addVideoWithoutPauses(file, opts)));

s.tool('capcut_view_frames', 'Extract still JPEG frames OR a timestamped 4x4 contact sheet grid (contactSheet:true) from a video window (startSec..endSec, fps up to 10) for precise visual cut/focus inspection.',
  {
    file: z.string(),
    timesSec: z.array(z.number()).optional(),
    everySec: z.number().optional(),
    startSec: z.number().optional().describe('start of inspection window in seconds'),
    endSec: z.number().optional().describe('end of inspection window in seconds'),
    fps: z.number().min(0.1).max(10).optional().describe('frames per second inside startSec..endSec (up to 10 fps for precision zoom)'),
    maxFrames: z.number().int().optional().describe('max frames (default 6, or up to 25 in contactSheet mode)'),
    width: z.number().int().optional(),
    contactSheet: z.boolean().optional().describe('if true, combines frames with printed timestamps into a single tiled JPEG grid'),
    cols: z.number().int().min(1).max(6).optional().describe('columns in contactSheet grid (default 4)'),
    outputDir: z.string().optional(),
  },
  wrap(async ({ file, ...opts }) => viewFrames(file, opts)));

s.tool('capcut_analyze_audio_beats', 'Analyze an audio/video file via FFmpeg RMS onset detection to return exact beat timestamps (beatsSec), major energy drops (dropsSec), estimated BPM, and per-second energy timeline.',
  {
    file: z.string().describe('path to .mp3/.wav/.mp4 audio or video file'),
    minGapSec: z.number().min(0.15).max(3).optional().describe('minimum gap between beats in seconds (default 0.35)'),
    sensitivity: z.number().min(1.05).max(3.0).optional().describe('peak threshold multiplier (default 1.35; higher = only stronger hits)'),
    maxSec: z.number().optional().describe('only analyze the first N seconds'),
    mode: z.enum(['bass', 'full']).optional().describe('bass (default, lowpass 180Hz for kick/808 drops) or full spectrum'),
  },
  wrap(async ({ file, ...opts }) => analyzeAudioBeats(file, opts)));

s.tool('capcut_detect_scene_cuts', 'Detect camera cut timestamps in a raw video via FFmpeg scene-change detection so cutter can split cleanly at real shot boundaries.',
  {
    file: z.string().describe('path to video file'),
    threshold: z.number().min(0.1).max(0.9).optional().describe('scene change sensitivity 0.1..0.9 (default 0.35)'),
    minGapSec: z.number().min(0.1).max(5).optional().describe('minimum seconds between detected cuts (default 0.5)'),
    maxSec: z.number().optional(),
  },
  wrap(async ({ file, ...opts }) => detectSceneCuts(file, opts)));

s.tool('capcut_mute_track', 'Mute or unmute all segments on a track (e.g. mute original Track 0 video audio for AMV/montage edits).',
  { draft: z.string(), trackIndex: z.number().int().optional().describe('default 0'), muted: z.boolean().optional().describe('default true') },
  wrap(async ({ draft, trackIndex, muted }) => get(draft).muteTrack(trackIndex ?? 0, muted !== false)));

s.tool('capcut_list_camera_moves', 'List all 65 procedural virtual camera move presets (zoom, drift, handheld, whip, impact, rotation).',
  { category: z.enum(['zoom', 'drift', 'handheld', 'whip', 'impact', 'rotation']).optional() },
  wrap(async ({ category }) => ({ count: listCameraMoves(category).length, moves: listCameraMoves(category) })));

s.tool('capcut_add_camera_move', 'Apply a virtual camera move preset over a time range on a clip, aimed at an optional focus point (focusX, focusY) without showing black edges.',
  {
    draft: z.string(),
    segmentId: z.string(),
    move: z.string().describe('camera move preset name (see capcut_list_camera_moves)'),
    startSec: z.number().optional(),
    endSec: z.number().optional(),
    intensity: z.number().optional().describe('0.1 to 3.0 (default 1.0)'),
    focusX: z.number().optional().describe('normalized focus X (-1 to 1, default 0)'),
    focusY: z.number().optional().describe('normalized focus Y (-1 to 1, default 0)'),
    replace: z.boolean().optional().describe('replace existing camera keyframes in this range'),
  },
  wrap(async ({ draft, segmentId, ...opts }) => get(draft).addCameraMove(segmentId, opts)));

s.tool('capcut_add_sticker', 'Add a CapCut sticker by resourceId/stickerId onto a sticker track.',
  {
    draft: z.string(),
    resourceId: z.string().optional(),
    stickerId: z.string().optional(),
    name: z.string().optional(),
    atSec: z.number(),
    durSec: z.number().optional(),
    trackIndex: z.number().int().optional(),
    trackRenderIndex: z.number().int().optional(),
    posX: z.number().optional(),
    posY: z.number().optional(),
    scale: z.number().optional(),
    rotation: z.number().optional(),
    opacity: z.number().optional(),
  },
  wrap(async ({ draft, atSec, durSec, ...opts }) => get(draft).addSticker({ ...opts, atUs: sec(atSec), durUs: sec(durSec) })));

s.tool('capcut_set_crop', 'Set 8-point normalized crop margins (0..0.95) or reset crop on a video/image segment.',
  {
    draft: z.string(),
    segmentId: z.string(),
    left: z.number().min(0).max(0.95).optional(),
    right: z.number().min(0).max(0.95).optional(),
    top: z.number().min(0).max(0.95).optional(),
    bottom: z.number().min(0).max(0.95).optional(),
    ratio: z.string().optional(),
    reset: z.boolean().optional(),
  },
  wrap(async ({ draft, segmentId, ...opts }) => get(draft).setCrop(segmentId, opts)));

s.tool('capcut_ripple_edit', 'Delete or trim a segment and automatically shift subsequent segments on the same track (or all tracks if rippleAll:true).',
  {
    draft: z.string(),
    segmentId: z.string(),
    action: z.enum(['delete', 'trim']),
    durSec: z.number().optional().describe('required when action is trim'),
    rippleAll: z.boolean().optional(),
  },
  wrap(async ({ draft, segmentId, action, durSec, rippleAll }) => get(draft).rippleEdit(segmentId, { action, durUs: sec(durSec), rippleAll })));

// ---- Escape Hatch, Validate, Save ----
s.tool('capcut_raw_patch', 'Advanced escape hatch: deep-merge a JSON patch into draft_content (undocumented ops). Use with care.',
  { draft: z.string(), patch: z.record(z.any()) }, wrap(async ({ draft, patch }) => get(draft).rawPatch(patch)));

s.tool('capcut_validate', 'Check the draft for overlaps, duplicate ids/render_index, missing media (reads live session if open, else disk).',
  { draft: z.string() }, wrap(async ({ draft }) => (open.has(draft) ? open.get(draft) : new CapCutDraft(draft)).validate()));

s.tool('capcut_save', 'Write session edits to disk (backs up .mcpbak, validates). Refuses if CapCut is open unless force:true.',
  { draft: z.string(), force: z.boolean().optional() },
  wrap(async ({ draft, force }) => { const r = get(draft).save({ force: !!force }); open.delete(draft); return r; }));

s.tool('capcut_discard', 'Drop unsaved session edits and reload the draft from disk.',
  { draft: z.string() }, wrap(async ({ draft }) => { open.delete(draft); return { discarded: draft }; }));

const transport = new StdioServerTransport();
await s.connect(transport);
process.stderr.write(`[capcut-mcp] ready. drafts: ${DRAFTS_DIR}\n`);
