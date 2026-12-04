// 65 procedural virtual camera moves for CapCutDraft.addCameraMove()
// Every move generates safe keyframes within [startSec, endSec] relative to segment start,
// starting and ending cleanly on the clip's base framing (or smoothly transitioning) and
// clamping position offsets so no black canvas edge ever shows.

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function safePos(scale, fx, fy, dx, dy) {
  // In CapCut normalized coords (-1..1), a clip at scale S >= 1 can shift by at most (S - 1)
  // before revealing canvas edges.
  const maxShift = Math.max(0, scale - 1);
  const rawX = -(fx || 0) * (scale - 1) + dx;
  const rawY = -(fy || 0) * (scale - 1) + dy;
  return {
    x: +clamp(rawX, -maxShift, maxShift).toFixed(4),
    y: +clamp(rawY, -maxShift, maxShift).toFixed(4),
  };
}

function makePts(startSec, endSec, steps, fn) {
  const kfs = [];
  const dur = Math.max(0.05, endSec - startSec);
  for (let i = 0; i < steps.length; i++) {
    const tNorm = steps[i];
    const t = +(startSec + tNorm * dur).toFixed(4);
    const val = fn(tNorm, i, steps.length);
    if (val.scale != null) {
      kfs.push({ property: 'scale_x', timeSec: t, value: +val.scale.toFixed(4), easing: val.easing || 'ease-in-out' });
      kfs.push({ property: 'scale_y', timeSec: t, value: +val.scale.toFixed(4), easing: val.easing || 'ease-in-out' });
    }
    if (val.x != null) kfs.push({ property: 'position_x', timeSec: t, value: val.x, easing: val.easing || 'ease-in-out' });
    if (val.y != null) kfs.push({ property: 'position_y', timeSec: t, value: val.y, easing: val.easing || 'ease-in-out' });
    if (val.rot != null) kfs.push({ property: 'rotation', timeSec: t, value: +val.rot.toFixed(3), easing: val.easing || 'ease-in-out' });
  }
  return kfs;
}

