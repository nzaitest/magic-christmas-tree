import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { t, applyI18n, toggleLang, getLang, themeName } from './i18n.js';
import { THEMES, getTheme } from './themes.js';
import { initAudio } from './audio.js';
import { createTopper } from './topper.js';
import { createScenery } from './scenery.js';
import { initAnalytics } from './analytics.js';
import { GESTURE_IDX, classifyGesture, GestureSmoother, PoseStepDetector } from './gestures.js?v=12';
import { makeFrameTexture } from './photoframes.js?v=11';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const CFG = {
  particleCount: window.innerWidth < 640 ? 6000 : 14000,
  treeHeight: 62,
  treeRadius: 26,
  lightCount: innerWidth < 640 ? 46 : 76,
  ornamentCount: innerWidth < 640 ? 18 : 30,
  snowCount: innerWidth < 640 ? 320 : 620,
};

const $ = (id) => document.getElementById(id);
const toastEl = $('toast');
let toastTimer = null;
function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), ms);
}
window.__mctToast = toast;

// ---------------------------------------------------------------------------
// Theme palette (interpolated for smooth switching)
// ---------------------------------------------------------------------------
function paletteFromTheme(th) {
  return {
    bg: new THREE.Color(th.bg),
    fog: new THREE.Color(th.fog),
    primary: new THREE.Color(th.primary),
    a1: new THREE.Color(th.accents[0]),
    a2: new THREE.Color(th.accents[1]),
    a3: new THREE.Color(th.accents[2]),
    star: new THREE.Color(th.star),
    starGold: new THREE.Color(th.starGold),
    snow: new THREE.Color(th.snow),
    bokeh: new THREE.Color(th.bokeh),
    lights: th.lights.map((c) => new THREE.Color(c)),
    ornaments: th.ornaments.map((c) => new THREE.Color(c)),
    gifts: th.gifts.map((c) => new THREE.Color(c)),
    bloom: th.bloom,
    exposure: th.exposure,
  };
}
function clonePal(p) {
  return {
    ...p,
    lights: p.lights.map((c) => c.clone()),
    ornaments: p.ornaments.map((c) => c.clone()),
    gifts: p.gifts.map((c) => c.clone()),
    bg: p.bg.clone(), fog: p.fog.clone(), primary: p.primary.clone(),
    a1: p.a1.clone(), a2: p.a2.clone(), a3: p.a3.clone(),
    star: p.star.clone(), starGold: p.starGold.clone(),
    snow: p.snow.clone(), bokeh: p.bokeh.clone(),
  };
}
function lerpPal(a, b, k) {
  const out = {
    bloom: a.bloom + (b.bloom - a.bloom) * k,
    exposure: a.exposure + (b.exposure - a.exposure) * k,
    lights: a.lights.map((c, i) => c.clone().lerp(b.lights[i], k)),
    ornaments: a.ornaments.map((c, i) => c.clone().lerp(b.ornaments[i], k)),
    gifts: a.gifts.map((c, i) => c.clone().lerp(b.gifts[i], k)),
  };
  for (const key of ['bg', 'fog', 'primary', 'a1', 'a2', 'a3', 'star', 'starGold', 'snow', 'bokeh']) {
    out[key] = a[key].clone().lerp(b[key], k);
  }
  return out;
}

function readStored(key, fallback, valid) {
  try { const v = localStorage.getItem(key); return valid.includes(v) ? v : fallback; }
  catch (e) { return fallback; }
}
let theme = getTheme(readStored('mct-theme', 'classic', THEMES.map((x) => x.id)));
let pal = paletteFromTheme(theme);
let palFrom = clonePal(pal), palTarget = clonePal(pal), palMix = 1;

// ---------------------------------------------------------------------------
// Scene / renderer / post-processing
// ---------------------------------------------------------------------------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = pal.exposure;

const scene = new THREE.Scene();
scene.background = pal.bg.clone();
scene.fog = new THREE.FogExp2(pal.fog.clone(), 0.0075);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 1000);
camera.position.set(0, 6, 165);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), pal.bloom, 0.4, 0.55);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// soft radial glow texture, reused by every light/snowflake/bokeh
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.16, 'rgba(255,255,255,.72)');
  g.addColorStop(0.42, 'rgba(255,255,255,.2)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();

function makeGlowSprite(color, size, opacity = 1) {
  const m = new THREE.SpriteMaterial({
    map: glowTex, color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, 1);
  return s;
}

// ---------------------------------------------------------------------------
// Background: stars, bokeh, snow + layered scenery
// ---------------------------------------------------------------------------
const scenery = createScenery({ scene, glowTex, pal });

const bgStars = (() => {
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = 220 + Math.random() * 380;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: pal.a3.clone().multiplyScalar(0.7), size: 1.1, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false });
  const p = new THREE.Points(g, m);
  scene.add(p);
  return p;
})();

const bokeh = [];
for (let i = 0; i < 24; i++) {
  const s = makeGlowSprite(pal.bokeh.clone(), 8 + Math.random() * 18, 0.035 + Math.random() * 0.07);
  s.position.set((Math.random() - 0.5) * 320, (Math.random() - 0.5) * 190, -60 - Math.random() * 160);
  s.userData = { baseY: s.position.y, phase: Math.random() * 10, speed: 0.15 + Math.random() * 0.3 };
  scene.add(s); bokeh.push(s);
}

