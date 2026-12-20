import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
const CFG = {
  particleCount: window.innerWidth < 640 ? 6000 : 14000,
  treeHeight: 62,
  treeRadius: 26,
  gold: 0xd4af5f,
  bloomStrength: 0.45,
  bloomRadius: 0.4,
  bloomThreshold: 0.55,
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

// ---------------------------------------------------------------------------
// Scene / renderer / post-processing
// ---------------------------------------------------------------------------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05070f, 0.0075);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 1000);
camera.position.set(0, 6, 165);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), CFG.bloomStrength, CFG.bloomRadius, CFG.bloomThreshold);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------------------
// Background stars
// ---------------------------------------------------------------------------
(function addStars() {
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
  const m = new THREE.PointsMaterial({ color: 0x9fb0d8, size: 1.1, sizeAttenuation: false, transparent: true, opacity: 0.7 });
  scene.add(new THREE.Points(g, m));
})();

// ---------------------------------------------------------------------------
// Particle Christmas tree (phyllotaxis / golden angle)
// ---------------------------------------------------------------------------
const treeGroup = new THREE.Group();
scene.add(treeGroup);

const COUNT = CFG.particleCount;
const treePos = new Float32Array(COUNT * 3);
const chaosPos = new Float32Array(COUNT * 3);
const colors = new Float32Array(COUNT * 3);
const sizes = new Float32Array(COUNT);
const Gold = new THREE.Color(CFG.gold);
const Red = new THREE.Color(0xc0392b);
const Green = new THREE.Color(0x2e8b57);
const White = new THREE.Color(0xfff3cf);

const golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < COUNT; i++) {
  const t = i / COUNT;
  const idx = i * 3;
  // tree: cone via phyllotaxis
  const angle = i * golden;
  const radius = CFG.treeRadius * Math.pow(1 - t, 0.72);
  const y = -CFG.treeHeight / 2 + t * CFG.treeHeight;
  const jitter = (Math.random() - 0.5) * 1.4;
  treePos[idx] = Math.cos(angle) * radius + jitter;
  treePos[idx + 1] = y + (Math.random() - 0.5) * 0.8;
  treePos[idx + 2] = Math.sin(angle) * radius + jitter;

  // chaos: spherical nebula
  const u = Math.random(), v = Math.random();
  const th = 2 * Math.PI * u, ph = Math.acos(2 * v - 1);
  const rr = 45 + Math.random() * 95;
  chaosPos[idx] = rr * Math.sin(ph) * Math.cos(th);
  chaosPos[idx + 1] = rr * Math.cos(ph) * 0.75;
  chaosPos[idx + 2] = rr * Math.sin(ph) * Math.sin(th);

  // colors: mostly gold, some red/green ornaments, few white sparkles
  const r = Math.random();
  let c = Gold;
  if (r < 0.06) c = White;
  else if (r < 0.14) c = Red;
  else if (r < 0.22) c = Green;
  const shade = 0.35 + Math.random() * 0.4;
  colors[idx] = c.r * shade;
  colors[idx + 1] = c.g * shade;
  colors[idx + 2] = c.b * shade;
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
(function addTrunk() {
  const g = new THREE.CylinderGeometry(1.6, 3.2, 14, 10);
  const m = new THREE.MeshBasicMaterial({ color: 0x5a3a1a });
  const trunk = new THREE.Mesh(g, m);
  trunk.position.y = -CFG.treeHeight / 2 - 5;
  treeGroup.add(trunk);
})();

// star on top
let star;
(function addStar() {
  const g = new THREE.OctahedronGeometry(3.2, 0);
  const m = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  star = new THREE.Mesh(g, m);
  star.position.y = CFG.treeHeight / 2 + 3;
  treeGroup.add(star);
})();

// ---------------------------------------------------------------------------
// Photo planes (local Blob URLs)
// ---------------------------------------------------------------------------
const photoTextures = []; // { texture, aspect }
const photoGroup = new THREE.Group();
treeGroup.add(photoGroup);
let focusedIndex = -1;

function buildPhotoFrame(texture, aspect) {
  const w = 16, h = w / aspect;
  const frame = new THREE.Group();
  const borderMat = new THREE.MeshBasicMaterial({ color: 0xd4af5f, side: THREE.DoubleSide });
  const border = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.6, h + 1.6), borderMat);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  pic.position.z = 0.1;
  frame.add(border, pic);
  return frame;
}

