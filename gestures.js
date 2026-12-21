// ---------------------------------------------------------------------------
// Gesture classification + smoothing. Pure JS, no DOM / Three.js / MediaPipe
// imports, so it can be unit-tested with synthetic landmarks in Node.
// ---------------------------------------------------------------------------
export const GESTURE_IDX = { fist: 0, open: 1, pinch: 2, peace: 3 };

function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

// MediaPipe hand landmark indices: 0 wrist, 4 thumb tip, 8 index tip,
// 9 middle MCP, 5/6 index MCP/PIP, 12/10 middle tip/PIP, etc.
const FINGERS = [[8, 6, 5], [12, 10, 9], [16, 14, 13], [20, 18, 17]];

export function handFeatures(lm) {
  const palm = dist3(lm[0], lm[9]) || 0.001;
  const nd = (a, b) => dist3(lm[a], lm[b]) / palm;
  // A finger counts as extended when its tip is clearly further from the wrist
  // than both the PIP and the MCP. Two joints = far less noise than one ratio.
  const up = FINGERS.map(([tip, pip]) => nd(tip, 0) > nd(pip, 0) * 1.12);
  return {
    up,                                            // [index, middle, ring, pinky]
    extended: up.filter(Boolean).length,
    otherExtended: up.slice(1).filter(Boolean).length,
    pinchDist: nd(4, 8),                           // thumb tip -> index tip
  };
}

// Pure geometry on the 21 landmarks. Distances are normalised to palm size, so
// a small hand several metres from a TV webcam behaves like a close one. This
// is deliberately the lightweight path: no second classifier pass, no trained
// model verdict — on a low-fps living-room box that extra inference starved
// the whole gesture loop.
export function classifyGesture(lm) {
  const empty = { gesture: 'none', extended: 0, otherExtended: 0, pinchDist: 0, up: [] };
  if (!lm || lm.length < 21) return empty;
  const f = handFeatures(lm);
  let gesture = 'none';

  // Pinch FIRST, with a fist guard. A closed fist also puts the thumb near the
  // index tip — the old code read that as "pinch" and re-opened the photo
  // viewer instead of gathering the tree. Require the OTHER fingers to be up.
  if (f.pinchDist < 0.45 && !f.up[0] && f.otherExtended >= 2) gesture = 'pinch';
  else if (f.extended >= 3) gesture = 'open';
  else if (f.extended <= 1) gesture = 'fist';
  else if (f.up[0] && f.up[1] && !f.up[2] && !f.up[3]) gesture = 'peace';

  return { ...f, gesture };
}

// Three matching frames in a row, then fire ONCE. This is the simple,
// predictable behaviour that worked on the real TV: at even 2 fps of inference
// a held pose confirms in ~1.5 s. A hand leaving the frame for three frames
// re-arms the next pose; tapping any UI button also re-arms (see app.js).
export class GestureSmoother {
  constructor({ stableFrames = 3 } = {}) {
    this.stableFrames = stableFrames;
    this.reset();
  }
  reset() {
    this.seen = 'none';
    this.frames = 0;
    this.fired = 'none';
  }
  push(g) {
    if (g === this.seen) this.frames++;
    else { this.seen = g; this.frames = 1; }
    if (g === 'none' && this.frames >= this.stableFrames) this.fired = 'none';
    const current = this.frames >= this.stableFrames && this.seen !== 'none' ? this.seen : 'none';
    const trigger = current !== 'none' && current !== this.fired ? current : null;
    if (current !== 'none') this.fired = current;
    return {
      trigger, current,
      votes: Math.min(this.frames, this.stableFrames), needed: this.stableFrames,
    };
  }
}