const MOVES = {
  // === ZOOMS & PUSH/PULL (12) ===
  punch_in: {
    category: 'zoom',
    description: 'Quick punch-in to focus point, holds, returns smoothly',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.18 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.18, 0.82, 1], (t) => {
        if (t === 0 || t === 1) return { scale: 1, x: 0, y: 0, easing: 'ease-out' };
        return { scale: z, x: p.x, y: p.y, easing: 'ease-in-out' };
      });
    },
  },
  punch_out: {
    category: 'zoom',
    description: 'Starts punched in on focus point and snaps back to 1.0x',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.22 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.25, 1], (t) =>
        t < 0.5 ? { scale: z, x: p.x, y: p.y, easing: 'ease-out' } : { scale: 1, x: 0, y: 0, easing: 'ease-out' }
      );
    },
  },
  slow_push: {
    category: 'zoom',
    description: 'Gradual cinematic push-in toward focus point',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.14 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 1], (t) =>
        t === 0 ? { scale: 1, x: 0, y: 0, easing: 'linear' } : { scale: z, x: p.x, y: p.y, easing: 'ease-in-out' }
      );
    },
  },
  slow_pull: {
    category: 'zoom',
    description: 'Gradual cinematic pull-out from focus point',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.14 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 1], (t) =>
        t === 0 ? { scale: z, x: p.x, y: p.y, easing: 'ease-in-out' } : { scale: 1, x: 0, y: 0, easing: 'ease-in-out' }
      );
    },
  },
  fast_push: {
    category: 'zoom',
    description: 'Snappy exponential push-in',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.28 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.35, 1], (t) =>
        t === 0 ? { scale: 1, x: 0, y: 0, easing: 'ease-in' } : { scale: z, x: p.x, y: p.y, easing: 'ease-out' }
      );
    },
  },
  fast_pull: {
    category: 'zoom',
    description: 'Snappy pull-back reveal',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.28 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.35, 1], (t) =>
        t === 0 ? { scale: z, x: p.x, y: p.y, easing: 'ease-out' } : { scale: 1, x: 0, y: 0, easing: 'ease-out' }
      );
    },
  },
  crash_zoom: {
    category: 'zoom',
    description: 'High-energy crash zoom with slight overshoot',
    build: (s, e, inten, fx, fy) => {
      const zPeak = 1 + 0.42 * inten;
      const zHold = 1 + 0.30 * inten;
      const pPeak = safePos(zPeak, fx, fy, 0, 0);
      const pHold = safePos(zHold, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.16, 0.28, 0.85, 1], (t) => {
        if (t === 0 || t === 1) return { scale: 1, x: 0, y: 0, easing: 'ease-out' };
        if (t < 0.2) return { scale: zPeak, x: pPeak.x, y: pPeak.y, easing: 'ease-out' };
        return { scale: zHold, x: pHold.x, y: pHold.y, easing: 'ease-in-out' };
      });
    },
  },
  snap_zoom: {
    category: 'zoom',
    description: 'Ultra-fast snap zoom in and out',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.25 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.12, 0.88, 1], (t) =>
        t === 0 || t === 1 ? { scale: 1, x: 0, y: 0, easing: 'ease-out' } : { scale: z, x: p.x, y: p.y, easing: 'ease-out' }
      );
    },
  },
  step_zoom_in: {
    category: 'zoom',
    description: '3-step rhythmic zoom in on beats',
    build: (s, e, inten, fx, fy) => {
      const steps = [0, 0.3, 0.33, 0.63, 0.66, 1];
      const scales = [1, 1, 1 + 0.1 * inten, 1 + 0.1 * inten, 1 + 0.22 * inten, 1 + 0.22 * inten];
      return makePts(s, e, steps, (_, i) => {
        const z = scales[i];
        const p = safePos(z, fx, fy, 0, 0);
        return { scale: z, x: p.x, y: p.y, easing: 'ease-out' };
      });
    },
  },
  step_zoom_out: {
    category: 'zoom',
    description: '3-step rhythmic zoom out',
    build: (s, e, inten, fx, fy) => {
      const steps = [0, 0.3, 0.33, 0.63, 0.66, 1];
      const scales = [1 + 0.22 * inten, 1 + 0.22 * inten, 1 + 0.1 * inten, 1 + 0.1 * inten, 1, 1];
      return makePts(s, e, steps, (_, i) => {
        const z = scales[i];
        const p = safePos(z, fx, fy, 0, 0);
        return { scale: z, x: p.x, y: p.y, easing: 'ease-out' };
      });
    },
  },
  dolly_zoom_in: {
    category: 'zoom',
    description: 'Vertigo-style push with subtle tilt',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.26 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.5, 1], (t) => {
        if (t === 0) return { scale: 1, x: 0, y: 0, rot: 0, easing: 'ease-in-out' };
        if (t < 0.8) return { scale: z * 0.96, x: p.x * 0.7, y: p.y * 0.7, rot: 1.2 * inten, easing: 'ease-in-out' };
        return { scale: z, x: p.x, y: p.y, rot: 0, easing: 'ease-out' };
      });
    },
  },
  dolly_zoom_out: {
    category: 'zoom',
    description: 'Reverse dolly zoom pull-back',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.26 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.5, 1], (t) => {
        if (t === 0) return { scale: z, x: p.x, y: p.y, rot: 0, easing: 'ease-in-out' };
        if (t < 0.8) return { scale: 1 + 0.1 * inten, x: p.x * 0.4, y: p.y * 0.4, rot: -1.2 * inten, easing: 'ease-in-out' };
        return { scale: 1, x: 0, y: 0, rot: 0, easing: 'ease-out' };
      });
    },
  },

  // === DRIFTS & PANS (12) ===
  drift_left: { category: 'drift', description: 'Gentle pan left with safe zoom margin', build: (s, e, inten, fx, fy) => driftMove(s, e, inten, fx, fy, -1, 0) },
  drift_right: { category: 'drift', description: 'Gentle pan right with safe zoom margin', build: (s, e, inten, fx, fy) => driftMove(s, e, inten, fx, fy, 1, 0) },
  drift_up: { category: 'drift', description: 'Gentle tilt/drift up', build: (s, e, inten, fx, fy) => driftMove(s, e, inten, fx, fy, 0, 1) },
  drift_down: { category: 'drift', description: 'Gentle tilt/drift down', build: (s, e, inten, fx, fy) => driftMove(s, e, inten, fx, fy, 0, -1) },
  pan_left_to_right: { category: 'drift', description: 'Full smooth pan from left to right', build: (s, e, inten, fx, fy) => panMove(s, e, inten, fx, fy, -1, 0, 1, 0) },
  pan_right_to_left: { category: 'drift', description: 'Full smooth pan from right to left', build: (s, e, inten, fx, fy) => panMove(s, e, inten, fx, fy, 1, 0, -1, 0) },
  pan_top_to_bottom: { category: 'drift', description: 'Smooth vertical pan top to bottom', build: (s, e, inten, fx, fy) => panMove(s, e, inten, fx, fy, 0, 1, 0, -1) },
  pan_bottom_to_top: { category: 'drift', description: 'Smooth vertical pan bottom to top', build: (s, e, inten, fx, fy) => panMove(s, e, inten, fx, fy, 0, -1, 0, 1) },
  diagonal_ne: { category: 'drift', description: 'Diagonal drift toward top-right', build: (s, e, inten, fx, fy) => driftMove(s, e, inten, fx, fy, 0.8, 0.8) },
  diagonal_nw: { category: 'drift', description: 'Diagonal drift toward top-left', build: (s, e, inten, fx, fy) => driftMove(s, e, inten, fx, fy, -0.8, 0.8) },
  diagonal_se: { category: 'drift', description: 'Diagonal drift toward bottom-right', build: (s, e, inten, fx, fy) => driftMove(s, e, inten, fx, fy, 0.8, -0.8) },
  diagonal_sw: { category: 'drift', description: 'Diagonal drift toward bottom-left', build: (s, e, inten, fx, fy) => driftMove(s, e, inten, fx, fy, -0.8, -0.8) },

  // === HANDHELD & ORGANIC (10) ===
  handheld_subtle: { category: 'handheld', description: 'Natural subtle handheld camera breathing', build: (s, e, inten, fx, fy) => organicMove(s, e, inten, fx, fy, 0.015, 0.5, 6) },
  handheld_medium: { category: 'handheld', description: 'Noticeable documentary handheld motion', build: (s, e, inten, fx, fy) => organicMove(s, e, inten, fx, fy, 0.032, 1.1, 8) },
  handheld_walk: { category: 'handheld', description: 'Walking-pace rhythmic handheld bob', build: (s, e, inten, fx, fy) => organicMove(s, e, inten, fx, fy, 0.045, 1.5, 10) },
  breathing: {
    category: 'handheld',
    description: 'Slow rhythmic scale breathing',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.06 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.25, 0.5, 0.75, 1], (t) => {
        const up = Math.sin(t * Math.PI * 2) > 0;
        return up ? { scale: z, x: p.x, y: p.y, easing: 'ease-in-out' } : { scale: 1.01, x: 0, y: 0, easing: 'ease-in-out' };
      });
    },
  },
  float_figure8: { category: 'handheld', description: 'Smooth infinity/figure-8 floating camera', build: (s, e, inten, fx, fy) => figure8Move(s, e, inten, fx, fy, 0.03, 9) },
  gentle_sway: { category: 'handheld', description: 'Soft horizontal sway', build: (s, e, inten, fx, fy) => swayMove(s, e, inten, fx, fy, 0.03, 0.8, 5) },
  documentary_drift: { category: 'handheld', description: 'Doc-style slow zoom with micro-float', build: (s, e, inten, fx, fy) => organicMove(s, e, inten, fx, fy, 0.02, 0.4, 5) },
  pov_bob: { category: 'handheld', description: 'First-person POV vertical step bob', build: (s, e, inten, fx, fy) => swayMove(s, e, inten, fx, fy, 0.035, 0, 8, true) },
  cinema_float: { category: 'handheld', description: 'Ultra-smooth gimbal float', build: (s, e, inten, fx, fy) => figure8Move(s, e, inten, fx, fy, 0.018, 6) },
  micro_drift: { category: 'handheld', description: 'Barely-there drift to keep frame alive', build: (s, e, inten, fx, fy) => organicMove(s, e, inten, fx, fy, 0.01, 0.25, 5) },

  // === WHIPS, SLIDES & TRANSITIONS (10) ===
  whip_left: { category: 'whip', description: 'Fast whip-pan snap from right to center', build: (s, e, inten, fx, fy) => whipMove(s, e, inten, fx, fy, 1, 0) },
  whip_right: { category: 'whip', description: 'Fast whip-pan snap from left to center', build: (s, e, inten, fx, fy) => whipMove(s, e, inten, fx, fy, -1, 0) },
  whip_up: { category: 'whip', description: 'Fast vertical whip from bottom to center', build: (s, e, inten, fx, fy) => whipMove(s, e, inten, fx, fy, 0, -1) },
  whip_down: { category: 'whip', description: 'Fast vertical whip from top to center', build: (s, e, inten, fx, fy) => whipMove(s, e, inten, fx, fy, 0, 1) },
  slide_in_left: { category: 'whip', description: 'Smooth slide settle from left', build: (s, e, inten, fx, fy) => slideMove(s, e, inten, fx, fy, -1, 0) },
  slide_in_right: { category: 'whip', description: 'Smooth slide settle from right', build: (s, e, inten, fx, fy) => slideMove(s, e, inten, fx, fy, 1, 0) },
  slide_in_up: { category: 'whip', description: 'Smooth slide settle from top', build: (s, e, inten, fx, fy) => slideMove(s, e, inten, fx, fy, 0, 1) },
  slide_in_down: { category: 'whip', description: 'Smooth slide settle from bottom', build: (s, e, inten, fx, fy) => slideMove(s, e, inten, fx, fy, 0, -1) },
  drop_in: {
    category: 'whip',
    description: 'Drops in with scale overshoot and settles',
    build: (s, e, inten, fx, fy) => {
      const z0 = 1 + 0.35 * inten;
      const p0 = safePos(z0, fx, fy, 0, 0.08 * inten);
      return makePts(s, e, [0, 0.25, 0.45, 1], (t) => {
        if (t === 0) return { scale: z0, x: p0.x, y: p0.y, easing: 'ease-out' };
        if (t < 0.35) return { scale: 1.0, x: 0, y: -0.02 * inten, easing: 'ease-in-out' };
        return { scale: 1.0, x: 0, y: 0, easing: 'ease-out' };
      });
    },
  },
  rise_up: {
    category: 'whip',
    description: 'Rises smoothly from slightly zoomed bottom',
    build: (s, e, inten, fx, fy) => {
      const z0 = 1 + 0.18 * inten;
      const p0 = safePos(z0, fx, fy, 0, -0.08 * inten);
      return makePts(s, e, [0, 0.4, 1], (t) =>
        t === 0 ? { scale: z0, x: p0.x, y: p0.y, easing: 'ease-out' } : { scale: 1.0, x: 0, y: 0, easing: 'ease-out' }
      );
    },
  },

  // === SHAKES, BOUNCES & IMPACTS (12) ===
  bounce_in: { category: 'impact', description: 'Elastic bounce scale-in', build: (s, e, inten, fx, fy) => bounceMove(s, e, inten, fx, fy, true) },
  bounce_hit: { category: 'impact', description: 'Mid-clip beat bounce punch', build: (s, e, inten, fx, fy) => bounceMove(s, e, inten, fx, fy, false) },
  bounce_out: { category: 'impact', description: 'Elastic bounce exit zoom', build: (s, e, inten, fx, fy) => bounceOutMove(s, e, inten, fx, fy) },
  rumble: { category: 'impact', description: 'Low-frequency heavy camera rumble', build: (s, e, inten, fx, fy) => shakeMove(s, e, inten, fx, fy, 0.035, 1.8, 10) },
  quiver: { category: 'impact', description: 'High-frequency nervous quiver', build: (s, e, inten, fx, fy) => shakeMove(s, e, inten, fx, fy, 0.015, 0.8, 14) },
  micro_shake: { category: 'impact', description: 'Tight micro-shake for emphasis', build: (s, e, inten, fx, fy) => shakeMove(s, e, inten, fx, fy, 0.012, 0.5, 8) },
  bass_thump: {
    category: 'impact',
    description: 'Heavy bass drop scale + tilt punch',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.22 * inten;
      const p = safePos(z, fx, fy, 0, 0);
      return makePts(s, e, [0, 0.14, 0.35, 1], (t) => {
        if (t === 0 || t === 1) return { scale: 1, x: 0, y: 0, rot: 0, easing: 'ease-out' };
        if (t < 0.2) return { scale: z, x: p.x, y: p.y, rot: 2.2 * inten, easing: 'ease-out' };
        return { scale: 1 + 0.04 * inten, x: 0, y: 0, rot: -0.6 * inten, easing: 'ease-out' };
      });
    },
  },
  impact_jolt: { category: 'impact', description: 'Sudden single-hit impact jolt', build: (s, e, inten, fx, fy) => shakeMove(s, e, inten, fx, fy, 0.05, 3.0, 6) },
  glitch_twitch: { category: 'impact', description: 'Sharp erratic twitch frames', build: (s, e, inten, fx, fy) => shakeMove(s, e, inten, fx, fy, 0.04, 2.5, 9) },
  earthquake: { category: 'impact', description: 'Strong multi-axis earthquake shake', build: (s, e, inten, fx, fy) => shakeMove(s, e, inten, fx, fy, 0.06, 3.5, 12) },
  heartbeat_pulse: {
    category: 'impact',
    description: 'Double-beat lub-dub heartbeat zoom',
    build: (s, e, inten, fx, fy) => {
      const z1 = 1 + 0.14 * inten;
      const z2 = 1 + 0.10 * inten;
      return makePts(s, e, [0, 0.15, 0.3, 0.45, 0.65, 1], (t) => {
        if (t > 0.1 && t < 0.2) return { scale: z1, ...safePos(z1, fx, fy, 0, 0), easing: 'ease-out' };
        if (t > 0.4 && t < 0.5) return { scale: z2, ...safePos(z2, fx, fy, 0, 0), easing: 'ease-out' };
        return { scale: 1, x: 0, y: 0, easing: 'ease-in-out' };
      });
    },
  },
  recoil_back: {
    category: 'impact',
    description: 'Recoil kickback then forward settle',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.18 * inten;
      const p = safePos(z, fx, fy, 0, -0.05 * inten);
      return makePts(s, e, [0, 0.2, 0.6, 1], (t) =>
        t > 0.1 && t < 0.35 ? { scale: z, x: p.x, y: p.y, rot: -1.8 * inten, easing: 'ease-out' } : { scale: 1, x: 0, y: 0, rot: 0, easing: 'ease-out' }
      );
    },
  },

  // === ROTATIONS & TILTS (9) ===
  tilt_cw: { category: 'rotation', description: 'Smooth clockwise tilt with safe zoom', build: (s, e, inten, fx, fy) => rotMove(s, e, inten, fx, fy, 0, 4 * inten) },
  tilt_ccw: { category: 'rotation', description: 'Smooth counter-clockwise tilt with safe zoom', build: (s, e, inten, fx, fy) => rotMove(s, e, inten, fx, fy, 0, -4 * inten) },
  tilt_rock: {
    category: 'rotation',
    description: 'Gentle side-to-side rocking tilt',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.1 * inten;
      return makePts(s, e, [0, 0.25, 0.75, 1], (t) => {
        if (t === 0 || t === 1) return { scale: z, x: 0, y: 0, rot: 0, easing: 'ease-in-out' };
        return { scale: z, x: 0, y: 0, rot: (t < 0.5 ? 3 : -3) * inten, easing: 'ease-in-out' };
      });
    },
  },
  dutch_angle_in: { category: 'rotation', description: 'Dramatic Dutch angle tilt in', build: (s, e, inten, fx, fy) => rotMove(s, e, inten, fx, fy, 0, 7 * inten) },
  dutch_angle_out: { category: 'rotation', description: 'Settles from Dutch angle back to level', build: (s, e, inten, fx, fy) => rotMove(s, e, inten, fx, fy, 7 * inten, 0) },
  spin_cw_360: {
    category: 'rotation',
    description: 'Full 360° clockwise spin with zoom punch',
    build: (s, e, inten, fx, fy) =>
      makePts(s, e, [0, 0.5, 1], (t) => {
        if (t === 0) return { scale: 1, rot: 0, easing: 'ease-in' };
        if (t < 0.8) return { scale: 1 + 0.25 * inten, rot: 180, easing: 'linear' };
        return { scale: 1, rot: 360, easing: 'ease-out' };
      }),
  },
  spin_ccw_360: {
    category: 'rotation',
    description: 'Full 360° counter-clockwise spin with zoom punch',
    build: (s, e, inten, fx, fy) =>
      makePts(s, e, [0, 0.5, 1], (t) => {
        if (t === 0) return { scale: 1, rot: 0, easing: 'ease-in' };
        if (t < 0.8) return { scale: 1 + 0.25 * inten, rot: -180, easing: 'linear' };
        return { scale: 1, rot: -360, easing: 'ease-out' };
      }),
  },
  whirl_snap: {
    category: 'rotation',
    description: 'Quick 18° snap twist and return',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.22 * inten;
      return makePts(s, e, [0, 0.2, 0.8, 1], (t) =>
        t === 0 || t === 1 ? { scale: 1, rot: 0, easing: 'ease-out' } : { scale: z, rot: 12 * inten, easing: 'ease-in-out' }
      );
    },
  },
  pendulum_swing: {
    category: 'rotation',
    description: 'Smooth pendulum arc swing',
    build: (s, e, inten, fx, fy) => {
      const z = 1 + 0.12 * inten;
      return makePts(s, e, [0, 0.33, 0.66, 1], (t) => {
        if (t === 0 || t === 1) return { scale: z, x: 0, y: 0, rot: 0, easing: 'ease-in-out' };
        const dir = t < 0.5 ? 1 : -1;
        return { scale: z, x: 0.04 * inten * dir, y: 0, rot: 3.5 * inten * dir, easing: 'ease-in-out' };
      });
    },
  },
};

