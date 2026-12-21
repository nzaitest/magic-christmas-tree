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
    // How far the index tip reaches out of the palm. In a closed fist the tip
    // is folded back next to the middle MCP (small); when thumb and index form
    // a pinch the index is out in front (large). This is what actually tells a
    // pinch apart from a fist when both have a tiny pinchDist.
    indexReach: nd(8, 9),
  };
}

// Pure geometry on the 21 landmarks. Distances are normalised to palm size, so
// a small hand several metres from a TV webcam behaves like a close one. This
// is deliberately the lightweight path: no second classifier pass, no trained
// model verdict — on a low-fps living-room box that extra inference starved
// the whole gesture loop.
export function classifyGesture(lm) {
  const empty = { gesture: 'none', extended: 0, otherExtended: 0, pinchDist: 0, indexReach: 0, up: [] };
  if (!lm || lm.length < 21) return empty;
  const f = handFeatures(lm);
  let gesture = 'none';

  // Pinch FIRST. Real-TV screenshots: thumb/index apart = 捏1.12/指1,
  // pinched = 捏0.18/指1. An official closed fist = 捏0.17/指0/伸0.42 — so
  // pinchDist alone CANNOT separate a pinch from a fist (0.18 vs 0.17). What
  // does separate them: the fist has all four fingers folded (指0) and the
  // index tip folded back into the palm (伸0.42), while a real pinch keeps at
  // least one finger out (指1) or the index reaches forward (伸>0.7).
  // The old guard (!up[0] && otherExtended >= 2) rejected BOTH of those, so
  // every pinch fell through to `extended <= 1` = fist = "Gather".
  const pinchShape = f.extended >= 1 || f.indexReach > 0.7;
  if (f.pinchDist < 0.6 && pinchShape) gesture = 'pinch';
  else if (f.extended >= 3) gesture = 'open';
  else if (f.extended <= 1) gesture = 'fist';
  else if (f.up[0] && f.up[1] && !f.up[2] && !f.up[3]) gesture = 'peace';

  return { ...f, gesture };
}

// 2 of the last 3 frames, then fire ONCE. Strict "3 identical frames in a row"
// is fine at 30 fps but on a 1-2 fps TV box a single noisy frame resets the
// streak forever, so a dynamic gesture (thumb/index closing) never confirms and
// the HUD keeps showing the previously accepted pose. A short majority window
// tolerates that one flicker without slowing anything down. Taking the hand out
// of frame re-arms; tapping any UI button also re-arms (see app.js).
export class GestureSmoother {
  constructor({ windowSize = 3, minVotes = 2 } = {}) {
    this.windowSize = windowSize;
    this.minVotes = minVotes;
    this.reset();
  }
  reset() {
    this.samples = [];
    this.fired = 'none';
    this.noneRun = 0;
  }
  push(g) {
    this.samples.push(g);
    if (this.samples.length > this.windowSize) this.samples.shift();
    this.noneRun = g === 'none' ? this.noneRun + 1 : 0;
    if (this.noneRun >= this.windowSize) {
      this.fired = 'none';
      this.samples = [];
      return { trigger: null, current: 'none', votes: 0, needed: this.minVotes };
    }

    const counts = Object.create(null);
    let best = 'none', votes = 0;
    for (const s of this.samples) {
      if (s === 'none') continue;
      counts[s] = (counts[s] || 0) + 1;
      if (counts[s] > votes) { votes = counts[s]; best = s; }
    }
    const current = votes >= this.minVotes ? best : 'none';
    const trigger = current !== 'none' && current !== this.fired ? current : null;
    if (current !== 'none') {
      this.fired = current;
      this.samples = [];   // old votes must not swamp the next pose
    }
    return { trigger, current, votes, needed: this.minVotes };
  }
}
