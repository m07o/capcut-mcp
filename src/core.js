// capcut-core: read/edit CapCut desktop draft projects by cloning real templates
// out of a base draft (the only reliable way to produce valid CapCut JSON).
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { execSync, execFileSync, spawnSync } from 'child_process';
import { renderShapePng } from './shapes.js';
import { listCameraMoves, buildCameraMoveKeyframes } from './camera_moves.js';

// ---- where the drafts live (override with CAPCUT_DRAFTS_DIR) ----
const STD_WIN = path.join(os.homedir(), 'AppData/Local/CapCut/User Data/Projects/com.lveditor.draft');
const STD_MAC = path.join(os.homedir(), 'Movies/CapCut/User Data/Projects/com.lveditor.draft');
const CANDIDATES = [
  process.env.CAPCUT_DRAFTS_DIR,
  'D:/Capcut/CapCut Drafts',
  STD_WIN,
  STD_MAC,
].filter(Boolean);
export const DRAFTS_DIR =
  CANDIDATES.find(d => { try { return fs.statSync(d).isDirectory(); } catch { return false; } })
  || (process.platform === 'win32' ? STD_WIN : STD_MAC);
const TEMPLATE_DRAFT = process.env.CAPCUT_TEMPLATE_DRAFT || '0723';

const uid = () => crypto.randomUUID().toUpperCase();
const clone = o => JSON.parse(JSON.stringify(o));
const US = 1e6;

let _enumsCache = null;
function loadEnums() {
  if (_enumsCache) return _enumsCache;
  try {
    const raw = fs.readFileSync(new URL('./enums.json', import.meta.url), 'utf8');
    _enumsCache = JSON.parse(raw).capcut || {};
  } catch {
    _enumsCache = {};
  }
  return _enumsCache;
}

function findEnumItem(category, slug) {
  const enums = loadEnums();
  const list = enums[category];
  if (!Array.isArray(list)) return null;
  const q = String(slug).toLowerCase().trim();
  const qDash = q.replace(/_/g, '-');
  return (
    list.find(x => (x.slug || '').toLowerCase() === q || (x.slug || '').toLowerCase() === qDash) ||
    list.find(x => (x.name || x.title || '').toLowerCase() === q || (x.name || x.title || '').toLowerCase() === qDash) ||
    list.find(x => (x.member || '').toLowerCase() === q) ||
    null
  );
}

const MASK_ALIASES = {
  linear: 'split',
  mirror: 'filmstrip',
  star: 'stars',
  'film-strip': 'filmstrip',
};

const TEXT_ANIM_ALIASES = {
  'blur-text-in': 'blur',
  'zoom-in-text': 'zoom-in',
  'type-1': 'typewriter',
  'type-i': 'typewriter',
  'type-one': 'typewriter',
  'type-2': 'type-ii',
  'type-two': 'type-ii',
};

const KEYFRAME_PROP_ALIASES = {
  x: 'position_x',
  posx: 'position_x',
  y: 'position_y',
  posy: 'position_y',
  scale: 'uniform_scale',
  opacity: 'alpha',
  rot: 'rotation',
};

const KEYFRAME_PROPERTY_MAP = {
  position_x: 'KFTypePositionX',
  position_y: 'KFTypePositionY',
  rotation: 'KFTypeRotation',
  scale_x: 'KFTypeScaleX',
  scale_y: 'KFTypeScaleY',
  uniform_scale: 'UNIFORM_SCALE',
  alpha: 'KFTypeAlpha',
  saturation: 'KFTypeSaturation',
  contrast: 'KFTypeContrast',
  brightness: 'KFTypeBrightness',
  volume: 'KFTypeVolume',
};

const EASING_PROFILES = {
  'ease-in': { startRightXRatio: 0.42, endLeftXRatio: 0.0, rightYRatio: 0.0 },
  'cubic-in': { startRightXRatio: 0.42, endLeftXRatio: 0.0, rightYRatio: 0.0 },
  'ease-out': { startRightXRatio: 0.32, endLeftXRatio: -0.4, rightYRatio: 0.94 },
  'cubic-out': { startRightXRatio: 0.32, endLeftXRatio: -0.4, rightYRatio: 0.94 },
  'ease-in-out': { startRightXRatio: 0.42, endLeftXRatio: -0.42, rightYRatio: 0.0 },
  'cubic-ease': { startRightXRatio: 0.42, endLeftXRatio: -0.42, rightYRatio: 0.0 },
  'quad-ease': { startRightXRatio: 0.35, endLeftXRatio: -0.35, rightYRatio: 0.0 },
};

const FALLBACK_TRACKS = {
  video: { attribute: 0, flag: 0, id: '', is_default_name: true, name: '', segments: [], type: 'video' },
  audio: { attribute: 0, flag: 0, id: '', is_default_name: true, name: '', segments: [], type: 'audio' },
  text: { attribute: 0, flag: 0, id: '', is_default_name: true, name: '', segments: [], type: 'text' },
  sticker: { attribute: 0, flag: 0, id: '', is_default_name: true, name: '', segments: [], type: 'sticker' },
  effect: { attribute: 0, flag: 0, id: '', is_default_name: true, name: 'effect', segments: [], type: 'effect' },
  filter: { attribute: 0, flag: 0, id: '', is_default_name: true, name: 'filter', segments: [], type: 'filter' },
};

const FALLBACK_VIDEO_TEMPLATE = {
  seg: {
    cartoon: false,
    clip: { alpha: 1.0, flip: { horizontal: false, vertical: false }, rotation: 0.0, scale: { x: 1.0, y: 1.0 }, transform: { x: 0.0, y: 0.0 } },
    common_keyframes: [],
    enable_adjust: false,
    enable_color_curves: true,
    enable_color_wheels: true,
    enable_lut: false,
    extra_material_refs: [],
    group_id: '',
    id: '',
    is_tone_modify: false,
    keyframe_refs: [],
    material_id: '',
    render_index: 0,
    reverse: false,
    source_timerange: { duration: 5000000, start: 0 },
    speed: 1.0,
    target_timerange: { duration: 5000000, start: 0 },
    track_attribute: 0,
    track_render_index: 0,
    visible: true,
    volume: 1.0,
  },
  mat: {
    audio_fade: null,
    category_id: '',
    category_name: 'local',
    crop: { lower_left_x: 0, lower_left_y: 1, lower_right_x: 1, lower_right_y: 1, upper_left_x: 0, upper_left_y: 0, upper_right_x: 1, upper_right_y: 0 },
    duration: 5000000,
    height: 1080,
    id: '',
    local_material_id: '',
    material_name: '',
    matting: { flag: 0, has_use_quick_brush: false, has_use_quick_eraser: false, interactiveTime: [], path: '', strokes: [] },
    path: '',
    stable: { matrix_path: '', stable_level: 0 },
    type: 'video',
    width: 1920,
  },
  refs: [],
};

const FALLBACK_AUDIO_TEMPLATE = {
  seg: {
    clip: null,
    common_keyframes: [],
    extra_material_refs: [],
    group_id: '',
    id: '',
    keyframe_refs: [],
    material_id: '',
    render_index: 0,
    reverse: false,
    source_timerange: { duration: 5000000, start: 0 },
    speed: 1.0,
    target_timerange: { duration: 5000000, start: 0 },
    track_attribute: 0,
    track_render_index: 0,
    visible: true,
    volume: 1.0,
  },
  mat: {
    category_id: '',
    category_name: 'local',
    duration: 5000000,
    id: '',
    music_id: '',
    name: '',
    path: '',
    source_platform: 0,
    type: 'extract_music',
    wave_points: [],
  },
  refs: [],
};

const FALLBACK_TEXT_TEMPLATE = {
  seg: {
    caption_info: null,
    cartoon: false,
    clip: { alpha: 1.0, flip: { horizontal: false, vertical: false }, rotation: 0.0, scale: { x: 1.0, y: 1.0 }, transform: { x: 0.0, y: 0.0 } },
    common_keyframes: [],
    enable_adjust: false,
    enable_color_curves: true,
    enable_color_wheels: true,
    enable_lut: false,
    extra_material_refs: [],
    group_id: '',
    id: '',
    is_tone_modify: false,
    keyframe_refs: [],
    material_id: '',
    render_index: 14000,
    reverse: false,
    source_timerange: { duration: 3000000, start: 0 },
    speed: 1.0,
    target_timerange: { duration: 3000000, start: 0 },
    track_attribute: 0,
    track_render_index: 1,
    visible: true,
    volume: 1.0,
  },
  mat: {
    add_type: 0,
    alignment: 1,
    background_alpha: 1.0,
    background_color: '#00000000',
    background_height: 0.14,
    background_horizontal_offset: 0.0,
    background_round_radius: 0.0,
    background_style: 0,
    background_vertical_offset: 0.0,
    background_width: 0.14,
    bold_width: 0.0,
    border_alpha: 1.0,
    border_color: '#000000',
    border_width: 0.0,
    content: '{"styles":[{"fill":{"content":{"solid":{"color":[1.0,1.0,1.0]}}},"range":[0,4],"size":15}],"text":"Text"}',
    font_name: '',
    font_size: 15.0,
    has_shadow: false,
    id: '',
    italic_degree: 0,
    letter_spacing: 0.0,
    line_feed: 1,
    line_spacing: 0.02,
    shadow_alpha: 0.8,
    shadow_angle: -45.0,
    shadow_color: '#000000',
    shadow_distance: 8.0,
    shadow_smoothing: 1.0,
    text_alpha: 1.0,
    text_color: '#FFFFFF',
    text_curve: null,
    type: 'text',
    typesetting: 0,
    underline: false,
  },
  refs: [],
};