function driftMove(s, e, inten, fx, fy, dxDir, dyDir) {
  const z = 1 + 0.14 * inten;
  const shift = 0.08 * inten;
  const p1 = safePos(z, fx, fy, -dxDir * shift * 0.5, -dyDir * shift * 0.5);
  const p2 = safePos(z, fx, fy, dxDir * shift * 0.5, dyDir * shift * 0.5);
  return makePts(s, e, [0, 1], (t) =>
    t === 0 ? { scale: z, x: p1.x, y: p1.y, easing: 'ease-in-out' } : { scale: z, x: p2.x, y: p2.y, easing: 'ease-in-out' }
  );
}

function panMove(s, e, inten, fx, fy, x0, y0, x1, y1) {
  const z = 1 + 0.20 * inten;
  const shift = 0.14 * inten;
  const p1 = safePos(z, fx, fy, x0 * shift, y0 * shift);
  const p2 = safePos(z, fx, fy, x1 * shift, y1 * shift);
  return makePts(s, e, [0, 1], (t) =>
    t === 0 ? { scale: z, x: p1.x, y: p1.y, easing: 'ease-in-out' } : { scale: z, x: p2.x, y: p2.y, easing: 'ease-in-out' }
  );
}

function organicMove(s, e, inten, fx, fy, amp, rotAmp, count) {
  const z = 1 + 0.12 * inten;
  const steps = Array.from({ length: count }, (_, i) => i / (count - 1));
  return makePts(s, e, steps, (t, i) => {
    if (i === 0 || i === count - 1) return { scale: z, ...safePos(z, fx, fy, 0, 0), rot: 0, easing: 'ease-in-out' };
    const dx = Math.sin(i * 2.1) * amp * inten;
    const dy = Math.cos(i * 1.7) * amp * inten;
    const rot = Math.sin(i * 1.3) * rotAmp * inten;
    return { scale: z, ...safePos(z, fx, fy, dx, dy), rot, easing: 'ease-in-out' };
  });
}

