import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Christmas photo frames. The photo is composited (with rounded clipping) into
// a canvas together with a holly-and-gold border, fairy lights and a hanging
// loop, then used as a single texture. Everything is drawn locally from the
// user's own image / the bundled CC0 samples — no network requests.
// ---------------------------------------------------------------------------
const P = 18;      // padding so the golden glow is not clipped
const B = 46;      // border thickness (wide enough for candy stripes on a TV)
const PW = 480;    // photo window
const PH = 360;
const W = PW + 2 * B + 2 * P;
const H = PH + 2 * B + 2 * P;

const GOLD = '#f4d68a';
const GOLD_DARK = '#a9762b';
const PINE = '#103c2c';
const BERRY = '#d3453b';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function holly(ctx, x, y, flipX = 1, flipY = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX * 1.3, flipY * 1.3);
  // two pointed leaves
  ctx.fillStyle = '#1d6b46';
  ctx.strokeStyle = '#3f9c68';
  ctx.lineWidth = 2;
  for (const a of [-0.55, 0.35]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(20, -16, 42, -6);
    ctx.quadraticCurveTo(24, 8, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // berries
  ctx.shadowColor = BERRY;
  ctx.shadowBlur = 10;
  for (const [bx, by] of [[8, 5], [18, 1], [13, 13]]) {
    ctx.fillStyle = BERRY;
    ctx.beginPath();
    ctx.arc(bx, by, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,210,.65)';
    ctx.beginPath();
    ctx.arc(bx - 2, by - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function snowflake(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.6);
    ctx.lineTo(-r * 0.22, -r * 0.8);
    ctx.moveTo(0, -r * 0.6);
    ctx.lineTo(r * 0.22, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

export function makeFrameTexture(img) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  const ox = P, oy = P, ow = PW + 2 * B, oh = PH + 2 * B;

  // soft golden halo + candy-cane striped outer board
  ctx.shadowColor = 'rgba(255,196,92,.55)';
  ctx.shadowBlur = 26;
  ctx.save();
  roundRect(ctx, ox, oy, ow, oh, 26);
  ctx.clip();
  ctx.fillStyle = '#f7efe0';
  ctx.fillRect(ox, oy, ow, oh);
  ctx.strokeStyle = '#b8302c';
  ctx.lineWidth = 13;
  for (let k = -oh; k < ow + oh; k += 30) {
    ctx.beginPath();
    ctx.moveTo(ox + k, oy);
    ctx.lineTo(ox + k + oh, oy + oh);
    ctx.stroke();
  }
  ctx.restore();
  ctx.shadowBlur = 0;

  // pine-green inset board, with two gold bevel lines
  const g = ctx.createLinearGradient(ox, oy, ox + ow, oy + oh);
  g.addColorStop(0, '#1b5b40');
  g.addColorStop(0.5, PINE);
  g.addColorStop(1, '#123f34');
  ctx.fillStyle = g;
  roundRect(ctx, ox + 13, oy + 13, ow - 26, oh - 26, 18);
  ctx.fill();
  const gold = ctx.createLinearGradient(ox, oy, ox + ow, oy + oh);
  gold.addColorStop(0, '#fff0be');
  gold.addColorStop(0.35, GOLD);
  gold.addColorStop(0.7, GOLD_DARK);
  gold.addColorStop(1, '#ffe9a8');
  ctx.strokeStyle = gold;
  ctx.lineWidth = 4;
  roundRect(ctx, ox + 4, oy + 4, ow - 8, oh - 8, 22);
  ctx.stroke();
  ctx.lineWidth = 3;
  roundRect(ctx, ox + 16, oy + 16, ow - 32, oh - 32, 16);
  ctx.stroke();

  // photo window, rounded and cover-cropped
  ctx.save();
  roundRect(ctx, P + B, P + B, PW, PH, 12);
  ctx.clip();
  const s = Math.max(PW / img.width, PH / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, P + B + (PW - dw) / 2, P + B + (PH - dh) / 2, dw, dh);
  // gentle vignette so the frame reads against the dark scene
  const vg = ctx.createRadialGradient(W / 2, H / 2, PH * 0.25, W / 2, H / 2, PH * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(P + B, P + B, PW, PH);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,231,168,.9)';
  ctx.lineWidth = 3;
  roundRect(ctx, P + B, P + B, PW, PH, 12);
  ctx.stroke();

  // holly sprigs on the four corners
  holly(ctx, ox + 12, oy + 12, 1, 1);
  holly(ctx, ox + ow - 12, oy + 12, -1, 1);
  holly(ctx, ox + 12, oy + oh - 12, 1, -1);
  holly(ctx, ox + ow - 12, oy + oh - 12, -1, -1);

  // little fairy lights along the top and bottom rails
  const bulbs = ['#ffd27a', '#e8534a', '#7fd8a0', '#fff2cf', '#ffd27a', '#e8534a', '#7fd8a0'];
  bulbs.forEach((col, i) => {
    const x = ox + 46 + (i * (ow - 92)) / (bulbs.length - 1);
    for (const y of [oy + 17, oy + oh - 17]) {
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });

  // hanging loop + ribbon at the top centre
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(W / 2, oy - 2, 11, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = BERRY;
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2, oy + 14);
    ctx.quadraticCurveTo(W / 2 + sgn * 40, oy + 2, W / 2 + sgn * 38, oy + 28);
    ctx.quadraticCurveTo(W / 2 + sgn * 16, oy + 24, W / 2, oy + 14);
    ctx.fill();
  }
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(W / 2, oy + 14, 8, 0, Math.PI * 2);
  ctx.fill();

  snowflake(ctx, ox + 23, H / 2, 13, 'rgba(255,228,160,.95)');
  snowflake(ctx, ox + ow - 23, H / 2, 13, 'rgba(255,228,160,.95)');

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, aspect: W / H };
}