const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(CFG.snowCount * 3);
const snowSpeed = new Float32Array(CFG.snowCount);
for (let i = 0; i < CFG.snowCount; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 320;
  snowPos[i * 3 + 1] = (Math.random() - 0.5) * 200;
  snowPos[i * 3 + 2] = -40 + Math.random() * 200;
  snowSpeed[i] = 3 + Math.random() * 7;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({
  map: glowTex, color: pal.snow.clone(), size: 2.1, sizeAttenuation: true,
  transparent: true, opacity: 0.62, depthWrite: false,
  blending: THREE.AdditiveBlending, fog: false,
});
const snow = new THREE.Points(snowGeo, snowMat);
scene.add(snow);

// ---------------------------------------------------------------------------
// Particle Christmas tree — layered branches via scalloped phyllotaxis
// ---------------------------------------------------------------------------
const treeGroup = new THREE.Group();
scene.add(treeGroup);

const COUNT = CFG.particleCount;
const treePos = new Float32Array(COUNT * 3);
const chaosPos = new Float32Array(COUNT * 3);
const colors = new Float32Array(COUNT * 3);
const sizes = new Float32Array(COUNT);
const shades = new Float32Array(COUNT);
const roles = new Uint8Array(COUNT);
const golden = Math.PI * (3 - Math.sqrt(5));
const LAYERS = 9;

function branchShape(t, angle, jitter = 0) {
  const phase = t * LAYERS * Math.PI * 2;
  const scallop = 1 + 0.11 * Math.sin(phase);
  const droop = -1.7 * (0.5 + 0.5 * Math.cos(phase)) * (1 - t * 0.45);
  const radius = CFG.treeRadius * Math.pow(1 - t, 0.78) * scallop * (0.86 + Math.random() * 0.18) + jitter;
  const y = -CFG.treeHeight / 2 + t * CFG.treeHeight + droop + (Math.random() - 0.5) * 0.9;
  return { radius, y, angle };
}

for (let i = 0; i < COUNT; i++) {
  const tt = i / COUNT;
  const idx = i * 3;
  const angle = i * golden;
  const s = branchShape(tt, angle, (Math.random() - 0.5) * 1.1);
  treePos[idx] = Math.cos(s.angle) * s.radius;
  treePos[idx + 1] = s.y;
  treePos[idx + 2] = Math.sin(s.angle) * s.radius;

  const u = Math.random(), v = Math.random();
  const th = 2 * Math.PI * u, ph = Math.acos(2 * v - 1);
  const rr = 45 + Math.random() * 95;
  chaosPos[idx] = rr * Math.sin(ph) * Math.cos(th);
  chaosPos[idx + 1] = rr * Math.cos(ph) * 0.75;
  chaosPos[idx + 2] = rr * Math.sin(ph) * Math.sin(th);

  const r = Math.random();
  roles[i] = r < 0.06 ? 3 : r < 0.14 ? 1 : r < 0.22 ? 2 : 0;
  shades[i] = 0.35 + Math.random() * 0.4;
  sizes[i] = 1.2 + Math.random() * 1.8;
}

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(treePos.slice(), 3));
geo.setAttribute('aChaos', new THREE.BufferAttribute(chaosPos, 3));
geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