function figure8Move(s, e, inten, fx, fy, amp, count) {
  const z = 1 + 0.12 * inten;
  const steps = Array.from({ length: count }, (_, i) => i / (count - 1));
  return makePts(s, e, steps, (t) => {
    const a = t * Math.PI * 2;
    const dx = Math.sin(a) * amp * inten;
    const dy = Math.sin(2 * a) * amp * 0.6 * inten;
    return { scale: z, ...safePos(z, fx, fy, dx, dy), easing: 'ease-in-out' };
  });
}

function swayMove(s, e, inten, fx, fy, amp, rotAmp, count, vertical = false) {
  const z = 1 + 0.12 * inten;
  const steps = Array.from({ length: count }, (_, i) => i / (count - 1));
  return makePts(s, e, steps, (t, i) => {
    if (i === 0 || i === count - 1) return { scale: z, ...safePos(z, fx, fy, 0, 0), rot: 0, easing: 'ease-in-out' };
    const sgn = i % 2 === 1 ? 1 : -1;
    const dx = vertical ? 0 : amp * inten * sgn;
    const dy = vertical ? amp * inten * sgn : 0;
    return { scale: z, ...safePos(z, fx, fy, dx, dy), rot: rotAmp * inten * sgn, easing: 'ease-in-out' };
  });
}