function placePhotos() {
  photoGroup.clear();
  const n = photoTextures.length;
  if (!n) return;
  photoTextures.forEach((p, i) => {
    const frame = buildPhotoFrame(p.texture, p.aspect);
    const t = (i + 0.5) / n;
    const angle = i * 2.39996;
    const radius = CFG.treeRadius * Math.pow(1 - t, 0.72) + 6;
    const y = -CFG.treeHeight / 2 + t * CFG.treeHeight;
    frame.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    frame.rotation.y = -angle;
    frame.userData = { tree: frame.position.clone(), chaos: new THREE.Vector3(...chaosPos[(i * 3) % (COUNT * 3)]), phase: i };
    photoGroup.add(frame);
  });
}

function loadPhotos(files) {
  let loaded = 0;
  Array.from(files).forEach((file) => {
    if (!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const texture = new THREE.Texture(img);
      texture.needsUpdate = true;
      texture.colorSpace = THREE.SRGBColorSpace;
      photoTextures.push({ texture, aspect: img.width / img.height, url });
      loaded++;
      if (loaded === Math.min(files.length, Array.from(files).filter(f => f.type.startsWith('image/')).length)) {
        placePhotos();
        toast(`已挂上 ${photoTextures.length} 张回忆 ✨`);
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
  if (!file.type.startsWith('video/')) return;
  if (videoEl) { videoEl.pause(); URL.revokeObjectURL(videoEl.src); }
  const url = URL.createObjectURL(file);
  videoEl = document.createElement('video');
  videoEl.src = url;
  videoEl.muted = true;
  videoEl.loop = true;
  videoEl.playsInline = true;
  videoEl.crossOrigin = 'anonymous';
  videoEl.play().then(() => toast('视频已放上树，点一下可暂停/播放')).catch(() => toast('视频已载入，点一下画面播放'));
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
let morphTarget = 0;   // 0 = formed tree, 1 = chaos
let rotation = 0;
let rotSpeed = 0.0016;

function setForm(formed) { morphTarget = formed ? 0 : 1; }
function toggleForm() { setForm(morphTarget === 0 ? false : true); }

function showFocus(i) {
  if (!photoTextures.length) { toast('先上传几张照片吧'); return; }
  focusedIndex = (i + photoTextures.length) % photoTextures.length;
  $('focusImg').src = photoTextures[focusedIndex].url;
  $('photoFocus').classList.add('on');
  $('photoFocus').setAttribute('aria-hidden', 'false');
}
function hideFocus() {
  $('photoFocus').classList.remove('on');
  $('photoFocus').setAttribute('aria-hidden', 'true');
  focusedIndex = -1;
}
function nextFocus() { if (focusedIndex >= 0) showFocus(focusedIndex + 1); }

// camera orbit by drag
let dragging = false, lastX = 0, lastY = 0, pitch = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  rotation += (e.clientX - lastX) * 0.005;
  pitch = Math.max(-0.5, Math.min(0.5, pitch + (e.clientY - lastY) * 0.003));
  lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener('wheel', (e) => {
  camera.position.z = Math.max(80, Math.min(260, camera.position.z + e.deltaY * 0.08));
}, { passive: true });

// tap video plane to pause/play
canvas.addEventListener('click', () => {
  if (videoEl && !dragging) { videoEl.paused ? videoEl.play() : videoEl.pause(); }
});

$('photoInput').addEventListener('change', (e) => { loadPhotos(e.target.files); e.target.value = ''; });
$('videoInput').addEventListener('change', (e) => { loadVideo(e.target.files[0]); e.target.value = ''; });
$('formBtn').addEventListener('click', toggleForm);
$('cleanBtn').addEventListener('click', () => document.body.classList.toggle('clean'));
$('photoFocus').addEventListener('click', nextFocus);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hideFocus();
  if (e.key.toLowerCase() === 't') setForm(true);
  if (e.key.toLowerCase() === 's') setForm(false);
  if (e.key.toLowerCase() === 'p' && photoTextures.length) showFocus(focusedIndex < 0 ? 0 : focusedIndex + 1);
  if (e.key.toLowerCase() === 'h') document.body.classList.toggle('clean');
  if (e.key === ' ') { e.preventDefault(); toggleForm(); }
});

// ---------------------------------------------------------------------------
// MediaPipe hand gesture (loaded on demand, local inference)
// ---------------------------------------------------------------------------
let handLandmarker = null;
let cameraOn = false;
let lastVideoTime = -1;
let gestureCooldown = 0;
const guideItems = document.querySelectorAll('.guide-item');

function setGuideActive(index) {
  guideItems.forEach((el, i) => el.classList.toggle('active', i === index));
}

async function initHand() {
  const { FilesetResolver, HandLandmarker } = await import(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'
  );
  const vision = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
  );
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
      delegate: 'GPU',
    },
    runningMode: 'VIDEO',
    numHands: 1,
  });
}

