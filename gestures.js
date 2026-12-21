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
  const up = FINGERS.map(([tip, pip, mcp]) =>
    nd(tip, 0) > nd(pip, 0) * 1.10 && nd(tip, 0) > nd(mcp, 0) * 1.02);
  return {
    up,                                            // [index, middle, ring, pinky]
    extended: up.filter(Boolean).length,
    otherExtended: up.slice(1).filter(Boolean).length,
    pinchDist: nd(4, 8),                           // thumb tip -> index tip
  };
}

// Google's GestureRecognizer canned gestures. It is far more robust at TV
// distance than hand-tuned landmark thresholds, so its verdict wins when the
// score is decent; the geometry below covers pinch (not a canned category)
// and acts as a fallback when only HandLandmarker is available.
const MODEL_GESTURE = { Closed_Fist: 'fist', Open_Palm: 'open', Victory: 'peace' };

export function classifyGesture(lm, recognized) {
  const empty = { gesture: 'none', extended: 0, otherExtended: 0, pinchDist: 0, up: [] };
  if (!lm || lm.length < 21) return empty;
  const f = handFeatures(lm);
  const name = (recognized && recognized.name) || '';
  const score = (recognized && recognized.score) || 0;
  let gesture = 'none';

  // Pinch FIRST, with a fist guard. A closed fist also puts the thumb near the
  // index tip — the old code read that as "pinch" and re-opened the photo
  // viewer instead of gathering the tree. Require the OTHER fingers to be up.
  if (f.pinchDist < 0.45 && !f.up[0] && f.otherExtended >= 2) gesture = 'pinch';
  else if (score >= 0.5 && MODEL_GESTURE[name]) gesture = MODEL_GESTURE[name];
  else if (name === 'Closed_Fist' && f.extended <= 2) gesture = 'fist';
  else if (f.extended >= 3) gesture = 'open';
  else if (f.extended <= 1) gesture = 'fist';
  else if (f.up[0] && f.up[1] && !f.up[2] && !f.up[3]) gesture = 'peace';

  return { ...f, gesture, name, score };
}

// Majority vote over a short sliding window instead of "N identical frames in
// a row": a webcam several metres away flickers, and strict streaks made the
// whole thing feel dead. Edge-triggered so holding a pose fires only once;
// taking the hand out of frame for a few frames re-arms it immediately.
export class GestureSmoother {
  constructor({ windowSize = 7, minVotes = 4, releaseFrames = 3 } = {}) {
    this.windowSize = windowSize;
    this.minVotes = minVotes;
    this.releaseFrames = releaseFrames;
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
    if (this.noneRun >= this.releaseFrames) {
      // Hand really left the frame: re-arm AND drop the stale votes, otherwise
      // the leftover window can fire the old pose while nobody is gesturing.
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
    if (current !== 'none') this.fired = current;
    return { trigger, current, votes, needed: this.minVotes };
  }
}