function whipMove(s, e, inten, fx, fy, dxDir, dyDir) {
  const z = 1 + 0.24 * inten;
  const p0 = safePos(z, fx, fy, dxDir * 0.2 * inten, dyDir * 0.2 * inten);
  return makePts(s, e, [0, 0.22, 0.35, 1], (t) => {
    if (t === 0) return { scale: z, x: p0.x, y: p0.y, easing: 'ease-out' };
    if (t < 0.3) return { scale: 1.02, x: -dxDir * 0.015 * inten, y: -dyDir * 0.015 * inten, easing: 'ease-in-out' };
    return { scale: 1, x: 0, y: 0, easing: 'ease-out' };
  });
}

function slideMove(s, e, inten, fx, fy, dxDir, dyDir) {
  const z = 1 + 0.18 * inten;
  const p0 = safePos(z, fx, fy, dxDir * 0.14 * inten, dyDir * 0.14 * inten);
  return makePts(s, e, [0, 0.45, 1], (t) =>
    t === 0 ? { scale: z, x: p0.x, y: p0.y, easing: 'ease-out' } : { scale: 1, x: 0, y: 0, easing: 'ease-out' }
  );
}

function bounceMove(s, e, inten, fx, fy, fromStart) {
  const z1 = 1 + 0.20 * inten;
  const z2 = 1 + 0.06 * inten;
  const p1 = safePos(z1, fx, fy, 0, 0);
  const p2 = safePos(z2, fx, fy, 0, 0);
  return makePts(s, e, [0, 0.2, 0.4, 0.65, 1], (t) => {
    if (fromStart && t === 0) return { scale: z1, x: p1.x, y: p1.y, easing: 'ease-out' };
    if (!fromStart && t > 0.15 && t < 0.3) return { scale: z1, x: p1.x, y: p1.y, easing: 'ease-out' };
    if (t > 0.35 && t < 0.5) return { scale: 0.98, x: 0, y: 0, easing: 'ease-in-out' };
    if (t > 0.6 && t < 0.75) return { scale: z2, x: p2.x, y: p2.y, easing: 'ease-in-out' };
    return { scale: 1, x: 0, y: 0, easing: 'ease-out' };
  });
}