async function toggleCamera() {
  if (cameraOn) {
    const stream = $('cameraVideo').srcObject;
    if (stream) stream.getTracks().forEach(t => t.stop());
    cameraOn = false;
    $('cameraPip').classList.remove('on');
    $('cameraBtn').innerHTML = '<span class="btn-ico">◎</span> 开启手势';
    setGuideActive(-1);
    return;
  }
  try {
    toast('正在启动手势识别…');
    if (!handLandmarker) await initHand();
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false });
    const v = $('cameraVideo');
    v.srcObject = stream;
    await v.play();
    cameraOn = true;
    $('cameraPip').classList.add('on');
    $('cameraBtn').innerHTML = '<span class="btn-ico">◉</span> 关闭手势';
    toast('手势已开启：握拳聚拢 / 张手散开 / 捏合看照片');
  } catch (err) {
    console.error(err);
    toast('无法开启摄像头：请允许权限并用 HTTPS 或 localhost 打开');
  }
}
$('cameraBtn').addEventListener('click', toggleCamera);

// Landmark helpers
function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}
function classifyGesture(lm) {
  const wrist = lm[0];
  const palmSize = dist3(lm[0], lm[9]) || 0.001;
  // normalized distance helper (relative to palm size -> robust to camera distance)
  const nd = (a, b) => dist3(lm[a], lm[b]) / palmSize;

  const fingers = {
    index:  [8, 6, 5],
    middle: [12, 10, 9],
    ring:   [16, 14, 13],
    pinky:  [20, 18, 17],
  };
  let extended = 0;
  for (const [tip, pip, mcp] of Object.values(fingers)) {
    if (nd(tip, 0) > nd(pip, 0) * 1.12) extended++;
  }
  const pinch = nd(4, 8) < 0.42;

  let gesture = 'none';
  if (pinch) gesture = 'pinch';
  else if (extended >= 4) gesture = 'open';
  else if (extended <= 1) gesture = 'fist';
  return { gesture, extended, pinch };
}

function applyGesture(g) {
  if (performance.now() < gestureCooldown) return;
  if (g === 'fist') { setForm(true); setGuideActive(0); gestureCooldown = performance.now() + 500; }
  else if (g === 'open') { setForm(false); setGuideActive(1); gestureCooldown = performance.now() + 500; }
  else if (g === 'pinch') {
    if (focusedIndex >= 0) nextFocus();
    else showFocus(0);
    setGuideActive(2);
    gestureCooldown = performance.now() + 900;
  }
}

// ---------------------------------------------------------------------------
// Animate
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
let morph = 0;
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  treeMat.uniforms.uTime.value = t;

  morph += (morphTarget - morph) * 0.045;
  treeMat.uniforms.uMorph.value = morph;

  rotation += rotSpeed;
  treeGroup.rotation.y = rotation;
  treeGroup.rotation.x = pitch;

  star.rotation.y = t * 0.8;
  const s = 1 + Math.sin(t * 3) * 0.12;
  star.scale.set(s, s, s);

  // photo frames follow morph
  photoGroup.children.forEach((f) => {
    const d = f.userData;
    const p = d.tree.clone().lerp(d.chaos, morph);
    f.position.copy(p);
    f.lookAt(camera.position);
  });

  if (videoPlane) videoPlane.visible = morph > 0.05;

  // gesture detection (throttled by frame time)
  if (cameraOn && handLandmarker) {
    const v = $('cameraVideo');
    if (v.currentTime !== lastVideoTime) {
      lastVideoTime = v.currentTime;
      try {
        const res = handLandmarker.detectForVideo(v, performance.now());
        if (res.landmarks && res.landmarks.length) {
          const { gesture } = classifyGesture(res.landmarks[0]);
          applyGesture(gesture);
        }
      } catch (e) { /* skip frame */ }
    }
  }

  composer.render();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// boot
animate();
setTimeout(() => $('loading').classList.add('hide'), 900);