const treeMat = new THREE.ShaderMaterial({
  uniforms: {
    uMorph: { value: 0 },
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(devicePixelRatio, 2) },
  },
  vertexShader: `
    attribute vec3 aChaos;
    attribute vec3 aColor;
    attribute float aSize;
    uniform float uMorph;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec3 vColor;
    void main() {
      vec3 p = mix(position, aChaos, uMorph);
      p.y += sin(uTime * 0.9 + position.y * 0.35) * 1.6 * (1.0 - uMorph);
      p.x += sin(uTime * 0.5 + position.y * 0.2) * 0.8 * uMorph;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = aSize * uPixelRatio * (300.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
      vColor = aColor;
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float d = length(uv);
      if (d > 0.5) discard;
      float a = smoothstep(0.5, 0.05, d);
      gl_FragColor = vec4(vColor, a);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const treePoints = new THREE.Points(geo, treeMat);
treeGroup.add(treePoints);

// trunk
const trunkMat = new THREE.MeshBasicMaterial({ color: 0x5a3a1a });
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.2, 14, 10), trunkMat);
trunk.position.y = -CFG.treeHeight / 2 - 5;
treeGroup.add(trunk);

// 3D Moravian / Bethlehem star + radiating "dome of light" strings
const topper = createTopper({
  glowTex, pal, treeGroup,
  treeHeight: CFG.treeHeight,
});

// twinkling fairy lights along a spiral
const lights = [];
const garlandPts = [];
for (let i = 0; i < CFG.lightCount; i++) {
  const tt = 0.04 + (i / CFG.lightCount) * 0.9;
  const angle = tt * Math.PI * 2 * 6.5;
  const s = branchShape(tt, angle, 1.2);
  const p = new THREE.Vector3(Math.cos(s.angle) * s.radius, s.y, Math.sin(s.angle) * s.radius);
  garlandPts.push(p);
  const sp = makeGlowSprite(pal.lights[i % 5].clone(), 5.0, 0.9);
  sp.position.copy(p);
  sp.userData = { phase: Math.random() * Math.PI * 2, speed: 1.4 + Math.random() * 2.2, role: i % 5 };
  treeGroup.add(sp); lights.push(sp);
}
const garlandMat = new THREE.LineBasicMaterial({
  color: pal.primary.clone(), transparent: true, opacity: 0.18,
  blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
});
const garland = new THREE.Line(new THREE.BufferGeometry().setFromPoints(garlandPts), garlandMat);
treeGroup.add(garland);

// hanging baubles
const ornaments = [];
const ballGeo = new THREE.SphereGeometry(1.15, 12, 10);
for (let i = 0; i < CFG.ornamentCount; i++) {
  const tt = 0.1 + (i / CFG.ornamentCount) * 0.82;
  const angle = i * 2.39996;
  const s = branchShape(tt, angle, 1.8);
  const mat = new THREE.MeshBasicMaterial({ color: pal.ornaments[i % 4].clone() });
  const ball = new THREE.Mesh(ballGeo, mat);
  ball.position.set(Math.cos(s.angle) * s.radius, s.y, Math.sin(s.angle) * s.radius);
  ball.userData = { role: i % 4, phase: Math.random() * 6 };
  treeGroup.add(ball); ornaments.push(ball);
  const cap = makeGlowSprite(mat.color.clone(), 3.0, 0.26);
  cap.position.copy(ball.position);
  ball.userData.cap = cap;
  treeGroup.add(cap);
}

// gift boxes under the tree
const gifts = [];
const ribbonMats = [];
for (let i = 0; i < 7; i++) {
  const w = 4 + Math.random() * 4, h = 3.5 + Math.random() * 3;
  const g = new THREE.Group();
  const boxMat = new THREE.MeshBasicMaterial({ color: pal.gifts[i % 3].clone() });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.85), boxMat);
  g.add(box);
  const ribbonMat = new THREE.MeshBasicMaterial({ color: pal.star.clone() });
  ribbonMats.push(ribbonMat);
  const rw = 0.45;
  g.add(new THREE.Mesh(new THREE.BoxGeometry(rw, h + 0.12, w * 0.85 + 0.12), ribbonMat));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, rw), ribbonMat));
  const a = (i / 7) * Math.PI * 2 + 0.3;
  const r = 12 + Math.random() * 12;
  g.position.set(Math.cos(a) * r, -CFG.treeHeight / 2 - h / 2 - 6, Math.sin(a) * r);
  g.rotation.y = Math.random() * Math.PI;
  treeGroup.add(g);
  gifts.push({ group: g, boxMat, role: i % 3 });
}

// soft pool of light on the snow
const groundMat = new THREE.MeshBasicMaterial({
  map: glowTex, color: pal.bokeh.clone(), transparent: true, opacity: 0.3,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -CFG.treeHeight / 2 - 10;
scene.add(ground);

// ---------------------------------------------------------------------------
// Apply a palette to every themed object
// ---------------------------------------------------------------------------
function applyPalette(p) {
  scene.background.copy(p.bg);
  scene.fog.color.copy(p.fog);
  renderer.toneMappingExposure = p.exposure;
  bloom.strength = p.bloom;

  const rc = [p.primary, p.a1, p.a2, p.a3];
  for (let i = 0; i < COUNT; i++) {
    const c = rc[roles[i]], k = i * 3, s = shades[i];
    colors[k] = c.r * s; colors[k + 1] = c.g * s; colors[k + 2] = c.b * s;
  }
  geo.attributes.aColor.needsUpdate = true;

  topper.applyPalette(p);
  scenery.applyPalette(p);
  bgStars.material.color.copy(p.a3).multiplyScalar(0.7);
  snowMat.color.copy(p.snow);
  bokeh.forEach((b) => b.material.color.copy(p.bokeh));
  groundMat.color.copy(p.bokeh);
  garlandMat.color.copy(p.primary);
  lights.forEach((l) => l.material.color.copy(p.lights[l.userData.role]));
  ornaments.forEach((o) => {
    o.material.color.copy(p.ornaments[o.userData.role]);
    o.userData.cap.material.color.copy(p.ornaments[o.userData.role]);
  });
  gifts.forEach((g) => g.boxMat.color.copy(p.gifts[g.role]));
  ribbonMats.forEach((m) => m.color.copy(p.star));
  const hex = p.primary.getHexString();
  document.documentElement.style.setProperty('--accent', '#' + hex);
  document.documentElement.style.setProperty('--accent-rgb',
    `${parseInt(hex.slice(0, 2), 16)},${parseInt(hex.slice(2, 4), 16)},${parseInt(hex.slice(4, 6), 16)}`);
  document.documentElement.style.setProperty('--text', '#' + p.a3.clone().lerp(new THREE.Color(0xffffff), 0.25).getHexString());
}
applyPalette(pal);

// ---------------------------------------------------------------------------
// Theme UI
// ---------------------------------------------------------------------------
const themeList = $('themeList');
THEMES.forEach((th) => {
  const b = document.createElement('button');
  b.className = 'theme-dot';
  b.dataset.theme = th.id;
  b.title = th.name.en;
  b.style.setProperty('--s1', th.swatch[0]);
  b.style.setProperty('--s2', th.swatch[1]);
  b.style.setProperty('--s3', th.swatch[2]);
  b.innerHTML = '<i></i>';
  b.addEventListener('click', () => setTheme(th.id));
  themeList.appendChild(b);
});

function updateThemeUI() {
  themeList.querySelectorAll('.theme-dot').forEach((el) => {
    el.classList.toggle('on', el.dataset.theme === theme.id);
    const th = getTheme(el.dataset.theme);
    el.title = themeName(th);
  });
  $('themeName').textContent = themeName(theme);
}
function setTheme(id, silent = false) {
  theme = getTheme(id);
  palFrom = clonePal(pal);
  palTarget = paletteFromTheme(theme);
  palMix = 0;
  try { localStorage.setItem('mct-theme', id); } catch (e) { /* ignore */ }
  updateThemeUI();
  if (!silent) toast(t('toastTheme', themeName(theme)));
}
updateThemeUI();
window.addEventListener('mct:langchange', updateThemeUI);

// ---------------------------------------------------------------------------
// Photo frames (local Blob URLs / bundled samples) — holly-and-gold Christmas
// frames drawn on a canvas by photoframes.js, always facing the camera.
// The group lives on the scene (not treeGroup): when the tree scatters, the
// frames spread ACROSS THE SCREEN instead of flying off with the particles.
// ---------------------------------------------------------------------------
const photoTextures = [];
const photoGroup = new THREE.Group();
scene.add(photoGroup);
let focusedIndex = -1;
const FRAME_W = 21;

// Screen-space scatter slots, recomputed on resize. z=40 puts the frames in
// front of the tree so they stay readable over the starry particle cloud.
function scatterPosition(i, n) {
  const z = 40 + (i % 3) * 5;
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - z);
  const halfW = halfH * camera.aspect;
  const a = i * 2.39996 + 0.55;
  const r = 0.62 + 0.30 * ((i % 4) / 3);
  return new THREE.Vector3(Math.cos(a) * r * halfW * 0.92, 6 + Math.sin(a) * r * halfH * 0.82, z);
}
function updateScatterPositions() {
  const n = photoGroup.children.length;
  photoGroup.children.forEach((f, i) => { f.userData.scatter = scatterPosition(i, n); });
}

function disposeFrames() {
  photoGroup.children.forEach((f) => {
    f.material.map?.dispose();
    f.material.dispose();
    f.geometry.dispose();
  });
  photoGroup.clear();
}

function placePhotos() {
  disposeFrames();
  const n = photoTextures.length;
  if (!n) { renderPhotoThumbs(); return; }
  photoTextures.forEach((p, i) => {
    const { texture, aspect } = makeFrameTexture(p.img);
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(FRAME_W, FRAME_W / aspect),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    );
    const tt = (i + 0.5) / n;
    frame.userData = {
      angle: i * 2.39996,
      radius: CFG.treeRadius * Math.pow(1 - tt, 0.72) + 8,
      y: -CFG.treeHeight / 2 + tt * CFG.treeHeight,
      phase: i * 1.7,
      scatter: scatterPosition(i, n),
    };
    photoGroup.add(frame);
  });
  renderPhotoThumbs();
}

// ---------------------------------------------------------------------------
// Built-in sample photos (CC0 / public domain, hosted with the site).
// A first-time visitor gets a tree full of memories without uploading a thing.
// ---------------------------------------------------------------------------
const DEMO_PHOTOS = [
  'assets/demo/01-christmas-coffee.jpg',
  'assets/demo/02-snowy-tree.jpg',
  'assets/demo/03-christmas-house.jpg',
  'assets/demo/04-winter-sunset-painting.jpg',
  'assets/demo/05-snowy-mountain.jpg',
  'assets/demo/06-snow-street.jpg',
];
let demoLoaded = false;
let demoCancelled = false;

function setDemoFlag(on) { $('demoFlag').classList.toggle('on', on); }

function clearDemoPhotos() {
  if (!demoLoaded) return;
  photoTextures.length = 0;
  demoLoaded = false;
  hideFocus();
  placePhotos();
  setDemoFlag(false);
}

function loadDemoPhotos() {
  return Promise.all(DEMO_PHOTOS.map((src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (demoCancelled) { resolve(); return; }
      photoTextures.push({ img, aspect: img.width / img.height, url: src });
      resolve();
    };
    img.onerror = resolve;
    img.src = src;
  }))).then(() => {
    if (demoCancelled || !photoTextures.length) return 0;
    demoLoaded = true;
    placePhotos();
    return photoTextures.length;
  });
}

function loadPhotos(files) {
  const imgs = Array.from(files).filter((f) => f.type.startsWith('image/'));
  if (!imgs.length) return;
  const hadDemo = demoLoaded;
  demoCancelled = true;          // a late sample image must not join user photos
  clearDemoPhotos();
  let loaded = 0;
  imgs.forEach((file) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      photoTextures.push({ img, aspect: img.width / img.height, url });
      loaded++;
      if (loaded === imgs.length) {
        placePhotos();
        toast(hadDemo ? t('toastDemoReplaced') : t('toastPhotosLoaded', photoTextures.length));
      }
    };
    img.src = url;
  });
}

// ---------------------------------------------------------------------------
// Video plane (local Blob URL)
// ---------------------------------------------------------------------------
let videoTexture = null, videoEl = null, videoPlane = null;
function loadVideo(file) {
  if (!file || !file.type.startsWith('video/')) return;
  if (videoEl) { videoEl.pause(); URL.revokeObjectURL(videoEl.src); }
  const url = URL.createObjectURL(file);
  videoEl = document.createElement('video');
  videoEl.src = url;
  videoEl.muted = true;
  videoEl.loop = true;
  videoEl.playsInline = true;
  videoEl.crossOrigin = 'anonymous';
  videoEl.play().then(() => toast(t('toastVideoLoaded'))).catch(() => toast(t('toastVideoPending')));
  videoTexture = new THREE.VideoTexture(videoEl);
  videoTexture.colorSpace = THREE.SRGBColorSpace;
  if (!videoPlane) {
    videoPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 18),
      new THREE.MeshBasicMaterial({ map: videoTexture, side: THREE.DoubleSide })
    );
    videoPlane.position.set(0, 0, 34);
    treeGroup.add(videoPlane);
  } else {
    videoPlane.material.map = videoTexture;
    videoPlane.material.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// State + interaction
// ---------------------------------------------------------------------------
let morphTarget = 0;
let rotation = 0;
const rotSpeed = 0.0016;

function setForm(formed) { morphTarget = formed ? 0 : 1; }
function toggleForm() { setForm(morphTarget === 0 ? false : true); }

// Photo carousel: one large framed photo in the middle, the rest as small
// tilted prints scattered around the edges. Clicking a print jumps to it.
// Browsing forward needs NO directional movement: a two-finger V sign is a
// one-shot "next", and an optional timer auto-advances every few seconds.
const AUTOPLAY_MS = 6000;
let autoplayOn = true;
let autoplayTimer = 0;
const THUMB_SLOTS = [
  [4, 16], [90, 16], [4, 38], [90, 38],
  [4, 60], [90, 60], [4, 78], [90, 78],
  [20, 9], [38, 9], [62, 9], [80, 9],
];
// Discrete pose-to-event conversion: point -> peace fires "next" once,
// peace -> point only re-arms. No return stroke, no direction to misread.
const step = new PoseStepDetector();

function markThumbs() {
  Array.from($('focusThumbs').children).forEach((el, i) => el.classList.toggle('on', i === focusedIndex));
}
function renderPhotoThumbs() {
  const box = $('focusThumbs');
  box.replaceChildren();
  photoTextures.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'photo-thumb';
    const [x, y] = THUMB_SLOTS[i % THUMB_SLOTS.length];
    b.style.left = `${x}%`;
    b.style.top = `${y}%`;
    b.style.setProperty('--tilt', `${((i % 5) - 2) * 2.4}deg`);
    const im = document.createElement('img');
    im.src = p.url;
    im.alt = '';
    b.appendChild(im);
    b.addEventListener('click', () => showFocus(i, i > focusedIndex ? 1 : -1));
    box.appendChild(b);
  });
  markThumbs();
}
function syncFrameVisibility() {
  photoGroup.children.forEach((f) => { f.visible = focusedIndex < 0; });
}
function showFocus(i, dir = 1) {
  if (!photoTextures.length) { toast(t('toastNeedPhotos')); return; }
  focusedIndex = (i + photoTextures.length) % photoTextures.length;
  syncFrameVisibility();
  const img = $('focusImg');
  img.src = photoTextures[focusedIndex].url;
  img.classList.remove('slide-next', 'slide-prev');
  void img.offsetWidth;                 // restart the slide-in animation
  img.classList.add(dir >= 0 ? 'slide-next' : 'slide-prev');
  toastEl.classList.remove('on');      // a greeting toast must never cover the photo
  setDemoFlag(demoLoaded);
  $('photoFocus').classList.add('on');
  $('photoFocus').setAttribute('aria-hidden', 'false');
  document.body.classList.add('focusing');
  markThumbs();
  step.reset();
  resetAutoplay();
}
function hideFocus() {
  $('photoFocus').classList.remove('on');
  $('photoFocus').setAttribute('aria-hidden', 'true');
  document.body.classList.remove('focusing');
  focusedIndex = -1;
  syncFrameVisibility();
  markThumbs();
  step.reset();
  clearTimeout(autoplayTimer);
}
function nextFocus() { if (focusedIndex >= 0) showFocus(focusedIndex + 1, 1); }
function prevFocus() { if (focusedIndex >= 0) showFocus(focusedIndex - 1, -1); }

// Auto-advance: on a TV you can just sit back and watch the memories go by.
// Every manual action restarts the timer so a photo is never skipped while
// someone is actually looking at it. Turning it off is a big on-screen button.
function resetAutoplay() {
  clearTimeout(autoplayTimer);
  if (!autoplayOn || focusedIndex < 0 || photoTextures.length < 2) return;
  autoplayTimer = setTimeout(() => nextFocus(), AUTOPLAY_MS);
}
function setAutoplay(on) {
  autoplayOn = on;
  const b = $('focusPlay');
  b.querySelector('[data-i18n]').setAttribute('data-i18n', on ? 'focusPause' : 'focusPlay');
  $('focusPlayIco').textContent = on ? '⏸' : '▶';
  applyI18n();
  b.setAttribute('aria-pressed', String(on));
  resetAutoplay();
}

let dragging = false, lastX = 0, lastY = 0, pitch = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  rotation += (e.clientX - lastX) * 0.005;
  pitch = Math.max(-0.5, Math.min(0.5, pitch + (e.clientY - lastY) * 0.003));
  lastX = e.clientX; lastY = e.clientY;
});
let zoomTarget = 165;
canvas.addEventListener('wheel', (e) => {
  zoomTarget = Math.max(80, Math.min(260, zoomTarget + e.deltaY * 0.08));
}, { passive: true });
canvas.addEventListener('click', () => {
  if (videoEl && !dragging) { videoEl.paused ? videoEl.play() : videoEl.pause(); }
});

$('photoInput').addEventListener('change', (e) => { loadPhotos(e.target.files); e.target.value = ''; });
$('videoInput').addEventListener('change', (e) => { loadVideo(e.target.files[0]); e.target.value = ''; });
$('formBtn').addEventListener('click', toggleForm);
// Every keyboard shortcut has an on-screen equivalent — no keyboard needed on a TV.
$('focusOpenBtn').addEventListener('click', () => showFocus(focusedIndex < 0 ? 0 : focusedIndex + 1));
function cycleTheme() {
  const i = THEMES.findIndex((x) => x.id === theme.id);
  setTheme(THEMES[(i + 1) % THEMES.length].id);
}
$('themeBtn').addEventListener('click', cycleTheme);
// Clean view: hide all chrome, but never trap the user — keep several ways out.
let cleanPeekTimer = 0;
function peekClean() {
  if (!document.body.classList.contains('clean')) return;
  document.body.classList.add('clean-peek');
  clearTimeout(cleanPeekTimer);
  cleanPeekTimer = setTimeout(() => {
    // keep the controls reachable while the pointer rests on them
    if (document.querySelector('.controls:hover, .top-actions:hover, .panel:hover, .clean-exit:hover')) {
      peekClean();
      return;
    }
    document.body.classList.remove('clean-peek');
  }, 2600);
}
function setClean(on) {
  document.body.classList.toggle('clean', on);
  clearTimeout(cleanPeekTimer);
  if (on) {
    togglePanel(false);
    hideFocus();
    toast(t('toastCleanOn'));
  } else {
    document.body.classList.remove('clean-peek');
  }
}
$('cleanBtn').addEventListener('click', () => setClean(!document.body.classList.contains('clean')));
$('cleanExit').addEventListener('click', () => setClean(false));
addEventListener('pointermove', peekClean, { passive: true });
addEventListener('pointerdown', peekClean, { passive: true });
canvas.addEventListener('dblclick', () => setClean(false));

// ---------------------------------------------------------------------------
// TV / big-screen mode — one tap to go fullscreen, start gestures, enlarge the
// whole UI and keep the screen awake. Designed for a TV with a webcam, where
// nobody wants to reach for a keyboard (KDE/Chromium kiosk startup: ?tv=1).
// ---------------------------------------------------------------------------
let tvOn = false;
let wakeLock = null;
let idleTimer = 0;

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch (e) { /* denied or unsupported: purely cosmetic, keep going */ }
}
function releaseWakeLock() {
  if (wakeLock) { try { wakeLock.release(); } catch (e) { /* ignore */ } wakeLock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && tvOn) requestWakeLock(); });

function setTvLabel() {
  $('tvBtnLabel').textContent = t(tvOn ? 'btnTvOff' : 'btnTvOn');
  $('tvBtn').querySelector('.btn-ico').textContent = tvOn ? '⛝' : '⛶';
}
window.addEventListener('mct:langchange', setTvLabel);

async function setTv(on, auto = false) {
  tvOn = on;
  zoomTarget = on ? 142 : 165; // fill a big screen a little more from the sofa
  document.body.classList.toggle('tv', on);
  $('tvBtn').classList.toggle('on', on);
  setTvLabel();
  if (on) {
    requestWakeLock();
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    } catch (e) {
      if (!auto) toast(t('toastFullscreenError'));
    }
    const camOk = cameraOn ? true : await toggleCamera();
    // Never claim gestures are on if the camera or the model actually failed.
    if (!camOk) toast(t('toastTvCameraError'), 7000);
    else if (!gestureEngine) toast(t('toastModelError'), 9000);
    else toast(t('toastTvOn'), 4200);
  } else {
    releaseWakeLock();
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) { /* ignore */ }
    toast(t('toastTvOff'));
  }
}
$('tvBtn').addEventListener('click', () => setTv(!tvOn));
document.addEventListener('fullscreenchange', () => {
  // Esc / F11 out of fullscreen also leaves TV mode, so the UI never gets stuck big.
  if (!document.fullscreenElement && tvOn) setTv(false);
});
addEventListener('pointermove', () => {
  if (!tvOn) return;
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add('idle'), 3000);
}, { passive: true });

// Photo viewer: clicking the photo advances, everything else offers a clear way out.
$('photoFocus').addEventListener('click', (e) => { if (e.target === $('photoFocus')) hideFocus(); });
$('focusImg').addEventListener('click', nextFocus);
$('focusClose').addEventListener('click', hideFocus);
$('focusExit').addEventListener('click', hideFocus);
$('focusPrev').addEventListener('click', prevFocus);
$('focusNext').addEventListener('click', nextFocus);
$('focusPlay').addEventListener('click', () => setAutoplay(!autoplayOn));

function togglePanel(force) {
  const p = $('settingsPanel');
  const on = force === undefined ? !p.classList.contains('on') : force;
  p.classList.toggle('on', on);
  p.setAttribute('aria-hidden', String(!on));
}
$('settingsBtn').addEventListener('click', () => togglePanel());
$('panelClose').addEventListener('click', () => togglePanel(false));
$('langBtn').addEventListener('click', () => toggleLang());

function setCameraLabel(on) {
  $('cameraBtnLabel').textContent = t(on ? 'btnCameraOff' : 'btnCameraOn');
  $('cameraBtn').querySelector('.btn-ico').textContent = on ? '◉' : '◎';
}
window.addEventListener('mct:langchange', () => setCameraLabel(cameraOn));

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { hideFocus(); togglePanel(false); setClean(false); }
  const k = e.key.toLowerCase();
  if (k === 't') setForm(true);
  if (k === 's') setForm(false);
  if (k === 'p' && photoTextures.length) showFocus(focusedIndex < 0 ? 0 : focusedIndex + 1);
  if (e.key === 'ArrowRight' && focusedIndex >= 0) nextFocus();
  if (e.key === 'ArrowLeft' && focusedIndex >= 0) prevFocus();
  if (k === 'h') setClean(!document.body.classList.contains('clean'));
  if (['1', '2', '3', '4'].includes(e.key)) setTheme(THEMES[Number(e.key) - 1].id);
  if (e.key === ' ') { e.preventDefault(); toggleForm(); }
});

// ---------------------------------------------------------------------------
// MediaPipe hand gesture (loaded on demand, local inference)
// ---------------------------------------------------------------------------
const VISION_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const HL_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let gestureEngine = null;   // { kind: 'hl', model, delegate }
let cameraOn = false;
let lastVideoTime = -1;
let inferErrors = 0, lastHandAt = 0, modelFailed = false;
const guideItems = document.querySelectorAll('.guide-item');
const smoother = new GestureSmoother();
const HUD_KEY = {
  fist: 'hudFist', open: 'hudPalm', point: 'hudPoint', peace: 'hudPeace',
};
const debugGestures = new URLSearchParams(location.search).get('debug') === '1';

function setGuideActive(index) {
  guideItems.forEach((el, i) => el.classList.toggle('active', i === index));
}
function rearmGesture() { smoother.reset(); }
// Any on-screen button neutralises the gesture state: after tapping "Back to
// tree" the very next fist must work without first making another pose.
document.addEventListener('pointerdown', (e) => {
  if (e.target && e.target.closest && e.target.closest('button, .btn, .photo-focus, .panel')) rearmGesture();
  // Someone is interacting with the viewer: give them a full interval on the
  // current photo instead of flipping it under their cursor.
  if (focusedIndex >= 0) resetAutoplay();
}, true);

async function initHand() {
  const { FilesetResolver, HandLandmarker } = await import(`${VISION_CDN}/vision_bundle.mjs`);
  const vision = await FilesetResolver.forVisionTasks(`${VISION_CDN}/wasm`);
  // One lightweight model, GPU first (as in the build that worked on the TV).
  // Lower-than-default confidence helps a small hand across the room get seen.
  for (const delegate of ['GPU', 'CPU']) {
    try {
      gestureEngine = {
        kind: 'hl', delegate,
        model: await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: HL_MODEL, delegate },
          runningMode: 'VIDEO', numHands: 1,
          minHandDetectionConfidence: 0.4,
          minHandPresenceConfidence: 0.4,
          minTrackingConfidence: 0.4,
        }),
      };
      modelFailed = false;
      return;
    } catch (e) { console.warn('HandLandmarker', delegate, 'unavailable', e); }
  }
  throw new Error('No MediaPipe hand model could be loaded');
}

async function toggleCamera() {
  if (cameraOn && !gestureEngine) {
    // Model failed earlier but the camera is live: retry without restarting it.
    toast(t('toastModelLoading'), 30000);
    try { await initHand(); toast(t('toastGestureOn')); }
    catch (e) { console.error(e); modelFailed = true; toast(t('toastModelError'), 8000); }
    setPipStatus({ current: 'none', votes: 0, needed: smoother.minVotes }, null);
    return true;
  }
  if (cameraOn) {
    const stream = $('cameraVideo').srcObject;
    if (stream) stream.getTracks().forEach((tr) => tr.stop());
    cameraOn = false;
    $('cameraPip').classList.remove('on');
    $('pipGesture').classList.remove('on');
    setCameraLabel(false);
    setGuideActive(-1);
    rearmGesture();
    setPipStatus({ current: 'none', votes: 0, needed: smoother.minVotes }, null);
    return true;
  }
  let stream = null;
  try {
    toast(t('toastGestureStarting'), 30000);
    // 640x480 on purpose. Asking for 720p made the TV box decode + infer so
    // slowly that gestures stopped responding altogether; MediaPipe's hand
    // model works fine at this size and palm-relative geometry is scale-free.
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false,
    });
    const v = $('cameraVideo');
    v.srcObject = stream;
    await v.play();
    cameraOn = true;
    lastVideoTime = -1;
    lastHandAt = performance.now();
    inferErrors = 0;
    $('cameraPip').classList.add('on');
    setCameraLabel(true);
    setPipStatus({ current: 'none', votes: 0, needed: smoother.minVotes }, null);
    toast(t('toastCameraReady'), 30000);
  } catch (err) {
    console.error(err);
    if (stream) stream.getTracks().forEach((tr) => tr.stop());
    toast(t('toastCameraError'), 5000);
    return false;
  }
  // The camera stays live even if the 8 MB model cannot be fetched. Showing the
  // preview plus a clear retry hint beats "nothing reacts at all".
  if (!gestureEngine) {
    try { await initHand(); toast(t('toastGestureOn')); }
    catch (err) { console.error(err); gestureEngine = null; modelFailed = true; toast(t('toastModelError'), 9000); }
  } else {
    toast(t('toastGestureOn'));
  }
  setPipStatus({ current: 'none', votes: 0, needed: smoother.minVotes }, null);
  return true;
}
$('cameraBtn').addEventListener('click', toggleCamera);

function applyGesture(g) {
  const inFocus = focusedIndex >= 0;
  // In clean view a gesture also brings the controls back — no keyboard needed.
  if (document.body.classList.contains('clean')) peekClean();
  if (g === 'fist') { if (inFocus) hideFocus(); setForm(true); }
  else if (g === 'open') { if (inFocus) hideFocus(); setForm(false); }
  else if (g === 'point') { if (!inFocus) showFocus(0); }
  // In the photo viewer the V sign means "next photo" (handled by the discrete
  // step detector below), so it must NOT also change the theme.
  else if (g === 'peace' && !inFocus) { cycleTheme(); }
  setHud(t(g === 'peace' && inFocus ? 'hudPeaceNext' : HUD_KEY[g]));
}

let hudTimer = 0;
function setHud(text) {
  const el = $('pipGesture');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => el.classList.remove('on'), 1800);
}
// Always-on feedback on the camera preview: users can see what the model reads
// before they blame "the gestures don't work". ?debug=1 adds raw numbers.
function setPipStatus(s, c) {
  const el = $('pipLabel');
  let txt;
  // Show the last CONFIRMED pose, not just the current vote, so the readout
  // does not flicker back to "waiting" between slow inference frames.
  const shown = s.current !== 'none' ? s.current : smoother.fired;
  if (shown !== 'none') {
    txt = t(HUD_KEY[shown]);
  } else if (cameraOn && modelFailed) {
    txt = t('hudModelError');
  } else if (cameraOn && !gestureEngine) {
    txt = t('hudLoading');
  } else if (cameraOn && performance.now() - lastHandAt > 4000) {
    // Never silently "not reacting": say what is actually missing.
    txt = t('hudNoHand');
  } else {
    txt = t('hudSearching');
  }
  if (debugGestures) {
    const raw = c && c.extended !== undefined
      ? `指${c.extended}/伸${c.indexReach.toFixed(2)}/x${c.palmX.toFixed(2)}/${c.gesture}`
      : 'no hand';
    txt += ` [${raw} · 票 ${s.votes}/${s.needed} · 步${step.steps}]`;
  }
  if (el.textContent !== txt) el.textContent = txt;
}
function feedGesture(g, detail) {
  const s = smoother.push(g);
  setGuideActive(g in GESTURE_IDX ? GESTURE_IDX[g] : -1);
  setPipStatus(s, detail);
  if (s.trigger) {
    applyGesture(s.trigger);
    // Only CONFIRMED pose changes count. point -> peace fires one "next";
    // peace -> point merely re-arms, so the physical return stroke of the
    // hand can never be read as a backwards / previous command.
    if (focusedIndex >= 0 && step.push(s.trigger) === 'next') {
      nextFocus();
      setGuideActive(GESTURE_IDX.peace);
      setHud(t('hudPeaceNext'));
    }
  }
  return s;
}
// Verification hooks: let the headless tests drive the exact same paths as the
// camera without being able to fake a real hand in front of a webcam.
window.__mctFeedGesture = feedGesture;
window.__mctDebug = () => ({
  morphTarget, morph, focusedIndex, cameraOn,
  autoplayOn, autoplayMs: AUTOPLAY_MS, steps: step.steps,
  engine: gestureEngine && gestureEngine.kind,
  delegate: gestureEngine && gestureEngine.delegate,
  fired: smoother.fired, inferErrors,
  photos: photoTextures.length,
  frames: photoGroup.children.length,
  framesVisible: photoGroup.children.filter((f) => f.visible).length,
  frameCanvases: photoGroup.children.filter((f) => f.material.map?.isCanvasTexture).length,
  frameNdc: photoGroup.children.map((f) => {
    const p = f.position.clone().project(camera);
    return [+p.x.toFixed(3), +p.y.toFixed(3)];
  }),
  frameScatterNdc: photoGroup.children.map((f) => {
    const p = f.userData.scatter.clone().project(camera);
    return [+p.x.toFixed(3), +p.y.toFixed(3)];
  }),
  thumbs: $('focusThumbs').children.length,
  noHandMs: cameraOn ? Math.round(performance.now() - lastHandAt) : -1,
});

// ---------------------------------------------------------------------------
// Animate
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
let morph = 0;
let renderTick = 0;
function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  const time = clock.elapsedTime;
  treeMat.uniforms.uTime.value = time;

  // smooth theme transition
  if (palMix < 1) {
    palMix = Math.min(1, palMix + rawDt * 1.3);
    const e = palMix * palMix * (3 - 2 * palMix);
    pal = lerpPal(palFrom, palTarget, e);
    applyPalette(pal);
  }

  morph += (morphTarget - morph) * Math.min(1, dt * 2.8);
  treeMat.uniforms.uMorph.value = morph;
  camera.position.z += (zoomTarget - camera.position.z) * Math.min(1, dt * 3);

  rotation += rotSpeed;
  treeGroup.rotation.y = rotation;
  treeGroup.rotation.x = pitch;

  // star topper + radiating light strings
  topper.update({ time, morph, rotation, pitch });
  scenery.update(time, dt, morph);

  // twinkling lights
  lights.forEach((l) => {
    const d = l.userData;
    l.material.opacity = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(time * d.speed + d.phase));
    l.scale.setScalar(4.6 + 0.7 * Math.sin(time * d.speed + d.phase));
    l.visible = morph < 0.9;
  });
  garland.visible = morph < 0.9;
  garlandMat.opacity = 0.18 * (1 - morph);
  ornaments.forEach((o) => {
    o.visible = morph < 0.7;
    o.userData.cap.visible = o.visible;
    const s = 1 + Math.sin(time * 1.3 + o.userData.phase) * 0.04;
    o.scale.setScalar(s);
  });
  gifts.forEach((g) => { g.group.visible = morph < 0.5; });
  ground.material.opacity = 0.3 * (1 - morph * 0.7);

  // falling snow
  const sp = snowGeo.attributes.position.array;
  for (let i = 0; i < CFG.snowCount; i++) {
    const k = i * 3;
    sp[k + 1] -= snowSpeed[i] * dt;
    sp[k] += Math.sin(time * 0.6 + i) * dt * 1.4;
    if (sp[k + 1] < -100) { sp[k + 1] = 100; sp[k] = (Math.random() - 0.5) * 320; }
  }
  snowGeo.attributes.position.needsUpdate = true;

  bokeh.forEach((b) => {
    b.position.y = b.userData.baseY + Math.sin(time * b.userData.speed + b.userData.phase) * 10;
  });

  // Photo frames: orbit the tree when gathered, spread across the screen when
  // scattered. They never disappear on scatter any more.
  photoGroup.children.forEach((f) => {
    const d = f.userData;
    const a = d.angle - rotation;
    f.position.set(Math.cos(a) * d.radius, d.y, Math.sin(a) * d.radius)
      .lerp(d.scatter, morph);
    f.position.y += Math.sin(time * 0.85 + d.phase) * 1.1;
    f.lookAt(camera.position);
    f.rotation.z += Math.sin(time * 0.5 + d.phase) * 0.025;
    f.scale.setScalar((1 + morph * 0.12) * (1 + Math.sin(time * 1.1 + d.phase) * 0.02));
    f.visible = focusedIndex < 0;   // the DOM carousel takes over when open
  });

  if (videoPlane) videoPlane.visible = morph > 0.05;

  // In the photo viewer the DOM carousel is the interactive surface. Halve the
  // (synchronous) inference calls there so taps on the big buttons stay snappy
  // on a slow TV box — discrete poses do not need 30 fps to be recognised.
  if (cameraOn && gestureEngine && (focusedIndex < 0 || renderTick % 2 === 0)) {
    const v = $('cameraVideo');
    if (v.currentTime !== lastVideoTime) {
      lastVideoTime = v.currentTime;
      try {
        const res = gestureEngine.model.detectForVideo(v, performance.now());
        const lm = res.landmarks && res.landmarks[0];
        const c = classifyGesture(lm);
        if (lm) lastHandAt = performance.now();
        inferErrors = 0;
        feedGesture(c.gesture, c);
      } catch (e) {
        inferErrors++;  // surfaced by ?debug=1, never swallowed silently
      }
    }
  }

  // The photo carousel covers most of the scene: keep the tree visible but
  // render it at 1/3 rate so DOM interaction stays snappy on a TV box.
  // Gesture inference above still runs (at half rate) while photos are open.
  renderTick++;
  if (focusedIndex < 0 || renderTick % 3 === 0) composer.render();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  updateScatterPositions();
});

// boot
document.body.classList.toggle('debug', debugGestures);
applyI18n();
initAudio();
initAnalytics();
setCameraLabel(false);
setTvLabel();
animate();
requestAnimationFrame(() => requestAnimationFrame(() => $('loading').classList.add('hide')));

// Greet a first-time visitor with an already-decorated tree.
loadDemoPhotos().then((n) => { if (n && !tvOn) toast(t('toastDemoReady'), 6000); });

// ?tv=1 lets a TV box launch Chromium straight into the show (kiosk mode).
// On a large desktop screen, offer the one-tap TV mode once per session.
if (new URLSearchParams(location.search).get('tv') === '1') {
  setTimeout(() => setTv(true, true), 900);
} else if (innerWidth >= 1500 && matchMedia('(pointer: fine)').matches) {
  try {
    if (!sessionStorage.getItem('mct-tv-hint')) {
      sessionStorage.setItem('mct-tv-hint', '1');
      setTimeout(() => toast(t('toastTvHint'), 5200), 8200);
    }
  } catch (e) { /* storage blocked: skip the hint */ }
}