function bounceOutMove(s, e, inten, fx, fy) {
  const z = 1 + 0.22 * inten;
  const p = safePos(z, fx, fy, 0, 0);
  return makePts(s, e, [0, 0.55, 0.75, 1], (t) => {
    if (t < 0.5) return { scale: 1, x: 0, y: 0, easing: 'ease-in-out' };
    if (t < 0.7) return { scale: 0.96, x: 0, y: 0, easing: 'ease-in' };
    if (t < 0.85) return { scale: z, x: p.x, y: p.y, easing: 'ease-out' };
    return { scale: 1, x: 0, y: 0, easing: 'ease-out' };
  });
}

function shakeMove(s, e, inten, fx, fy, amp, rotAmp, count) {
  const z = 1 + 0.16 * inten;
  const steps = Array.from({ length: count }, (_, i) => i / (count - 1));
  return makePts(s, e, steps, (t, i) => {
    if (i === 0 || i === count - 1) return { scale: 1, x: 0, y: 0, rot: 0, easing: 'linear' };
    const decay = 1 - t * 0.6;
    const dx = Math.sin(i * 3.7) * amp * inten * decay;
    const dy = Math.cos(i * 4.3) * amp * inten * decay;
    const rot = Math.sin(i * 2.9) * rotAmp * inten * decay;
    return { scale: z, ...safePos(z, fx, fy, dx, dy), rot, easing: 'linear' };
  });
}


