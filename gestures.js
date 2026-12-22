// ---------------------------------------------------------------------------
// Gesture classification + smoothing + discrete pose steps. Pure JS, no DOM /
// Three.js / MediaPipe imports, so it can be unit-tested with synthetic
// landmarks in Node.
// ---------------------------------------------------------------------------
export const GESTURE_IDX = { fist: 0, open: 1, point: 2, peace: 3 };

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
  // than its PIP. Two joints = far less noise than one ratio.
  const up = FINGERS.map(([tip, pip]) => nd(tip, 0) > nd(pip, 0) * 1.12);
  return {
    up,                                            // [index, middle, ring, pinky]
    extended: up.filter(Boolean).length,
    otherExtended: up.slice(1).filter(Boolean).length,
    pinchDist: nd(4, 8),                           // thumb tip -> index tip (debug only)
    // How far the index tip reaches out of the palm. In a closed fist the tip
    // is folded back next to the middle MCP (official fist.jpg: 0.42); a
    // pointing / pinching hand reaches well past 0.9.
    indexReach: nd(8, 9),
    // Palm centre in normalised image coords, surfaced by ?debug=1.
    palmX: (lm[0].x + lm[9].x) / 2,
    palmY: (lm[0].y + lm[9].y) / 2,
  };
}

// Pure geometry on the 21 landmarks. Distances are normalised to palm size, so
// a small hand several metres from a TV webcam behaves like a close one. This
// is deliberately the lightweight path that already worked on the real TV:
// no second classifier pass, no trained model verdict.
//
// Pinch was REMOVED: on the actual camera a pinch and a fist both read ~0.18
// thumb-to-index distance, so no threshold could separate them reliably. The
// photo viewer is now opened by a single pointing finger instead.
//
// Swipe was REMOVED too: a directional gesture always has a return stroke, and
// the return stroke is itself a movement in the opposite direction, so a
// "swipe left" followed by moving the hand back to the right was read as
// "swipe right" (previous photo). On a 1-2 fps TV box a whole swipe is only
// one or two frames, so displacement tracking is unreliable anyway.
// Photo browsing now uses DISCRETE poses (one finger / V sign), which have no
// return stroke: going from point to peace fires once, going back to point only
// re-arms. Plus an optional auto-advance timer.
export function classifyGesture(lm) {
  const empty = { gesture: 'none', extended: 0, otherExtended: 0, pinchDist: 0, indexReach: 0, palmX: 0.5, palmY: 0.5, up: [] };
  if (!lm || lm.length < 21) return empty;
  const f = handFeatures(lm);
  let gesture = 'none';

  // Single index finger out = "show photos". This is also the pose used while
  // swiping, so it stays recognisable during the whole horizontal movement.
  if (f.up[0] && !f.up[1] && !f.up[2] && !f.up[3]) gesture = 'point';
  else if (f.extended >= 3) gesture = 'open';
  else if (f.up[0] && f.up[1] && !f.up[2] && !f.up[3]) gesture = 'peace';
  else if (f.extended <= 1 && f.indexReach < 0.85) gesture = 'fist';

  return { ...f, gesture };
}

// 2 of the last 3 frames, then fire ONCE. Strict "3 identical frames in a row"
// is fine at 30 fps but on a 1-2 fps TV box a single noisy frame resets the
// streak forever. A short majority window tolerates that one flicker without
// slowing anything down. Taking the hand out of frame re-arms; tapping any UI
// button also re-arms (see app.js).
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

// A discrete "step" detector: turning the pose sequence into one-shot events
// with no return stroke. `next` fires ONCE when the pose changes away from the
// neutral pose into the active pose; returning to neutral only re-arms. Repeating
// the same small movement therefore keeps advancing in one direction forever,
// which is exactly what a directional swipe could never do.
export class PoseStepDetector {
  constructor({ neutral = 'point', active = 'peace' } = {}) {
    this.neutral = neutral;
    this.active = active;
    this.ready = true;
    this.steps = 0;
  }
  reset() { this.ready = true; }
  push(pose) {
    if (pose === this.neutral) { this.ready = true; return null; }
    if (pose === this.active && this.ready) {
      this.ready = false;
      this.steps++;
      return 'next';
    }
    return null;
  }
}