function probeDur(file) {
  try { return Math.round(parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' }).trim()) * US); }
  catch { return 5 * US; }
}
function probeWH(file) {
  try { const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', file], { encoding: 'utf8' }).trim().split('x').map(Number); return { w: w || 1920, h: h || 1080 }; }
  catch { return { w: 1920, h: 1080 }; }
}

function findMat(content, id) {
  for (const k of Object.keys(content.materials || {})) {
    if (Array.isArray(content.materials[k])) { const m = content.materials[k].find(x => x && x.id === id); if (m) return [k, m]; }
  }
  return [null, null];
}
function harvest(content) {
  const t = { tracks: {} };
  for (const track of content.tracks || []) {
    if (!t.tracks[track.type]) { const tk = clone(track); tk.segments = []; t.tracks[track.type] = tk; }
    for (const seg of (track.segments || [])) {
      const [, mat] = findMat(content, seg.material_id);
      const type = mat && mat.type ? mat.type : track.type;
      if (t[type]) continue;
      if (!mat) continue;
      const refs = (seg.extra_material_refs || []).map(id => { const [k, m] = findMat(content, id); return m ? { k, m: clone(m) } : null; }).filter(Boolean);
      t[type] = { seg: clone(seg), mat: clone(mat), refs };
    }
  }
  return t;
}

export function listDrafts() {
  let names = [];
  try { names = fs.readdirSync(DRAFTS_DIR).filter(n => { try { return fs.statSync(path.join(DRAFTS_DIR, n)).isDirectory() && fs.existsSync(path.join(DRAFTS_DIR, n, 'draft_content.json')); } catch { return false; } }); } catch {}
  return names.map(name => {
    const dir = path.join(DRAFTS_DIR, name);
    let dur = null;
    try { dur = JSON.parse(fs.readFileSync(path.join(dir, 'draft_content.json'), 'utf8')).duration / US; } catch {}
    return { name, locked: fs.existsSync(path.join(dir, '.locked')), durationSec: dur };
  });
}

export function listPresets({ category, search, freeOnly = false } = {}) {
  const enums = loadEnums();
  const categories = category ? [category] : Object.keys(enums);
  const q = search ? String(search).toLowerCase().trim() : '';
  const results = {};
  for (const cat of categories) {
    const arr = enums[cat];
    if (!Array.isArray(arr)) continue;
    const filtered = arr
      .filter(item => {
        if (freeOnly && item.is_vip) return false;
        if (!q) return true;
        const hay = `${item.slug || ''} ${item.name || ''} ${item.title || ''} ${item.member || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 50)
      .map(item => ({
        slug: item.slug,
        name: item.name || item.title || item.member,
        effectId: item.effect_id,
        resourceId: item.resource_id,
        isVip: !!item.is_vip,
      }));
    if (filtered.length > 0) results[cat] = filtered;
  }
  return { categories: Object.keys(enums), matches: results };
}

function capcutRunning() {
  if (process.platform !== 'win32') return false;
  try { return /CapCut\.exe/i.test(execSync('tasklist /FI "IMAGENAME eq CapCut.exe" /NH', { encoding: 'utf8' })); }
  catch { return false; }
}

export class CapCutDraft {
  constructor(name) {
    this.name = name;
    this.dir = path.join(DRAFTS_DIR, name);
    if (!fs.existsSync(path.join(this.dir, 'draft_content.json'))) throw new Error(`draft not found: ${name} (in ${DRAFTS_DIR})`);
    this.content = JSON.parse(fs.readFileSync(path.join(this.dir, 'draft_content.json'), 'utf8'));
    this.metaPath = path.join(this.dir, 'draft_meta_info.json');
    this.meta = fs.existsSync(this.metaPath) ? JSON.parse(fs.readFileSync(this.metaPath, 'utf8')) : null;
    this._tpl = null;
  }
  templates() {
    if (this._tpl) return this._tpl;
    let t = harvest(this.content);
    if (!t.video || !t.text || !t.audio) {
      try { const base = JSON.parse(fs.readFileSync(path.join(DRAFTS_DIR, TEMPLATE_DRAFT, 'draft_content.json'), 'utf8')); const bt = harvest(base);
        for (const k of ['video', 'audio', 'text', 'image']) if (!t[k] && bt[k]) t[k] = bt[k];
        for (const k of Object.keys(bt.tracks)) if (!t.tracks[k]) t.tracks[k] = bt.tracks[k];
      } catch {}
    }
    if (!t.video) t.video = clone(FALLBACK_VIDEO_TEMPLATE);
    if (!t.audio) t.audio = clone(FALLBACK_AUDIO_TEMPLATE);
    if (!t.text) t.text = clone(FALLBACK_TEXT_TEMPLATE);
    for (const k of Object.keys(FALLBACK_TRACKS)) if (!t.tracks[k]) t.tracks[k] = clone(FALLBACK_TRACKS[k]);
    this._tpl = t; return t;
  }
  _mats(key) { this.content.materials = this.content.materials || {}; this.content.materials[key] = this.content.materials[key] || []; return this.content.materials[key]; }
  _nextRender() { let m = -1; for (const tr of this.content.tracks) for (const s of (tr.segments || [])) if ((s.render_index || 0) > m) m = s.render_index; return m + 1; }

  setCanvas({ width, height, ratio, fps } = {}) {
    const RATIOS = {
      '9:16': [1080, 1920],
      '16:9': [1920, 1080],
      '1:1': [1080, 1080],
      '4:5': [1080, 1350],
      '3:4': [1080, 1440],
      '4:3': [1440, 1080],
    };
    this.content.canvas_config = this.content.canvas_config || { width: 1920, height: 1080, ratio: '16:9' };
    if (ratio && RATIOS[ratio]) {
      const [rw, rh] = RATIOS[ratio];
      this.content.canvas_config.width = width || rw;
      this.content.canvas_config.height = height || rh;
      this.content.canvas_config.ratio = ratio;
    } else {
      if (width) this.content.canvas_config.width = width;
      if (height) this.content.canvas_config.height = height;
      if (ratio) this.content.canvas_config.ratio = ratio;
    }
    if (fps) this.content.fps = fps;
    return { canvas: this.content.canvas_config, fps: this.content.fps };
  }

  timeline() {
    const c = this.content;
    return {
      name: this.name, durationSec: +(c.duration / US).toFixed(3), fps: c.fps,
      canvas: c.canvas_config && { w: c.canvas_config.width, h: c.canvas_config.height, ratio: c.canvas_config.ratio },
      locked: fs.existsSync(path.join(this.dir, '.locked')), capcutRunning: capcutRunning(),
      tracks: (c.tracks || []).map((tr, ti) => ({
        index: ti, type: tr.type, name: tr.name, segments: (tr.segments || []).map(s => {
          const [, m] = findMat(c, s.material_id);
          return {
            id: s.id, material: m ? (m.material_name || m.name || (m.path || '').split(/[\\/]/).pop() || m.type) : null,
            atSec: +(s.target_timerange.start / US).toFixed(3), durSec: +(s.target_timerange.duration / US).toFixed(3),
            srcStartSec: +((s.source_timerange?.start || 0) / US).toFixed(3), renderIndex: s.render_index, trackRenderIndex: s.track_render_index,
            keyframes: (s.common_keyframes || []).map(k => ({ property: k.property_type, count: (k.keyframe_list || []).length })),
          };
        }),
      })),
    };
  }

  addTrack(type = 'video', name) {
    const tpl = this.templates().tracks[type] || FALLBACK_TRACKS[type] || this.templates().tracks.video;
    if (!tpl) throw new Error(`no track template for type ${type}`);
    const tk = clone(tpl); tk.id = uid(); tk.segments = []; tk.name = name || `${type} track`; tk.is_default_name = false; tk.type = type;
    this.content.tracks.push(tk);
    return this.content.tracks.length - 1;
  }
  _resolveTrack(opts, type) {
    if (opts.trackIndex != null) { const tr = this.content.tracks[opts.trackIndex]; if (!tr) throw new Error(`no track at index ${opts.trackIndex}`); return tr; }
    if (opts.trackId) { const tr = this.content.tracks.find(t => t.id === opts.trackId); if (!tr) throw new Error(`no track ${opts.trackId}`); return tr; }
    let tr = this.content.tracks.find(t => t.type === type); if (tr) return tr;
    return this.content.tracks[this.addTrack(type)];
  }

  _addMedia(kind, file, opts) {
    if (!fs.existsSync(file)) throw new Error(`file not found: ${file}`);
    const type = kind === 'audio' ? 'audio' : (kind === 'image' ? 'photo' : 'video');
    const tplType = kind === 'image' ? (this.templates().image ? 'image' : 'video') : kind;
    const tpl = this.templates()[tplType] || this.templates().video;
    if (!tpl) throw new Error(`no ${kind} template available`);
    const dur = opts.durUs != null ? opts.durUs : (kind === 'image' ? 5 * US : probeDur(file));
    const mat = clone(tpl.mat); mat.id = uid(); mat.path = file.replace(/\\/g, '/'); mat.material_name = path.basename(file); mat.type = type;
    if (kind !== 'audio') { const { w, h } = probeWH(file); mat.width = w; mat.height = h; }
    mat.duration = kind === 'audio' ? probeDur(file) : (kind === 'image' ? 10800000000 : (mat.duration || probeDur(file)));
    ['local_material_id', 'origin_material_id', 'local_id', 'request_id', 'aigc_history_id', 'aigc_item_id'].forEach(k => { if (k in mat) mat[k] = ''; });
    const matKey = kind === 'audio' ? 'audios' : 'videos';
    this._mats(matKey).push(mat);
    const refs = tpl.refs.map(({ k, m }) => { const c = clone(m); c.id = uid(); this._mats(k).push(c); return c.id; });
    const seg = clone(tpl.seg); seg.id = uid(); seg.material_id = mat.id; seg.extra_material_refs = refs;
    const at = opts.atUs || 0;
    seg.target_timerange = { start: at, duration: dur };
    seg.source_timerange = { start: opts.srcStartUs || 0, duration: dur };
    this._applyProps(seg, opts);
    seg.render_index = this._nextRender();
    const track = this._resolveTrack(opts, kind === 'audio' ? 'audio' : 'video');
    seg.track_render_index = opts.trackRenderIndex != null ? opts.trackRenderIndex : (this.content.tracks.indexOf(track));
    track.segments.push(seg);
    this.content.duration = Math.max(this.content.duration || 0, at + dur);
    return { segmentId: seg.id, materialId: mat.id, endUs: at + dur };
  }
  addVideo(file, opts = {}) { return this._addMedia('video', file, opts); }
  addImage(file, opts = {}) { return this._addMedia('image', file, opts); }
  addAudio(file, opts = {}) { return this._addMedia('audio', file, opts); }

  addShape(opts = {}) {
    const canvasW = this.content.canvas_config?.width || 1080;
    const canvasH = this.content.canvas_config?.height || 1920;
    const shape = opts.shape || 'rectangle';
    const isFullBg = shape === 'solid' || shape === 'gradient' || shape === 'background' || shape === 'grid' || shape === 'letterbox';
    const w = opts.width || (isFullBg ? canvasW : 600);
    const h = opts.height || (isFullBg ? canvasH : 600);
    const fileName = `${shape}_${uid().slice(0, 8)}.png`;
    const outPath = path.join(this.dir, 'assets', 'shapes', fileName);
    renderShapePng(outPath, {
      shape,
      width: w,
      height: h,
      color: opts.color,
      colorEnd: opts.colorEnd,
      gradientAngle: opts.gradientAngle,
      cornerRadius: opts.cornerRadius,
      strokeColor: opts.strokeColor,
      strokeWidth: opts.strokeWidth ?? opts.weight,
      points: opts.points,
      gridSpacing: opts.gridSpacing,
      barRatio: opts.barRatio,
      alpha: opts.fillAlpha,
    });
    const res = this._addMedia('image', outPath, {
      atUs: opts.atUs || 0,
      durUs: opts.durUs || 5 * US,
      trackIndex: opts.trackIndex,
      trackRenderIndex: opts.trackRenderIndex,
      scale: opts.scale,
      posX: opts.posX,
      posY: opts.posY,
      rotation: opts.rotation,
      opacity: opts.opacity,
    });
    return { ...res, file: outPath, shape, width: w, height: h };
  }

  addText(text, opts = {}) {
    const tpl = this.templates().text;
    if (!tpl) throw new Error('no text template found.');
    const mat = clone(tpl.mat); mat.id = uid();
    const textColor = opts.color || '#ffffff';
    const fontSize = opts.fontSize || 15;
    try {
      const content = JSON.parse(mat.content);
      content.text = text;
      if (content.styles && content.styles[0]) {
        content.styles[0].range = [0, text.length];
        content.styles[0].fill = { content: { solid: { color: hexToRgb(textColor) } } };
        content.styles[0].size = fontSize;
        if (opts.bold != null) content.styles[0].bold = !!opts.bold;
        if (opts.italic != null) content.styles[0].italic = !!opts.italic;
        if (opts.underline != null) content.styles[0].underline = !!opts.underline;
        if (opts.fontName) content.styles[0].font = { ...(content.styles[0].font || {}), name: opts.fontName };
      }
      mat.content = JSON.stringify(content);
    } catch {
      mat.content = JSON.stringify({
        text,
        styles: [{
          range: [0, text.length],
          size: fontSize,
          bold: !!opts.bold,
          italic: !!opts.italic,
          underline: !!opts.underline,
          fill: { content: { solid: { color: hexToRgb(textColor) } } },
        }],
      });
    }
    this._applyTextMatProps(mat, opts);
    this._mats('texts').push(mat);
    const refs = tpl.refs.map(({ k, m }) => { const c = clone(m); c.id = uid(); this._mats(k).push(c); return c.id; });
    const seg = clone(tpl.seg); seg.id = uid(); seg.material_id = mat.id; seg.extra_material_refs = refs;
    const at = opts.atUs || 0, dur = opts.durUs || 3 * US;
    seg.target_timerange = { start: at, duration: dur };
    seg.source_timerange = { start: 0, duration: dur };
    this._applyProps(seg, opts);
    seg.render_index = this._nextRender();
    const track = this._resolveTrack(opts, 'text');
    seg.track_render_index = opts.trackRenderIndex != null ? opts.trackRenderIndex : this.content.tracks.indexOf(track);
    track.segments.push(seg);
    this.content.duration = Math.max(this.content.duration || 0, at + dur);
    return { segmentId: seg.id, materialId: mat.id, endUs: at + dur };
  }

  _applyTextMatProps(mat, opts) {
    if (opts.fontSize != null) mat.font_size = opts.fontSize;
    if (opts.color != null) mat.text_color = opts.color;
    if (opts.fontName != null) mat.font_name = opts.fontName;
    if (opts.alpha != null) mat.text_alpha = opts.alpha;
    if (opts.bold != null) mat.bold_width = opts.bold ? 0.008 : 0.0;
    if (opts.italic != null) mat.italic_degree = opts.italic ? 10 : 0;
    if (opts.underline != null) mat.underline = !!opts.underline;
    if (opts.alignment != null) {
      const map = { left: 0, center: 1, centre: 1, right: 2 };
      mat.alignment = typeof opts.alignment === 'string' ? (map[opts.alignment.toLowerCase()] ?? 1) : opts.alignment;
      mat.text_alignment = mat.alignment;
    }
    if (opts.letterSpacing != null) mat.letter_spacing = opts.letterSpacing;
    if (opts.lineSpacing != null) mat.line_spacing = opts.lineSpacing;
    if (opts.borderWidth != null || opts.borderColor != null) {
      mat.has_border = true;
      if (opts.borderWidth != null) mat.border_width = opts.borderWidth;
      if (opts.borderColor != null) mat.border_color = opts.borderColor;
    }
    if (opts.hasShadow != null) {
      mat.has_shadow = !!opts.hasShadow;
      if (opts.shadowColor != null) mat.shadow_color = opts.shadowColor;
      if (opts.shadowDistance != null) mat.shadow_distance = opts.shadowDistance;
      if (opts.shadowAlpha != null) mat.shadow_alpha = opts.shadowAlpha;
    }
    if (opts.bgColor != null || opts.bgRoundRadius != null || opts.bgAlpha != null) {
      mat.has_text_shadow_config = true;
      mat.background_style = opts.bgStyle ?? 1;
      if (opts.bgColor != null) mat.background_color = opts.bgColor;
      if (opts.bgAlpha != null) mat.background_alpha = opts.bgAlpha;
      if (opts.bgRoundRadius != null) mat.background_round_radius = opts.bgRoundRadius;
    }
    if (opts.curve != null) {
      mat.text_curve = opts.curve === 0 ? null : { angle: opts.curve, enable: true };
    }
  }

  setTextStyle(segmentId, opts = {}) {
    const { s } = this._find(segmentId);
    const [k, mat] = findMat(this.content, s.material_id);
    if (k !== 'texts' || !mat) throw new Error(`segment ${segmentId} is not a text segment`);
    this._applyTextMatProps(mat, opts);
    try {
      const content = JSON.parse(mat.content);
      if (opts.text != null) content.text = opts.text;
      const len = (content.text || '').length;
      if (Array.isArray(content.styles)) {
        for (const st of content.styles) {
          if (opts.text != null) st.range = [0, len];
          if (opts.fontSize != null) st.size = opts.fontSize;
          if (opts.color != null) st.fill = { content: { solid: { color: hexToRgb(opts.color) } } };
          if (opts.bold != null) st.bold = !!opts.bold;
          if (opts.italic != null) st.italic = !!opts.italic;
          if (opts.underline != null) st.underline = !!opts.underline;
          if (opts.fontName) st.font = { ...(st.font || {}), name: opts.fontName };
        }
      }
      mat.content = JSON.stringify(content);
    } catch {}
    if (opts.opacity != null) this._applyProps(s, { opacity: opts.opacity });
    return { segmentId, materialId: mat.id, updated: Object.keys(opts) };
  }

  _find(segId) { for (const tr of this.content.tracks) { const s = (tr.segments || []).find(x => x.id === segId); if (s) return { tr, s }; } throw new Error(`segment not found: ${segId}`); }
  moveSegment(segId, atUs, newTrackIndex) {
    const { tr, s } = this._find(segId); const dur = s.target_timerange.duration;
    s.target_timerange.start = atUs;
    if (newTrackIndex != null && this.content.tracks[newTrackIndex]) { tr.segments = tr.segments.filter(x => x.id !== segId); this.content.tracks[newTrackIndex].segments.push(s); }
    this._recalcDuration(); return { segmentId: segId, atSec: atUs / US, durSec: dur / US };
  }
  trimSegment(segId, { atUs, durUs, srcStartUs } = {}) {
    const { s } = this._find(segId);
    if (atUs != null) s.target_timerange.start = atUs;
    if (durUs != null) { s.target_timerange.duration = durUs; s.source_timerange.duration = durUs; }
    if (srcStartUs != null) s.source_timerange.start = srcStartUs;
    this._recalcDuration(); return { segmentId: segId };
  }
  splitSegment(segId, atUs) {
    const { tr, s } = this._find(segId);
    const t0 = s.target_timerange.start, d = s.target_timerange.duration;
    if (atUs <= t0 || atUs >= t0 + d) throw new Error('split point must be inside the segment');
    const left = atUs - t0;
    const right = clone(s); right.id = uid();
    right.extra_material_refs = (s.extra_material_refs || []).map(id => { const [k, m] = findMat(this.content, id); if (!m) return id; const c = clone(m); c.id = uid(); this._mats(k).push(c); return c.id; });
    s.target_timerange.duration = left; s.source_timerange.duration = left;
    right.target_timerange = { start: atUs, duration: d - left };
    right.source_timerange = { start: (s.source_timerange.start || 0) + left, duration: d - left };
    right.render_index = this._nextRender();
    tr.segments.push(right);
    return { left: segId, right: right.id };
  }
  duplicateSegment(segId, { atUs, newTrack = true, trackIndex, trackRenderIndex } = {}) {
    const { tr, s } = this._find(segId);
    const copy = clone(s);
    copy.id = uid();
    const [matKey, mat] = findMat(this.content, s.material_id);
    if (matKey && mat) {
      const mCopy = clone(mat); mCopy.id = uid();
      this._mats(matKey).push(mCopy);
      copy.material_id = mCopy.id;
    }
    copy.extra_material_refs = (s.extra_material_refs || []).map(id => {
      const [k, m] = findMat(this.content, id);
      if (!m) return id;
      const c = clone(m); c.id = uid(); this._mats(k).push(c); return c.id;
    });
    if (atUs != null) copy.target_timerange.start = atUs;
    copy.render_index = this._nextRender();
    let targetTrack = tr;
    if (trackIndex != null && this.content.tracks[trackIndex]) {
      targetTrack = this.content.tracks[trackIndex];
    } else if (newTrack) {
      const ti = this.addTrack(tr.type || 'video', `${tr.name || tr.type} copy`);
      targetTrack = this.content.tracks[ti];
    }
    copy.track_render_index = trackRenderIndex != null ? trackRenderIndex : this.content.tracks.indexOf(targetTrack);
    targetTrack.segments.push(copy);
    this._recalcDuration();
    return { segmentId: copy.id, materialId: copy.material_id, trackIndex: this.content.tracks.indexOf(targetTrack) };
  }

  _ensureUniqueMaterial(seg) {
    let refCount = 0;
    for (const tr of this.content.tracks) {
      for (const x of (tr.segments || [])) {
        if (x.material_id === seg.material_id) refCount++;
      }
    }
    if (refCount > 1) {
      const [k, mat] = findMat(this.content, seg.material_id);
      if (k && mat) {
        const copy = clone(mat);
        copy.id = uid();
        this._mats(k).push(copy);
        seg.material_id = copy.id;
        return [k, copy];
      }
    }
    return findMat(this.content, seg.material_id);
  }

  freezeFrame(segmentId, { atSec, durSec = 2, trackIndex, ripple = true } = {}) {
    const { tr, s } = this._find(segmentId);
    const [, mat] = findMat(this.content, s.material_id);
    if (!mat || !mat.path || !fs.existsSync(mat.path)) throw new Error('Source media file not found for freezeFrame');
    const segStart = s.target_timerange.start;
    const segDur = s.target_timerange.duration;
    const targetUs = atSec != null ? Math.round(atSec * US) : (segStart + segDur);
    const freezeDurUs = Math.round(durSec * US);
    const offsetInSeg = Math.max(0, Math.min(segDur - 50000, targetUs - segStart));
    const srcSec = ((s.source_timerange?.start || 0) + offsetInSeg * (s.speed || 1)) / US;

    const outDir = path.join(this.dir, 'assets', 'freeze');
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, `freeze_${uid().slice(0, 8)}.png`);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', srcSec.toFixed(3), '-i', mat.path, '-frames:v', '1', '-q:v', '2', outPath]);
    let ti = trackIndex != null ? trackIndex : this.content.tracks.indexOf(tr);
    const targetTrack = this.content.tracks[ti];
    const hasCollision = targetTrack && (targetTrack.segments || []).some(
      x => x.target_timerange.start < targetUs + freezeDurUs && (x.target_timerange.start + x.target_timerange.duration) > targetUs
    );
    if (hasCollision) {
      if (ripple) {
        if (targetUs > segStart + 1000 && targetUs < segStart + segDur - 1000 && this.content.tracks.indexOf(tr) === ti) {
          this.splitSegment(segmentId, targetUs);
        }
        for (const x of (targetTrack.segments || [])) {
          if (x.target_timerange.start >= targetUs - 1000) x.target_timerange.start += freezeDurUs;
        }
      } else {
        ti = this.addTrack('video', 'freeze-overlay');
      }
    }
    return this.addImage(outPath, {
      atUs: targetUs,
      durUs: freezeDurUs,
      trackIndex: ti,
      scale: s.clip?.scale?.x,
      posX: s.clip?.transform?.x,
      posY: s.clip?.transform?.y,
      rotation: s.clip?.rotation,
      opacity: s.clip?.alpha,
    });
  }

  deleteSegment(segId) { const { tr } = this._find(segId); tr.segments = tr.segments.filter(x => x.id !== segId); this._recalcDuration(); return { deleted: segId }; }
  setProps(segId, props = {}) { const { s } = this._find(segId); this._applyProps(s, props); return { segmentId: segId, applied: Object.keys(props) }; }
  _applyProps(seg, p) {
    seg.clip = seg.clip || { alpha: 1, flip: { horizontal: false, vertical: false }, rotation: 0, scale: { x: 1, y: 1 }, transform: { x: 0, y: 0 } };
    if (p.scale != null) { seg.clip.scale = { x: p.scale, y: p.scale }; }
    if (p.scaleX != null) seg.clip.scale.x = p.scaleX;
    if (p.scaleY != null) seg.clip.scale.y = p.scaleY;
    if (p.posX != null) seg.clip.transform.x = p.posX;
    if (p.posY != null) seg.clip.transform.y = p.posY;
    if (p.rotation != null) seg.clip.rotation = p.rotation;
    if (p.opacity != null) seg.clip.alpha = p.opacity;
    if (p.volume != null) seg.volume = p.volume;
    if (p.visible != null) seg.visible = p.visible;
    if (p.speed != null) { seg.speed = p.speed; const spId = (seg.extra_material_refs || []).find(id => findMat(this.content, id)[0] === 'speeds'); if (spId) { const [, sp] = findMat(this.content, spId); if (sp) sp.speed = p.speed; } }
    if (p.blendMode != null) {
      const bm = String(p.blendMode).toLowerCase();
      seg.clip.blend = bm;
      seg.mix_mode = bm;
    }
  }

  applyBeatHits({ beatsSec = [], style = 'hard-shake', durSec = 0.3, intensity = 0.6, segmentId, trackIndex } = {}) {
    if (!Array.isArray(beatsSec) || beatsSec.length === 0) throw new Error('beatsSec array is required');
    const added = [];
    const shakeTrack = style === 'zoom-punch' ? null : this.addTrack('effect', 'beat-shake');
    const blurTrack = (style === 'hard-shake' || style === 'spin-blur') ? this.addTrack('effect', 'beat-blur') : null;
    for (const t of beatsSec) {
      if (style === 'hard-shake' || style === 'spin-blur') {
        added.push(this.addEffect({ slug: 'camera-shake', atSec: Math.max(0, t - durSec * 0.25), durSec, value: intensity, bindSegmentId: segmentId, trackIndex: shakeTrack }));
        added.push(this.addEffect({ slug: 'blur', atSec: Math.max(0, t - durSec * 0.25), durSec: durSec * 0.8, value: intensity * 0.8, bindSegmentId: segmentId, trackIndex: blurTrack }));
      } else if (style === 'flash') {
        added.push(this.addEffect({ slug: 'white-flash', atSec: t, durSec: Math.min(0.25, durSec), value: intensity, bindSegmentId: segmentId, trackIndex: shakeTrack }));
      } else if (style === 'glitch') {
        added.push(this.addEffect({ slug: 'glitch', atSec: t, durSec, value: intensity, bindSegmentId: segmentId, trackIndex: shakeTrack }));
      }
      if (style === 'zoom-punch' || style === 'spin-blur') {
        let targetSeg = null;
        if (segmentId) {
          targetSeg = this._find(segmentId).s;
        } else {
          const tUs = Math.round(t * US);
          let vTrack = trackIndex != null ? this.content.tracks[trackIndex] : null;
          if (!vTrack) {
            vTrack = this.content.tracks.find(tr => tr.type === 'video' && (tr.segments || []).some(seg => {
              const [, m] = findMat(this.content, seg.material_id);
              return m && m.type === 'video' && !(m.path || '').includes('/assets/shapes/');
            })) || this.content.tracks.find(tr => tr.type === 'video' && (tr.segments || []).length > 0);
          }
          if (vTrack) {
            targetSeg = vTrack.segments.find(seg => seg.target_timerange.start <= tUs && (seg.target_timerange.start + seg.target_timerange.duration) > tUs);
          }
        }
        if (targetSeg) {
          const sid = targetSeg.id;
          const rel = Math.max(0, t - targetSeg.target_timerange.start / US);
          const endRel = Math.min(targetSeg.target_timerange.duration / US, rel + durSec);
          if (style === 'zoom-punch') {
            const baseScale = targetSeg.clip?.scale?.x || 1;
            const punch = +(baseScale * (1 + 0.25 * Math.max(0.2, intensity))).toFixed(4);
            const hasSplitScale = (targetSeg.common_keyframes || []).some(l => l.property_type === 'KFTypeScaleX' || l.property_type === 'KFTypeScaleY');
            if (hasSplitScale) {
              this.addKeyframes(sid, [
                { property: 'scale_x', timeSec: rel, value: punch },
                { property: 'scale_y', timeSec: rel, value: punch },
                { property: 'scale_x', timeSec: endRel, value: +baseScale.toFixed(4), easing: 'cubic-out' },
                { property: 'scale_y', timeSec: endRel, value: +baseScale.toFixed(4), easing: 'cubic-out' },
              ]);
            } else {
              this.addKeyframes(sid, [
                { property: 'scale', timeSec: rel, value: punch },
                { property: 'scale', timeSec: endRel, value: +baseScale.toFixed(4), easing: 'cubic-out' },
              ]);
            }
            added.push({ segmentId: sid, type: 'zoom-punch', atSec: t });
          } else if (style === 'spin-blur') {
            this.addKeyframes(sid, [
              { property: 'rotation', timeSec: rel, value: 0 },
              { property: 'rotation', timeSec: endRel, value: 360, easing: 'cubic-out' },
            ]);
            added.push({ segmentId: sid, type: 'spin-blur', atSec: t });
          }
        }
      }
    }
    return { beatsCount: beatsSec.length, style, effectsAdded: added.length };
  }

  enhanceClip(segmentId, { sharpen = 1.0, upscale4k = false } = {}) {
    const { s } = this._find(segmentId);
    const [, mat] = this._ensureUniqueMaterial(s);
    if (!mat || !mat.path || !fs.existsSync(mat.path)) throw new Error('Source media file not found for enhanceClip');
    const outDir = path.join(this.dir, 'assets', 'enhanced');
    fs.mkdirSync(outDir, { recursive: true });
    const ext = path.extname(mat.path) || '.mp4';
    const outPath = path.join(outDir, `enh_${uid().slice(0, 8)}${ext}`);
    const vf = [];
    if (upscale4k) vf.push('scale=2160:-2:flags=lanczos');
    if (sharpen > 0) {
      const amt = Math.min(2.0, Math.max(0.1, sharpen)).toFixed(2);
      vf.push(`unsharp=5:5:${amt}:5:5:0.3`);
    }
    const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', mat.path];
    if (vf.length) args.push('-vf', vf.join(','));
    args.push('-c:a', 'copy', outPath);
    execFileSync('ffmpeg', args);
    mat.path = outPath.replace(/\\/g, '/');
    mat.material_name = path.basename(outPath);
    const { w, h } = probeWH(outPath);
    mat.width = w; mat.height = h;
    return { segmentId, materialId: mat.id, file: outPath, width: w, height: h };
  }

  setSpeedCurve(segmentId, { preset = 'fast-to-slow', points } = {}) {
    const PRESETS = {
      'fast-to-slow': [{ x: 0, y: 2.5 }, { x: 0.35, y: 0.4 }, { x: 1, y: 0.35 }],
      'slow-to-fast': [{ x: 0, y: 0.35 }, { x: 0.65, y: 0.4 }, { x: 1, y: 2.5 }],
      'fast-slow-fast': [{ x: 0, y: 2.5 }, { x: 0.35, y: 0.35 }, { x: 0.65, y: 0.35 }, { x: 1, y: 2.5 }],
      'montage': [{ x: 0, y: 2.0 }, { x: 0.25, y: 0.4 }, { x: 0.75, y: 0.4 }, { x: 1, y: 2.0 }],
    };
    const pts = Array.isArray(points) && points.length >= 2 ? points : (PRESETS[preset] || PRESETS['fast-to-slow']);
    const { s } = this._find(segmentId);
    const speeds = this._mats('speeds');
    let spId = (s.extra_material_refs || []).find(id => speeds.some(m => m.id === id));
    let sp = spId ? speeds.find(m => m.id === spId) : null;
    if (!sp) {
      sp = { id: uid(), type: 'speed', mode: 1, speed: 1.0 };
      speeds.push(sp);
      s.extra_material_refs = s.extra_material_refs || [];
      s.extra_material_refs.push(sp.id);
    }
    sp.mode = 1;
    sp.curve_speed = {
      id: uid(),
      type: 'curve_speed',
      name: preset,
      speed_points: pts.map(p => ({ x: p.x, y: p.y })),
    };
    return { segmentId, speedId: sp.id, preset, points: pts };
  }

  addKeyframes(segmentId, keyframes = [], defaultEasing = 'linear') {
    const { s } = this._find(segmentId);
    if (!Array.isArray(s.common_keyframes)) s.common_keyframes = [];
    const warnings = [];
    for (const kf of keyframes) {
      const rawProp = String(kf.property).toLowerCase().trim();
      const canonical = KEYFRAME_PROP_ALIASES[rawProp] || rawProp;
      const propEnum = KEYFRAME_PROPERTY_MAP[canonical];
      if (!propEnum) throw new Error(`Unknown keyframe property: ${kf.property}. Valid: ${Object.keys(KEYFRAME_PROPERTY_MAP).join(', ')}`);

      let list = s.common_keyframes.find(l => l.property_type === propEnum);
      if (!list) {
        list = { id: uid(), keyframe_list: [], material_id: '', property_type: propEnum };
        s.common_keyframes.push(list);
      }
      const timeUs = Math.round((kf.timeSec ?? 0) * US);
      const easing = String(kf.easing || defaultEasing || 'linear').toLowerCase().trim();
      const entry = {
        curveType: easing === 'smooth' ? 'Smooth' : 'Line',
        graphID: '',
        left_control: { x: 0.0, y: 0.0 },
        right_control: { x: 0.0, y: 0.0 },
        id: uid(),
        time_offset: timeUs,
        values: [kf.value],
      };

      const profile = EASING_PROFILES[easing];
      if (profile) {
        const sorted = [...list.keyframe_list].sort((a, b) => a.time_offset - b.time_offset);
        const prev = [...sorted].reverse().find(k => k.time_offset < timeUs);
        const next = sorted.find(k => k.time_offset > timeUs);
        if (!prev && !next) {
          warnings.push(`easing '${easing}' for ${canonical} at ${kf.timeSec}s has no adjacent keyframe yet; will apply once paired.`);
        } else {
          entry.curveType = 'FreeCurveInOut';
          if (prev) {
            const interval = timeUs - prev.time_offset;
            prev.curveType = 'FreeCurveInOut';
            prev.right_control = {
              x: Math.round(profile.startRightXRatio * interval),
              y: profile.rightYRatio ? +((kf.value - prev.values[0]) * profile.rightYRatio).toFixed(6) : 0,
            };
            entry.left_control = { x: Math.round(profile.endLeftXRatio * interval), y: 0 };
          }
          if (next) {
            const interval = next.time_offset - timeUs;
            next.curveType = 'FreeCurveInOut';
            next.left_control = { x: Math.round(profile.endLeftXRatio * interval), y: 0 };
            entry.right_control = {
              x: Math.round(profile.startRightXRatio * interval),
              y: profile.rightYRatio ? +((next.values[0] - kf.value) * profile.rightYRatio).toFixed(6) : 0,
            };
          }
        }
      }
      list.keyframe_list = list.keyframe_list.filter(k => Math.abs(k.time_offset - timeUs) >= 1000);
      list.keyframe_list.push(entry);
      list.keyframe_list.sort((a, b) => a.time_offset - b.time_offset);
    }
    return {
      segmentId,
      added: keyframes.length,
      lists: s.common_keyframes.map(l => ({ property: l.property_type, count: l.keyframe_list.length })),
      warnings,
    };
  }

  _maskField() {
    const m = this.content.materials || {};
    if (Array.isArray(m.common_masks) && m.common_masks.length > 0) return 'common_masks';
    if (Array.isArray(m.common_mask) && m.common_mask.length > 0) return 'common_mask';
    if (Array.isArray(m.masks) && m.masks.length > 0) return 'masks';
    return this.content.platform?.app_source === 'lv' ? 'masks' : 'common_mask';
  }

  addMask(segmentId, slug, opts = {}) {
    const resolvedSlug = MASK_ALIASES[String(slug).toLowerCase()] || String(slug).toLowerCase();
    const meta = findEnumItem('masks', resolvedSlug);
    if (!meta) throw new Error(`Unknown mask: ${slug}. Try: split, filmstrip, circle, rectangle, heart, stars`);
    const { s } = this._find(segmentId);
    const field = this._maskField();
    const masks = this._mats(field);
    this.removeMask(segmentId);

    const canvasW = this.content.canvas_config?.width || 1080;
    const canvasH = this.content.canvas_config?.height || 1920;
    const aspectRatio = meta.default_aspect_ratio ?? 1.0;
    const size = opts.size ?? 0.5;
    const isRect = resolvedSlug === 'rectangle';
    const width = isRect ? (opts.rectWidth ?? size) : (size * canvasH * aspectRatio) / canvasW;
    const id = uid();
    masks.push({
      config: {
        aspectRatio,
        centerX: opts.centerX ?? 0,
        centerY: opts.centerY ?? 0,
        feather: (opts.feather ?? 0) / 100,
        height: size,
        invert: !!opts.invert,
        rotation: opts.rotation ?? 0,
        roundCorner: (opts.roundCorner ?? 0) / 100,
        width,
      },
      category: 'video',
      category_id: '',
      category_name: '',
      id,
      name: meta.name,
      platform: 'all',
      position_info: '',
      resource_type: meta.resource_type,
      resource_id: meta.resource_id,
      type: 'mask',
    });
    s.extra_material_refs = s.extra_material_refs || [];
    s.extra_material_refs.push(id);
    return { segmentId, maskId: id, name: meta.name, field };
  }

  removeMask(segmentId) {
    const { s } = this._find(segmentId);
    const variants = ['masks', 'common_mask', 'common_masks'];
    const removed = [];
    for (const v of variants) {
      const arr = this.content.materials?.[v];
      if (!Array.isArray(arr)) continue;
      const ids = new Set(arr.map(x => x.id));
      s.extra_material_refs = (s.extra_material_refs || []).filter(r => {
        if (ids.has(r)) { removed.push(r); return false; }
        return true;
      });
      this.content.materials[v] = arr.filter(x => !removed.includes(x.id));
    }
    return { segmentId, removed };
  }

  setChromaKey(segmentId, { color = '#00FF00', intensity = 0.5, shadow = 0 } = {}) {
    const { tr, s } = this._find(segmentId);
    if (tr.type !== 'video') throw new Error(`Chroma key only applies to video segments`);
    this.removeChromaKey(segmentId);
    const id = uid();
    this._mats('chromas').push({
      id,
      type: 'chromas',
      color,
      intensity: Math.max(0, Math.min(1, intensity)),
      shadow: Math.max(0, Math.min(1, shadow)),
      path: '',
    });
    s.extra_material_refs = s.extra_material_refs || [];
    s.extra_material_refs.push(id);
    return { segmentId, chromaId: id, color, intensity, shadow };
  }

  removeChromaKey(segmentId) {
    const { s } = this._find(segmentId);
    const arr = this.content.materials?.chromas || [];
    const ids = new Set(arr.map(x => x.id));
    const removed = [];
    s.extra_material_refs = (s.extra_material_refs || []).filter(r => {
      if (ids.has(r)) { removed.push(r); return false; }
      return true;
    });
    if (this.content.materials?.chromas) {
      this.content.materials.chromas = arr.filter(x => !removed.includes(x.id));
    }
    return { segmentId, removed };
  }

  setMatting(segmentId, enabled = true) {
    const { tr, s } = this._find(segmentId);
    if (tr.type !== 'video') throw new Error(`Matting only applies to video/photo segments`);
    const [, mat] = this._ensureUniqueMaterial(s);
    if (!mat) throw new Error(`Missing video material for segment ${segmentId}`);
    const cur = (mat.matting && typeof mat.matting === 'object') ? mat.matting : {};
    mat.matting = {
      has_use_quick_brush: false,
      has_use_quick_eraser: false,
      interactiveTime: [],
      path: '',
      strokes: [],
      ...cur,
      flag: enabled ? 3 : 0,
    };
    return { segmentId, materialId: mat.id, enabled: !!enabled, flag: mat.matting.flag };
  }

  setColorAdjust(segmentId, opts = {}) {
    const { s } = this._find(segmentId);
    s.enable_adjust = true;
    const kf = [];
    if (opts.shadowSilhouette) {
      s.enable_color_curves = true;
      kf.push({ property: 'brightness', timeSec: 0, value: -1.0 });
      kf.push({ property: 'contrast', timeSec: 0, value: 1.0 });
      kf.push({ property: 'saturation', timeSec: 0, value: -1.0 });
    } else {
      if (opts.brightness != null) kf.push({ property: 'brightness', timeSec: 0, value: opts.brightness });
      if (opts.contrast != null) kf.push({ property: 'contrast', timeSec: 0, value: opts.contrast });
      if (opts.saturation != null) kf.push({ property: 'saturation', timeSec: 0, value: opts.saturation });
    }
    if (kf.length > 0) this.addKeyframes(segmentId, kf, 'linear');

    const extraAdjust = {};
    for (const k of ['exposure', 'highlights', 'white', 'shadows', 'black', 'clarity', 'temperature', 'sharpness']) {
      if (opts[k] != null) extraAdjust[k] = opts[k];
    }
    if (Object.keys(extraAdjust).length > 0 || opts.shadowSilhouette) {
      const id = uid();
      this._mats('effects').push({
        id,
        type: 'adjust',
        name: 'Color Adjust',
        adjust_params: Object.entries(extraAdjust).map(([name, value]) => ({ name, value, default_value: 0 })),
        shadow_silhouette: !!opts.shadowSilhouette,
      });
      s.extra_material_refs = s.extra_material_refs || [];
      s.extra_material_refs.push(id);
    }
    return { segmentId, applied: Object.keys(opts) };
  }

  addEffect({ slug, atSec = 0, durSec = 3, value = 1.0, params = [], bindSegmentId, resourceId, effectId, isFilter = false, trackIndex } = {}) {
    let meta = null;
    if (resourceId) {
      meta = { name: slug || 'Custom Effect', resource_id: resourceId, effect_id: effectId || resourceId, effect_type: isFilter ? 'filter' : 'video_effect' };
    } else {
      const hit = findEnumItem('scene_effects', slug) || findEnumItem('character_effects', slug);
      if (!hit) throw new Error(`Unknown effect slug: ${slug}. Use capcut_list_presets to search effects.`);
      meta = { name: hit.name, resource_id: hit.resource_id, effect_id: hit.effect_id, effect_type: isFilter ? 'filter' : 'video_effect' };
    }

    let applyTargetType = 2;
    if (bindSegmentId) {
      this._find(bindSegmentId);
      applyTargetType = 0;
    }

    const matId = uid();
    this._mats('video_effects').push({
      id: matId,
      type: meta.effect_type,
      name: meta.name,
      effect_id: meta.effect_id,
      resource_id: meta.resource_id,
      category_id: '',
      category_name: '',
      source_platform: 1,
      value: Math.max(0, Math.min(1, value)),
      adjust_params: params.map((v, i) => (typeof v === 'object' ? v : { name: `param_${i}`, value: v, default_value: v })),
      apply_target_type: applyTargetType,
      apply_target_track_type: 0,
      platform: 'cc',
    });

    const segId = uid();
    const startUs = Math.round(atSec * US);
    const durUs = Math.round(durSec * US);
    const track = trackIndex != null && this.content.tracks[trackIndex]
      ? this.content.tracks[trackIndex]
      : this._resolveTrack({}, isFilter ? 'filter' : 'effect');
    track.segments.push({
      id: segId,
      material_id: matId,
      raw_segment_id: track.id,
      target_timerange: { start: startUs, duration: durUs },
      source_timerange: { start: 0, duration: durUs },
      speed: 1,
      volume: 1,
      visible: true,
      reverse: false,
      clip: null,
      render_index: this._nextRender(),
      track_render_index: this.content.tracks.indexOf(track),
      track_attribute: 0,
      extra_material_refs: [],
      common_keyframes: [],
      keyframe_refs: [],
      ...(bindSegmentId ? { bind_segment_id: bindSegmentId } : {}),
    });
    this.content.duration = Math.max(this.content.duration || 0, startUs + durUs);
    return { segmentId: segId, materialId: matId, name: meta.name, applyTargetType };
  }

  addAnimation(segmentId, { kind = 'in', slug, durSec = 0.5, resourceId, effectId, name } = {}) {
    const { tr, s } = this._find(segmentId);
    const isText = tr.type === 'text';
    const matType = isText ? 'text' : (tr.type === 'sticker' ? 'sticker' : 'video');
    const kindNorm = kind === 'combo' ? 'group' : kind;
    const catMap = { in: 'ruchang', out: 'chuchang', group: 'zuhe' };
    if (!catMap[kindNorm]) throw new Error(`Animation kind must be 'in', 'out', or 'combo'`);

    let meta = null;
    if (resourceId) {
      meta = { name: name || slug || 'Custom Anim', resource_id: resourceId, effect_id: effectId || resourceId };
    } else {
      const resolvedSlug = isText ? (TEXT_ANIM_ALIASES[String(slug).toLowerCase()] || slug) : slug;
      const cat = isText
        ? (kindNorm === 'in' ? 'text_intros' : kindNorm === 'out' ? 'text_outros' : 'text_loop_anims')
        : (kindNorm === 'in' ? 'image_intros' : kindNorm === 'out' ? 'image_outros' : 'image_combos');
      meta = findEnumItem(cat, resolvedSlug);
      if (!meta) throw new Error(`Unknown ${matType} ${kind} animation: ${slug}. Use capcut_list_presets to search.`);
    }

    const durUs = Math.round(durSec * US);
    const startUs = kindNorm === 'out' ? Math.max(0, s.target_timerange.duration - durUs) : 0;
    const animEntry = {
      id: uid(),
      name: meta.name || meta.title || slug,
      category_id: '',
      category_name: catMap[kindNorm],
      type: kindNorm,
      resource_id: meta.resource_id,
      effect_id: meta.effect_id,
      material_type: matType,
      platform: 'cc',
      duration: durUs,
      start: startUs,
      request_id: '',
    };

    const animMats = this._mats('material_animations');
    let animMat = null;
    for (const r of (s.extra_material_refs || [])) {
      const found = animMats.find(m => m.id === r);
      if (found) { animMat = found; break; }
    }
    if (!animMat) {
      animMat = { id: uid(), type: 'sticker_animation', animations: [] };
      animMats.push(animMat);
      s.extra_material_refs = s.extra_material_refs || [];
      s.extra_material_refs.push(animMat.id);
    }
    animMat.animations = (animMat.animations || []).filter(a => a.type !== kindNorm);
    animMat.animations.push(animEntry);
    return { segmentId, animationMaterialId: animMat.id, kind: kindNorm, name: animEntry.name, durSec };
  }

  addTransition(segmentId, { slug = 'dissolve', durSec = 0.5, isOverlap = false } = {}) {
    const meta = findEnumItem('transitions', slug);
    if (!meta) throw new Error(`Unknown transition: ${slug}. Use capcut_list_presets to search.`);
    const { s } = this._find(segmentId);
    const transitions = this._mats('transitions');
    const id = uid();
    transitions.push({
      id,
      type: 'transition',
      name: meta.name,
      effect_id: meta.effect_id,
      resource_id: meta.resource_id,
      duration: Math.round(durSec * US),
      is_overlap: !!isOverlap,
      category_id: '',
      category_name: '',
      platform: 'all',
    });
    s.extra_material_refs = s.extra_material_refs || [];
    s.extra_material_refs.push(id);
    return { segmentId, transitionId: id, name: meta.name, durSec };
  }

  setBgBlur(segmentId, level = 2) {
    const BLURS = { 1: 0.0625, 2: 0.375, 3: 0.75, 4: 1.0 };
    const blurVal = BLURS[level] ?? 0.375;
    const { s } = this._find(segmentId);
    const id = uid();
    this._mats('canvases').push({ id, type: 'canvas_blur', blur: blurVal, color: '', image: '', image_id: '' });
    s.extra_material_refs = s.extra_material_refs || [];
    s.extra_material_refs.push(id);
    return { segmentId, canvasId: id, blur: blurVal };
  }

  setBgColor(segmentId, color = '#FFFFFF') {
    const { s } = this._find(segmentId);
    const id = uid();
    this._mats('canvases').push({ id, type: 'canvas_color', blur: 0, color, image: '', image_id: '' });
    s.extra_material_refs = s.extra_material_refs || [];
    s.extra_material_refs.push(id);
    return { segmentId, canvasId: id, color };
  }

  createCompoundClip(segmentIds = [], { name = 'Compound Clip', trackIndex } = {}) {
    if (!Array.isArray(segmentIds) || segmentIds.length < 2) {
      throw new Error('createCompoundClip requires at least 2 segmentIds');
    }
    const foundItems = segmentIds.map(id => this._find(id));
    let minStart = Infinity, maxEnd = 0;
    for (const { s } of foundItems) {
      minStart = Math.min(minStart, s.target_timerange.start);
      maxEnd = Math.max(maxEnd, s.target_timerange.start + s.target_timerange.duration);
    }
    const totalDur = maxEnd - minStart;

    const subDraft = clone({
      canvas_config: this.content.canvas_config || { width: 1080, height: 1920, ratio: '9:16' },
      duration: totalDur,
      fps: this.content.fps || 30,
      id: uid(),
      materials: {},
      name,
      platform: this.content.platform || { app_source: 'cc', app_version: '9.0.0' },
      tracks: [],
    });

    const sortedItems = [...foundItems].sort((a, b) => this.content.tracks.indexOf(a.tr) - this.content.tracks.indexOf(b.tr));
    const trackMap = new Map();
    for (const { tr, s } of sortedItems) {
      if (!trackMap.has(tr.id)) {
        const subTr = clone(tr);
        subTr.id = uid();
        subTr.segments = [];
        trackMap.set(tr.id, subTr);
        subDraft.tracks.push(subTr);
      }
      const segCopy = clone(s);
      segCopy.target_timerange.start -= minStart;
      segCopy.track_render_index = subDraft.tracks.indexOf(trackMap.get(tr.id));
      trackMap.get(tr.id).segments.push(segCopy);

      const [mk, mv] = findMat(this.content, s.material_id);
      if (mk && mv) {
        subDraft.materials[mk] = subDraft.materials[mk] || [];
        if (!subDraft.materials[mk].some(x => x.id === mv.id)) subDraft.materials[mk].push(clone(mv));
      }
      for (const refId of (s.extra_material_refs || [])) {
        const [rk, rv] = findMat(this.content, refId);
        if (rk && rv) {
          subDraft.materials[rk] = subDraft.materials[rk] || [];
          if (!subDraft.materials[rk].some(x => x.id === rv.id)) subDraft.materials[rk].push(clone(rv));
        }
      }
    }

    const idSet = new Set(segmentIds);
    for (const tr of this.content.tracks) {
      tr.segments = (tr.segments || []).filter(s => !idSet.has(s.id));
    }

    const draftMatId = uid();
    this._mats('drafts').push({
      id: draftMatId,
      type: 'combination',
      name,
      combination_id: subDraft.id,
      draft: subDraft,
    });

    const tpl = this.templates().video;
    const compSeg = tpl ? clone(tpl.seg) : {};
    compSeg.id = uid();
    compSeg.material_id = draftMatId;
    compSeg.extra_material_refs = [];
    compSeg.common_keyframes = [];
    compSeg.target_timerange = { start: minStart, duration: totalDur };
    compSeg.source_timerange = { start: 0, duration: totalDur };
    compSeg.clip = { alpha: 1, flip: { horizontal: false, vertical: false }, rotation: 0, scale: { x: 1, y: 1 }, transform: { x: 0, y: 0 } };
    compSeg.render_index = this._nextRender();

    let targetTrack = trackIndex != null && this.content.tracks[trackIndex]
      ? this.content.tracks[trackIndex]
      : this._resolveTrack({}, 'video');
    if (trackIndex == null) {
      const collides = (targetTrack.segments || []).some(
        x => x.target_timerange.start < maxEnd && (x.target_timerange.start + x.target_timerange.duration) > minStart
      );
      if (collides) {
        const newIdx = this.addTrack('video', name);
        targetTrack = this.content.tracks[newIdx];
      }
    }
    compSeg.track_render_index = this.content.tracks.indexOf(targetTrack);
    targetTrack.segments.push(compSeg);
    this._recalcDuration();
    return { segmentId: compSeg.id, compoundMaterialId: draftMatId, groupedCount: segmentIds.length, startSec: minStart / US, durSec: totalDur / US };
  }


  addSubtitle({ srt, srtPath, trackIndex, offsetSec = 0, highlightWords = [], highlightColor = '#FFD700', animation, ...textOpts } = {}) {
    let raw = srt;
    if (!raw && srtPath) {
      if (!fs.existsSync(srtPath)) throw new Error(`subtitle file not found: ${srtPath}`);
      raw = fs.readFileSync(srtPath, 'utf8');
    }
    if (!raw || !String(raw).trim()) throw new Error('provide srt text or srtPath');
    const cues = parseSrtOrVtt(raw);
    if (!cues.length) throw new Error('no valid subtitle cues found in SRT/VTT');

    let targetTrackIdx = trackIndex;
    if (targetTrackIdx == null) {
      targetTrackIdx = this.addTrack('text');
    }

    const offsetUs = Math.round((offsetSec || 0) * US);
    const added = [];
    const warnings = [];
    for (const cue of cues) {
      const atUs = Math.max(0, cue.startUs + offsetUs);
      const durUs = Math.max(100000, cue.endUs - cue.startUs);
      const res = this.addText(cue.text, {
        ...textOpts,
        atUs,
        durUs,
        trackIndex: targetTrackIdx,
      });
      if (Array.isArray(highlightWords) && highlightWords.length > 0) {
        const { s } = this._find(res.segmentId);
        const [, mat] = findMat(this.content, s.material_id);
        if (mat) {
          try {
            const content = JSON.parse(mat.content);
            const baseStyle = (content.styles && content.styles[0]) || { size: textOpts.fontSize || 15 };
            content.styles = buildHighlightedStyles(cue.text, baseStyle, highlightWords, highlightColor);
            mat.content = JSON.stringify(content);
          } catch {}
        }
      }
      if (animation) {
        try {
          this.addAnimation(res.segmentId, { kind: 'in', slug: animation, durSec: Math.min(0.3, (durUs / US) * 0.4) });
        } catch (e) {
          warnings.push(`animation '${animation}' failed: ${e.message}`);
        }
      }
      added.push({ segmentId: res.segmentId, startSec: +(atUs / US).toFixed(3), endSec: +((atUs + durUs) / US).toFixed(3), text: cue.text });
    }
    return { trackIndex: targetTrackIdx, count: added.length, cues: added, ...(warnings.length ? { warnings: [...new Set(warnings)] } : {}) };
  }

  restyleCaptions({ trackIndex, animation, animDurSec = 0.3, dryRun = false, ...styleOpts } = {}) {
    const targets = [];
    this.content.tracks.forEach((tr, idx) => {
      if (tr.type !== 'text') return;
      if (trackIndex != null && idx !== trackIndex) return;
      for (const s of (tr.segments || [])) {
        const [k, mat] = findMat(this.content, s.material_id);
        if (k === 'texts' && mat) {
          let previewText = '';
          try { previewText = JSON.parse(mat.content).text || ''; } catch {}
          targets.push({ seg: s, mat, trackIndex: idx, text: previewText });
        }
      }
    });
    if (dryRun) {
      return { dryRun: true, matchedCount: targets.length, sample: targets.slice(0, 10).map(t => ({ segmentId: t.seg.id, trackIndex: t.trackIndex, text: t.text })) };
    }
    const warnings = [];
    for (const t of targets) {
      this.setTextStyle(t.seg.id, styleOpts);
      if (styleOpts.posX != null || styleOpts.posY != null || styleOpts.scale != null || styleOpts.rotation != null || styleOpts.opacity != null) {
        this._applyProps(t.seg, styleOpts);
      }
      if (animation) {
        try {
          this.addAnimation(t.seg.id, { kind: 'in', slug: animation, durSec: animDurSec });
        } catch (e) {
          warnings.push(`animation '${animation}' failed: ${e.message}`);
        }
      }
    }
    return { dryRun: false, updatedCount: targets.length, updatedFields: Object.keys(styleOpts), ...(warnings.length ? { warnings: [...new Set(warnings)] } : {}) };
  }

  setAudioFade(segmentId, { fadeInSec = 0, fadeOutSec = 0 } = {}) {
    const { s } = this._find(segmentId);
    const fades = this._mats('audio_fades');
    const existingIds = new Set(fades.map(f => f.id));
    s.extra_material_refs = (s.extra_material_refs || []).filter(id => !existingIds.has(id));
    const fadeMat = {
      fade_in_duration: Math.max(0, Math.round(fadeInSec * US)),
      fade_out_duration: Math.max(0, Math.round(fadeOutSec * US)),
      fade_type: 0,
      id: uid(),
      type: 'audio_fade',
    };
    fades.push(fadeMat);
    s.extra_material_refs.push(fadeMat.id);
    return { segmentId, fadeId: fadeMat.id, fadeInSec, fadeOutSec };
  }

  addBackgroundMusic(file, {
    volume = 0.4,
    duckVolume = 0.12,
    fadeInSec = 1.5,
    fadeOutSec = 2.0,
    loop = true,
    speechTrackIndex,
    duckMarginSec = 0.15,
    trackIndex,
  } = {}) {
    this._recalcDuration();
    const totalUs = this.content.duration || 0;
    if (totalUs <= 0) throw new Error('timeline has 0 duration; add video/speech clips before adding background music');
    const fileDurUs = probeDur(file) || 30 * US;

    let targetTrackIdx = trackIndex;
    if (targetTrackIdx == null) {
      targetTrackIdx = this.addTrack('audio');
    }

    const speechIntervals = [];
    const srcTracks = speechTrackIndex != null
      ? [this.content.tracks[speechTrackIndex]].filter(Boolean)
      : this.content.tracks.filter((tr, idx) => idx === 0 || tr.type === 'text');
    const speechTrack = speechTrackIndex != null
      ? this.content.tracks[speechTrackIndex]
      : (this.content.tracks[0]?.segments?.length ? this.content.tracks[0] : srcTracks[0]);
    if (speechTrack && Array.isArray(speechTrack.segments)) {
      for (const seg of speechTrack.segments) {
        if ((seg.volume ?? 1) > 0) {
          speechIntervals.push({
            startUs: seg.target_timerange.start,
            endUs: seg.target_timerange.start + seg.target_timerange.duration,
          });
        }
      }
    }
    speechIntervals.sort((a, b) => a.startUs - b.startUs);
    const merged = [];
    const marginUs = Math.round(duckMarginSec * US);
    for (const iv of speechIntervals) {
      const last = merged[merged.length - 1];
      if (last && iv.startUs <= last.endUs + marginUs * 2) {
        last.endUs = Math.max(last.endUs, iv.endUs);
      } else {
        merged.push({ ...iv });
      }
    }

    const placed = [];
    let cursorUs = 0;
    while (cursorUs < totalUs) {
      const remainingUs = totalUs - cursorUs;
      const segDurUs = Math.min(fileDurUs, remainingUs);
      const res = this.addAudio(file, {
        atUs: cursorUs,
        durUs: segDurUs,
        srcStartUs: 0,
        trackIndex: targetTrackIdx,
        volume,
      });
      placed.push({ ...res, atUs: cursorUs, durUs: segDurUs });
      cursorUs += segDurUs;
      if (!loop) break;
    }

    if (placed.length > 0) {
      if (fadeInSec > 0) this.setAudioFade(placed[0].segmentId, { fadeInSec, fadeOutSec: placed.length === 1 ? fadeOutSec : 0 });
      if (placed.length > 1 && fadeOutSec > 0) this.setAudioFade(placed[placed.length - 1].segmentId, { fadeInSec: 0, fadeOutSec });
      else if (placed.length === 1 && fadeInSec === 0 && fadeOutSec > 0) this.setAudioFade(placed[0].segmentId, { fadeInSec: 0, fadeOutSec });
    }

    let duckPoints = 0;
    if (merged.length > 0 && duckVolume < volume) {
      for (const p of placed) {
        const segEndUs = p.atUs + p.durUs;
        const kfs = [];
        for (const iv of merged) {
          if (iv.endUs < p.atUs || iv.startUs > segEndUs) continue;
          const relStart = Math.max(0, (iv.startUs - p.atUs) / US);
          const relEnd = Math.min(p.durUs / US, (iv.endUs - p.atUs) / US);
          const segDurSec = p.durUs / US;
          const rampIn = Math.max(0, relStart - duckMarginSec);
          const rampOut = Math.min(segDurSec, relEnd + duckMarginSec);
          if (relStart > 0.01) kfs.push({ property: 'volume', timeSec: +rampIn.toFixed(3), value: volume, easing: 'ease-out' });
          kfs.push({ property: 'volume', timeSec: +relStart.toFixed(3), value: duckVolume, easing: 'ease-in-out' });
          if (relEnd > relStart + 0.01) kfs.push({ property: 'volume', timeSec: +relEnd.toFixed(3), value: duckVolume, easing: 'ease-in-out' });
          if (rampOut > relEnd + 0.01) kfs.push({ property: 'volume', timeSec: +rampOut.toFixed(3), value: volume, easing: 'ease-in' });
        }
        if (kfs.length > 0) {
          this.addKeyframes(p.segmentId, kfs, 'linear');
          duckPoints += kfs.length;
        }
      }
    }
    return { trackIndex: targetTrackIdx, segments: placed, totalDurationSec: +(totalUs / US).toFixed(3), speechRegionsDucked: merged.length, duckKeyframes: duckPoints };
  }

  addVideoWithoutPauses(file, {
    targetStartSec = 0,
    noiseDb = -35,
    minSilenceSec = 0.6,
    padSec = 0.08,
    punchInZoom,
    punchInFocusX = 0,
    punchInFocusY = 0,
    trackIndex,
  } = {}) {
    const analysis = detectPauses(file, { noiseDb, minSilenceSec });
    if (!analysis.speechSegments.length) throw new Error('no speech segments detected; try lowering noiseDb (e.g. -45)');
    if (trackIndex == null || !this.content.tracks[trackIndex]) {
      trackIndex = this.addTrack('video');
    }
    let cursorUs = Math.round(targetStartSec * US);
    const segments = [];
    analysis.speechSegments.forEach((sp, i) => {
      const sSec = Math.max(0, sp.start - padSec);
      const eSec = Math.min(analysis.totalDurationSec, sp.end + padSec);
      const srcStartUs = Math.round(sSec * US);
      const durUs = Math.max(100000, Math.round((eSec - sSec) * US));
      const scale = punchInZoom && i % 2 === 1 ? punchInZoom : 1.0;
      const posX = scale > 1 ? -punchInFocusX * (scale - 1) : 0;
      const posY = scale > 1 ? -punchInFocusY * (scale - 1) : 0;
      const res = this.addVideo(file, {
        atUs: cursorUs,
        durUs,
        srcStartUs,
        trackIndex,
        scale,
        posX,
        posY,
      });
      segments.push({ ...res, speechIndex: i, sourceStartSec: +sSec.toFixed(3), sourceEndSec: +eSec.toFixed(3), punchedIn: scale > 1 });
      cursorUs += durUs;
    });
    return {
      trackIndex,
      originalDurationSec: analysis.totalDurationSec,
      newDurationSec: +((cursorUs - Math.round(targetStartSec * US)) / US).toFixed(3),
      savedSec: analysis.savedSec,
      percentCut: analysis.percentCut,
      segmentsCount: segments.length,
      segments,
    };
  }

  addCameraMove(segmentId, { move, startSec = 0, endSec, intensity = 1, focusX = 0, focusY = 0, replace = false } = {}) {
    const { s } = this._find(segmentId);
    const segDurSec = s.target_timerange.duration / US;
    const eSec = endSec != null ? Math.min(segDurSec, endSec) : segDurSec;
    if (eSec <= startSec) throw new Error(`endSec (${eSec}) must be greater than startSec (${startSec})`);
    const baseScale = s.clip?.scale?.x || 1;
    const baseX = s.clip?.transform?.x || 0;
    const baseY = s.clip?.transform?.y || 0;
    const built = buildCameraMoveKeyframes(move, { startSec, endSec: eSec, intensity, focusX, focusY, baseScale, baseX, baseY });
    if (replace && Array.isArray(s.common_keyframes)) {
      const sUs = Math.round(startSec * US);
      const eUs = Math.round(eSec * US);
      const camProps = new Set(['KFTypePositionX', 'KFTypePositionY', 'KFTypeScaleX', 'KFTypeScaleY', 'KFTypeRotation']);
      for (const list of s.common_keyframes) {
        if (camProps.has(list.property_type)) {
          list.keyframe_list = list.keyframe_list.filter(k => k.time_offset < sUs || k.time_offset > eUs);
        }
      }
    }
    const kfRes = this.addKeyframes(segmentId, built.keyframes, 'ease-in-out');
    return { segmentId, move: built.move, category: built.category, startSec, endSec: eSec, keyframesAdded: built.keyframes.length, warnings: kfRes.warnings };
  }

  addSticker({ resourceId, stickerId, name = 'sticker', atUs = 0, durUs = 3 * US, trackIndex, ...placeOpts } = {}) {
    if (!resourceId && !stickerId) throw new Error('provide resourceId or stickerId');
    const stId = stickerId || resourceId;
    const resId = resourceId || stickerId;
    const mat = {
      id: uid(),
      type: 'sticker',
      sticker_id: String(stId),
      resource_id: String(resId),
      name,
      category_name: 'sticker',
      source_platform: 0,
      check_flag: 1,
    };
    this._mats('stickers').push(mat);
    const seg = {
      id: uid(),
      material_id: mat.id,
      extra_material_refs: [],
      enable_adjust: true,
      enable_color_curves: true,
      enable_color_match_adjust: false,
      enable_hsl: false,
      enable_lut: true,
      enable_smart_color_adjust: false,
      visible: true,
      volume: 1.0,
      speed: 1.0,
      reverse: false,
      source_timerange: { start: 0, duration: durUs },
      target_timerange: { start: atUs, duration: durUs },
      clip: { alpha: 1.0, flip: { horizontal: false, vertical: false }, rotation: 0.0, scale: { x: 1.0, y: 1.0 }, transform: { x: 0.0, y: 0.0 } },
      common_keyframes: [],
      render_index: this._nextRender(),
    };
    this._applyProps(seg, placeOpts);
    const track = this._resolveTrack({ trackIndex }, 'sticker');
    seg.track_render_index = placeOpts.trackRenderIndex != null ? placeOpts.trackRenderIndex : this.content.tracks.indexOf(track);
    track.segments.push(seg);
    this.content.duration = Math.max(this.content.duration || 0, atUs + durUs);
    return { segmentId: seg.id, materialId: mat.id, resourceId: resId, endUs: atUs + durUs };
  }

  setCrop(segmentId, { left = 0, right = 0, top = 0, bottom = 0, ratio = 'free', reset = false } = {}) {
    const { s } = this._find(segmentId);
    const [k, mat] = this._ensureUniqueMaterial(s);
    if (!mat || (k !== 'videos' && k !== 'images')) throw new Error(`segment ${segmentId} is not a video/image segment`);
    if (reset) {
      mat.crop = { lower_left_x: 0, lower_left_y: 1, lower_right_x: 1, lower_right_y: 1, upper_left_x: 0, upper_left_y: 0, upper_right_x: 1, upper_right_y: 0 };
      mat.crop_ratio = 'free';
      return { segmentId, reset: true, crop: mat.crop };
    }
    const l = Math.max(0, Math.min(0.95, left));
    const r = Math.max(l + 0.05, Math.min(1, 1 - right));
    const t = Math.max(0, Math.min(0.95, top));
    const b = Math.max(t + 0.05, Math.min(1, 1 - bottom));
    mat.crop = {
      upper_left_x: +l.toFixed(4), upper_left_y: +t.toFixed(4),
      upper_right_x: +r.toFixed(4), upper_right_y: +t.toFixed(4),
      lower_left_x: +l.toFixed(4), lower_left_y: +b.toFixed(4),
      lower_right_x: +r.toFixed(4), lower_right_y: +b.toFixed(4),
    };
    mat.crop_ratio = ratio || 'free';
    return { segmentId, cropRatio: mat.crop_ratio, crop: mat.crop };
  }

  rippleEdit(segmentId, { action = 'delete', durUs, rippleAll = false } = {}) {
    const { tr, s } = this._find(segmentId);
    const oldStart = s.target_timerange.start;
    const oldDur = s.target_timerange.duration;
    let deltaUs = 0;
    if (action === 'delete') {
      deltaUs = -oldDur;
      tr.segments = tr.segments.filter(x => x.id !== segmentId);
    } else if (action === 'trim') {
      if (durUs == null || durUs <= 0) throw new Error('durUs > 0 is required for trim rippleEdit');
      deltaUs = durUs - oldDur;
      s.target_timerange.duration = durUs;
      if (s.source_timerange) s.source_timerange.duration = durUs;
    } else {
      throw new Error(`unknown rippleEdit action: ${action}. Use 'delete' or 'trim'.`);
    }
    const tracksToShift = rippleAll ? this.content.tracks : [tr];
    let shiftedCount = 0;
    for (const track of tracksToShift) {
      for (const seg of (track.segments || [])) {
        if (seg.id === segmentId) continue;
        if (seg.target_timerange.start >= oldStart + oldDur - 1000) {
          seg.target_timerange.start = Math.max(0, seg.target_timerange.start + deltaUs);
          shiftedCount++;
        }
      }
    }
    this._recalcDuration();
    return { segmentId, action, deltaSec: +(deltaUs / US).toFixed(3), shiftedSegments: shiftedCount, rippleAll };
  }


  muteTrack(trackIndex = 0, muted = true) {
    const tr = this.content.tracks[trackIndex];
    if (!tr) throw new Error(`no track at index ${trackIndex}`);
    const vol = muted ? 0 : 1;
    let count = 0;
    for (const seg of (tr.segments || [])) {
      seg.volume = vol;
      count++;
    }
    return { trackIndex, trackType: tr.type, muted: !!muted, volume: vol, segmentsUpdated: count };
  }

  _recalcDuration() { let max = 0; for (const tr of this.content.tracks) for (const s of (tr.segments || [])) max = Math.max(max, s.target_timerange.start + s.target_timerange.duration); this.content.duration = max; }

  rawPatch(patch) { deepMerge(this.content, patch); return { ok: true }; }

  validate() {
    const c = this.content; const issues = [], warnings = [];
    const ids = new Set(); let dupMat = 0;
    for (const k of Object.keys(c.materials || {})) if (Array.isArray(c.materials[k])) for (const m of c.materials[k]) { if (ids.has(m.id)) dupMat++; ids.add(m.id); }
    if (dupMat) issues.push(`${dupMat} duplicate material id(s)`);
    let overlaps = 0;
    const ris = new Map();
    for (const tr of c.tracks) {
      const ss = [...(tr.segments || [])].sort((a, b) => a.target_timerange.start - b.target_timerange.start);
      for (const s of ss) { const e = { a: s.target_timerange.start, b: s.target_timerange.start + s.target_timerange.duration }; (ris.get(s.render_index) || ris.set(s.render_index, []).get(s.render_index)).push(e); }
      for (let i = 1; i < ss.length; i++) if (ss[i].target_timerange.start < ss[i - 1].target_timerange.start + ss[i - 1].target_timerange.duration) overlaps++;
    }
    let riClash = 0;
    for (const arr of ris.values()) for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) if (arr[i].a < arr[j].b && arr[j].a < arr[i].b) riClash++;
    if (overlaps) issues.push(`${overlaps} overlapping segment(s) on a single track`);
    if (riClash) issues.push(`${riClash} overlapping segment pair(s) share a render_index (ambiguous layer order)`);
    else if (ris.size < [...ris.values()].reduce((n, a) => n + a.length, 0)) warnings.push('some non-overlapping segments share a render_index (harmless; CapCut does this for sequential clips)');
    for (const s of (c.materials?.videos || [])) if (s.path && !fs.existsSync(s.path)) issues.push(`missing media file: ${s.path}`);
    for (const s of (c.materials?.audios || [])) if (s.path && !fs.existsSync(s.path)) issues.push(`missing audio file: ${s.path}`);
    return { ok: issues.length === 0, issues, warnings };
  }

  save({ force = false } = {}) {
    if (!force) {
      if (fs.existsSync(path.join(this.dir, '.locked'))) throw new Error('draft is locked (open in CapCut). Close CapCut, or pass force:true. Autosave will overwrite edits made while open.');
      if (capcutRunning()) throw new Error('CapCut is running. Close it before saving, or pass force:true.');
    }
    const v = this.validate();
    const cPath = path.join(this.dir, 'draft_content.json');
    try { fs.copyFileSync(cPath, cPath + '.mcpbak'); } catch {}
    const tmp = cPath + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(this.content)); fs.renameSync(tmp, cPath);
    if (this.meta) { try { fs.copyFileSync(this.metaPath, this.metaPath + '.mcpbak'); } catch {} const mt = this.metaPath + '.tmp'; fs.writeFileSync(mt, JSON.stringify(this.meta)); fs.renameSync(mt, this.metaPath); }
    return { saved: this.name, durationSec: +(this.content.duration / US).toFixed(3), validation: v };
  }
}

export function cloneDraft(base, newName, { empty = false } = {}) {
  const src = path.join(DRAFTS_DIR, base), dst = path.join(DRAFTS_DIR, newName);
  if (!fs.existsSync(path.join(src, 'draft_content.json'))) throw new Error(`base draft not found: ${base}`);
  if (fs.existsSync(dst)) throw new Error(`draft already exists: ${newName}`);
  fs.mkdirSync(dst, { recursive: true });
  for (const fn of fs.readdirSync(src)) { const s = path.join(src, fn); try { if (fs.statSync(s).isFile()) fs.copyFileSync(s, path.join(dst, fn)); } catch {} }
  let newId = uid();
  if (empty) {
    const d = new CapCutDraft(newName);
    for (const k of Object.keys(d.content.materials)) if (Array.isArray(d.content.materials[k])) d.content.materials[k] = [];
    for (const tr of d.content.tracks) tr.segments = [];
    d.content.duration = 0; d.content.id = newId; d.content.name = newName;
    fs.writeFileSync(path.join(dst, 'draft_content.json'), JSON.stringify(d.content));
  }
  const metaFile = path.join(dst, 'draft_meta_info.json');
  if (fs.existsSync(metaFile)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      meta.draft_name = newName;
      meta.draft_id = newId;
      if (empty) meta.tm_duration = 0;
      fs.writeFileSync(metaFile, JSON.stringify(meta));
    } catch {}
  }
  return { created: newName, dir: dst };
}

function hexToRgb(hex) { const h = hex.replace('#', ''); return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; }
function deepMerge(t, s) { for (const k of Object.keys(s)) { if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && t[k] && typeof t[k] === 'object') deepMerge(t[k], s[k]); else t[k] = s[k]; } return t; }


function parseTimestampUs(ts) {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':');
  let h = 0, m = 0, s = 0;
  if (parts.length === 3) { h = +parts[0]; m = +parts[1]; s = +parts[2]; }
  else if (parts.length === 2) { m = +parts[0]; s = +parts[1]; }
  else { s = +parts[0]; }
  return Math.round((h * 3600 + m * 60 + s) * US);
}

export function parseSrtOrVtt(raw) {
  const blocks = String(raw).replace(/\r\n/g, '\n').replace(/^WEBVTT[^\n]*\n+/i, '').trim().split(/\n\s*\n/);
  const cues = [];
  for (const blk of blocks) {
    const lines = blk.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    const tsIdx = lines.findIndex(l => l.includes('-->'));
    if (tsIdx === -1) continue;
    const [a, b] = lines[tsIdx].split('-->').map(x => x.trim().split(/\s+/)[0]);
    const text = lines.slice(tsIdx + 1).join('\n').replace(/<[^>]+>/g, '').trim();
    if (!text) continue;
    const startUs = parseTimestampUs(a);
    const endUs = parseTimestampUs(b);
    if (endUs > startUs) cues.push({ startUs, endUs, text });
  }
  return cues;
}

function buildHighlightedStyles(text, baseStyle, highlightWords, highlightColor) {
  const esc = highlightWords.map(w => String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean);
  if (!esc.length) return [{ ...baseStyle, range: [0, text.length] }];
  const re = new RegExp(`(${esc.join('|')})`, 'gi');
  const styles = [];
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      styles.push({ ...clone(baseStyle), range: [last, m.index] });
    }
    const hl = clone(baseStyle);
    hl.range = [m.index, m.index + m[0].length];
    hl.fill = { content: { solid: { color: hexToRgb(highlightColor || '#FFD700') } } };
    hl.bold = true;
    styles.push(hl);
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    styles.push({ ...clone(baseStyle), range: [last, text.length] });
  }
  return styles.length ? styles : [{ ...baseStyle, range: [0, text.length] }];
}

export function detectPauses(file, { noiseDb = -35, minSilenceSec = 0.6 } = {}) {
  if (!fs.existsSync(file)) throw new Error(`media file not found: ${file}`);
  const totalSec = (probeDur(file) || 0) / US;
  if (totalSec <= 0) throw new Error(`could not determine duration of ${file}`);
  const proc = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', `silencedetect=noise=${noiseDb}dB:d=${minSilenceSec}`, '-f', 'null', '-'], { encoding: 'utf8' });
  const stderr = (proc.stderr || '') + (proc.stdout || '');
  const silences = [];
  let curStart = null;
  for (const line of stderr.split(/\r?\n/)) {
    const ms = line.match(/silence_start:\s*([0-9.]+)/);
    if (ms) curStart = parseFloat(ms[1]);
    const me = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (me) {
      const end = parseFloat(me[1]);
      const dur = parseFloat(me[2]);
      const start = curStart != null ? curStart : Math.max(0, end - dur);
      silences.push({ start: +start.toFixed(3), end: +end.toFixed(3), duration: +dur.toFixed(3) });
      curStart = null;
    }
  }
  if (curStart != null && curStart < totalSec) {
    silences.push({ start: +curStart.toFixed(3), end: +totalSec.toFixed(3), duration: +(totalSec - curStart).toFixed(3) });
  }
  const speechSegments = [];
  let pos = 0;
  for (const sil of silences) {
    if (sil.start > pos + 0.05) {
      speechSegments.push({ start: +pos.toFixed(3), end: +sil.start.toFixed(3), duration: +(sil.start - pos).toFixed(3) });
    }
    pos = Math.max(pos, sil.end);
  }
  if (pos < totalSec - 0.05) {
    speechSegments.push({ start: +pos.toFixed(3), end: +totalSec.toFixed(3), duration: +(totalSec - pos).toFixed(3) });
  }
  const savedSec = +(silences.reduce((a, b) => a + b.duration, 0)).toFixed(3);
  return {
    file,
    totalDurationSec: +totalSec.toFixed(3),
    silencesCount: silences.length,
    silences,
    speechCount: speechSegments.length,
    speechSegments,
    savedSec,
    percentCut: totalSec > 0 ? +((savedSec / totalSec) * 100).toFixed(1) : 0,
  };
}

export function viewFrames(file, {
  timesSec,
  everySec,
  startSec = 0,
  endSec,
  fps,
  maxFrames = 6,
  width = 640,
  contactSheet = false,
  cols = 4,
  outputDir,
} = {}) {
  if (!fs.existsSync(file)) throw new Error(`media file not found: ${file}`);
  const totalSec = (probeDur(file) || 0) / US;
  const dir = outputDir || fs.mkdtempSync(path.join(os.tmpdir(), 'capcut_frames_'));
  fs.mkdirSync(dir, { recursive: true });

  const sSec = Math.max(0, Number(startSec) || 0);
  const eSec = endSec != null ? Math.min(totalSec || endSec, Number(endSec)) : (totalSec || sSec + 5);
  const span = Math.max(0.1, eSec - sSec);
  const cap = contactSheet ? Math.min(25, Math.max(1, maxFrames || 16)) : Math.min(25, Math.max(1, maxFrames || 6));

  if (contactSheet) {
    const effectiveFps = fps && fps > 0
      ? Math.min(10, fps)
      : +(cap / span);
    const frameCount = Math.min(cap, Math.max(1, Math.round(span * effectiveFps)));
    const gridCols = Math.max(1, Math.min(cols || 4, frameCount));
    const gridRows = Math.ceil(frameCount / gridCols);
    const tileW = Math.min(480, Math.max(160, Math.round((width || 1280) / gridCols)));
    const outPath = path.join(dir, `contact_sheet_${sSec.toFixed(1)}s_${eSec.toFixed(1)}s.jpg`);

    const baseVf = `fps=${effectiveFps.toFixed(4)},scale=${tileW}:-1`;
    const withTextVf = `${baseVf},setpts=PTS+${sSec}/TB,drawtext=text='%{pts\\:flt}s':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.65,tile=${gridCols}x${gridRows}`;
    const plainVf = `${baseVf},tile=${gridCols}x${gridRows}`;
    try {
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(sSec), '-t', String(span), '-i', file, '-frames:v', '1', '-vf', withTextVf, '-q:v', '3', outPath]);
    } catch {
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(sSec), '-t', String(span), '-i', file, '-frames:v', '1', '-vf', plainVf, '-q:v', '3', outPath]);
    }
    const timestamps = Array.from({ length: frameCount }, (_, i) => +(sSec + i / effectiveFps).toFixed(2));
    return {
      file,
      mode: 'contactSheet',
      contactSheetPath: outPath,
      grid: `${gridCols}x${gridRows}`,
      startSec: +sSec.toFixed(2),
      endSec: +eSec.toFixed(2),
      fps: +effectiveFps.toFixed(3),
      frameCount,
      timestamps,
      totalDurationSec: +totalSec.toFixed(3),
    };
  }

  let times = Array.isArray(timesSec) && timesSec.length ? timesSec : null;
  if (!times) {
    if (fps && fps > 0) {
      const step = 1 / Math.min(10, fps);
      times = [];
      for (let t = sSec; t < eSec && times.length < cap; t += step) times.push(+t.toFixed(3));
    } else if (everySec && everySec > 0) {
      times = [];
      for (let t = sSec; t < eSec && times.length < cap; t += everySec) times.push(+t.toFixed(2));
    } else {
      const n = Math.min(cap, Math.max(1, Math.floor(span)));
      times = Array.from({ length: n }, (_, i) => +(sSec + (i + 0.5) * (span / n)).toFixed(2));
    }
  }
  times = times.slice(0, cap);
  const frames = [];
  times.forEach((t, idx) => {
    const out = path.join(dir, `frame_${String(idx + 1).padStart(2, '0')}_${t}s.jpg`);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(t), '-i', file, '-vframes', '1', '-vf', `scale=${width}:-1`, out]);
    if (fs.existsSync(out)) frames.push({ timeSec: t, path: out });
  });
  return { file, mode: 'frames', outputDir: dir, totalDurationSec: +totalSec.toFixed(3), count: frames.length, frames };
}

export function analyzeAudioBeats(file, { minGapSec = 0.35, sensitivity = 1.35, maxSec, mode = 'bass' } = {}) {
  if (!fs.existsSync(file)) throw new Error(`audio/video file not found: ${file}`);
  const totalSec = (probeDur(file) || 0) / US;
  const sampleRate = 8000;
  const args = ['-hide_banner', '-loglevel', 'error', '-i', file];
  if (maxSec && maxSec > 0) args.push('-t', String(maxSec));
  if (mode === 'bass') args.push('-af', 'lowpass=f=180');
  args.push('-vn', '-ac', '1', '-ar', String(sampleRate), '-f', 's16le', 'pipe:1');
  const pcm = execFileSync('ffmpeg', args, { maxBuffer: 64 * 1024 * 1024 });

  const winMs = 50;
  const winSamples = Math.round((sampleRate * winMs) / 1000);
  const totalSamples = Math.floor(pcm.length / 2);
  const energies = [];
  for (let i = 0; i + winSamples <= totalSamples; i += winSamples) {
    let sumSq = 0;
    for (let j = 0; j < winSamples; j++) {
      const sample = pcm.readInt16LE((i + j) * 2) / 32768;
      sumSq += sample * sample;
    }
    energies.push(Math.sqrt(sumSq / winSamples));
  }
  if (!energies.length) throw new Error(`no audio samples decoded from ${file}`);

  const maxE = Math.max(...energies, 1e-6);
  const norm = energies.map(e => e / maxE);
  const flux = norm.map((v, i) => (i === 0 ? 0 : Math.max(0, v - norm[i - 1])));
  const localWin = 20;
  const minGapWin = Math.max(1, Math.round((minGapSec * 1000) / winMs));

  const beatsSec = [];
  let lastBeatIdx = -minGapWin;
  for (let i = 2; i < flux.length - 1; i++) {
    if (i - lastBeatIdx < minGapWin) continue;
    const lo = Math.max(0, i - localWin);
    const hi = Math.min(flux.length, i + localWin);
    let mean = 0;
    for (let k = lo; k < hi; k++) mean += flux[k];
    mean /= (hi - lo);
    const isPeak = flux[i] >= flux[i - 1] && flux[i] >= flux[i + 1];
    if (isPeak && flux[i] > Math.max(0.06, mean * sensitivity) && norm[i] > 0.15) {
      beatsSec.push(+((i * winMs) / 1000).toFixed(2));
      lastBeatIdx = i;
    }
  }

  const secCount = Math.ceil((energies.length * winMs) / 1000);
  const energyTimeline = [];
  for (let s = 0; s < secCount; s++) {
    const start = s * 20;
    const slice = norm.slice(start, start + 20);
    const avg = slice.length ? slice.reduce((a, b) => a + b, 0) / slice.length : 0;
    energyTimeline.push({ sec: s, energy: Math.round(avg * 100) });
  }
  const dropsSec = [];
  for (let s = 1; s < energyTimeline.length; s++) {
    const prev = energyTimeline[s - 1].energy;
    const cur = energyTimeline[s].energy;
    if (cur >= 30 && (cur - prev >= 15 || (prev > 0 && cur >= prev * 1.6))) {
      if (!dropsSec.length || s - dropsSec[dropsSec.length - 1] >= 2) dropsSec.push(s);
    }
  }
  let estimatedBpm = null;
  if (beatsSec.length >= 4) {
    const diffs = [];
    for (let i = 1; i < beatsSec.length; i++) {
      const d = beatsSec[i] - beatsSec[i - 1];
      if (d >= 0.25 && d <= 1.5) diffs.push(d);
    }
    if (diffs.length) {
      diffs.sort((a, b) => a - b);
      const med = diffs[Math.floor(diffs.length / 2)];
      estimatedBpm = Math.round(60 / med);
    }
  }

  return {
    file,
    mode,
    durationSec: +(totalSec || (energies.length * winMs) / 1000).toFixed(2),
    estimatedBpm,
    beatsCount: beatsSec.length,
    beatsSec,
    dropsSec,
    energyTimeline,
  };
}


export function detectSceneCuts(file, { threshold = 0.35, minGapSec = 0.5, maxSec } = {}) {
  if (!fs.existsSync(file)) throw new Error(`video file not found: ${file}`);
  const totalSec = (probeDur(file) || 0) / US;
  const args = ['-hide_banner', '-i', file];
  if (maxSec && maxSec > 0) args.push('-t', String(maxSec));
  args.push('-vf', `select='gt(scene,${threshold})',showinfo`, '-vsync', 'vfr', '-f', 'null', '-');
  const proc = spawnSync('ffmpeg', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const stderr = (proc.stderr || '') + (proc.stdout || '');
  const cutsSec = [];
  let last = -minGapSec;
  for (const line of stderr.split(/\r?\n/)) {
    const m = line.match(/pts_time:\s*([0-9.]+)/);
    if (m) {
      const t = parseFloat(m[1]);
      if (t - last >= minGapSec) {
        cutsSec.push(+t.toFixed(3));
        last = t;
      }
    }
  }
  const scenes = [];
  let start = 0;
  for (const t of cutsSec) {
    if (t > start + 0.05) scenes.push({ startSec: +start.toFixed(3), endSec: t, durSec: +(t - start).toFixed(3) });
    start = t;
  }
  const endBound = maxSec && maxSec > 0 ? Math.min(totalSec || maxSec, maxSec) : totalSec;
  if (endBound > start + 0.05) {
    scenes.push({ startSec: +start.toFixed(3), endSec: +endBound.toFixed(3), durSec: +(endBound - start).toFixed(3) });
  }
  return { file, threshold, totalDurationSec: +totalSec.toFixed(3), cutsCount: cutsSec.length, cutsSec, scenes };
}

export { listCameraMoves };

export const _us = US;