function rotMove(s, e, inten, fx, fy, r0, r1) {
  const z = 1 + 0.14 * inten;
  const p = safePos(z, fx, fy, 0, 0);
  return makePts(s, e, [0, 1], (t) =>
    t === 0 ? { scale: z, x: p.x, y: p.y, rot: r0, easing: 'ease-in-out' } : { scale: z, x: p.x, y: p.y, rot: r1, easing: 'ease-in-out' }
  );
}

export function listCameraMoves(category) {
  return Object.entries(MOVES)
    .filter(([, m]) => !category || m.category === category)
    .map(([name, m]) => ({ name, category: m.category, description: m.description }));
}

export function buildCameraMoveKeyframes(moveName, { startSec = 0, endSec = 2, intensity = 1, focusX = 0, focusY = 0, baseScale = 1, baseX = 0, baseY = 0 } = {}) {
  const key = String(moveName || '').toLowerCase().trim();
  const move = MOVES[key];
  if (!move) {
    throw new Error(`Unknown camera move: ${moveName}. Use capcut_list_camera_moves to see all ${Object.keys(MOVES).length} presets.`);
  }
  const inten = clamp(Number(intensity) || 1, 0.1, 3.0);
  const bScale = Math.max(0.1, Number(baseScale) || 1);
  const bX = Number(baseX) || 0;
  const bY = Number(baseY) || 0;
  const rawKfs = move.build(startSec, endSec, inten, focusX, focusY);
  const scaleByTime = new Map();
  const adjusted = rawKfs.map(kf => {
    if (kf.property === 'scale_x' || kf.property === 'scale_y') {
      const s = +(kf.value * bScale).toFixed(4);
      scaleByTime.set(kf.timeSec, s);
      return { ...kf, value: s };
    }
    return { ...kf };
  });
  for (const kf of adjusted) {
    if (kf.property === 'position_x' || kf.property === 'position_y') {
      const s = scaleByTime.get(kf.timeSec) ?? bScale;
      const maxShift = Math.max(0, s - 1);
      const base = kf.property === 'position_x' ? bX : bY;
      kf.value = +clamp(base + kf.value, -maxShift, maxShift).toFixed(4);
    }
  }
  return {
    move: key,
    category: move.category,
    keyframes: adjusted,
  };
}
