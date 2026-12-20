// ---------------------------------------------------------------------------
// Background scenery — aurora curtains, moon, distant pine silhouettes,
// snow drifts, near-field bokeh and the occasional shooting star.
// All colors follow the active theme via applyPalette().
// ---------------------------------------------------------------------------
import * as THREE from 'three';

export function createScenery({ scene, glowTex, pal }) {
  function glow(color, size, opacity = 1) {
    const m = new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const s = new THREE.Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  }

  // --- aurora: wide, perfectly smooth horizontal light haze ---
  const auroras = [];
  const auroraColors = ['a1', 'a2', 'a3', 'primary'];
  for (let i = 0; i < 4; i++) {
    const s = glow(pal[auroraColors[i]].clone(), 1, 0.05);
    s.scale.set(400 + i * 34, 105 + i * 14, 1);
    s.position.set(-60 + i * 40, 26 + i * 17, -255 - i * 16);
    s.userData = { baseY: s.position.y, baseX: s.position.x, phase: i * 1.7, key: auroraColors[i] };
    scene.add(s); auroras.push(s);
  }

  // --- moon: soft-edged disc + wide halo ---
  const moonTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 24, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.78, 'rgba(255,255,255,.98)');
    g.addColorStop(0.92, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(64, 64, 62, 0, Math.PI * 2); ctx.fill();
    // faint craters
    ctx.globalAlpha = 0.06; ctx.fillStyle = '#6b7a9a';
    [[48, 52, 9], [78, 70, 12], [58, 84, 6]].forEach(([x, y, r]) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const moonMat = new THREE.SpriteMaterial({
    map: moonTex, color: pal.snow.clone(), transparent: true, opacity: 0.48,
    blending: THREE.NormalBlending, depthWrite: false, fog: false,
  });
  const moon = new THREE.Sprite(moonMat);
  moon.scale.set(23, 23, 1);
  moon.position.set(120, 82, -235);
  scene.add(moon);
  const moonHalo = glow(pal.snow.clone(), 92, 0.045);
  moonHalo.position.copy(moon.position);
  scene.add(moonHalo);

  // --- distant pine silhouettes ---
  function pineShape(h, w) {
    const s = new THREE.Shape();
    const tiers = 4;
    s.moveTo(0, h / 2);
    for (let i = 1; i <= tiers; i++) {
      const y = h / 2 - (i / tiers) * h * 0.84;
      const ww = w * (i / tiers);
      s.lineTo(ww, y + h * 0.055);
      s.lineTo(ww * 0.60, y);
    }
    s.lineTo(w * 0.11, -h / 2);
    s.lineTo(-w * 0.11, -h / 2);
    for (let i = tiers; i >= 1; i--) {
      const y = h / 2 - (i / tiers) * h * 0.84;
      const ww = w * (i / tiers);
      s.lineTo(-ww * 0.60, y);
      s.lineTo(-ww, y + h * 0.055);
    }
    s.closePath();
    return s;
  }

  const pines = [];
  for (let i = 0; i < 38; i++) {
    const z = -165 - Math.random() * 130;
    const h = 13 + Math.random() * 24;
    const w = h * (0.22 + Math.random() * 0.07);
    const depth = (-z - 165) / 130;
    const mat = new THREE.MeshBasicMaterial({
      color: pal.bg.clone().lerp(pal.a2, 0.16), transparent: true,
      opacity: 0.36 + (1 - depth) * 0.24,
      side: THREE.DoubleSide, depthWrite: false, fog: false,
    });
    const m = new THREE.Mesh(new THREE.ShapeGeometry(pineShape(h, w)), mat);
    m.position.set((Math.random() - 0.5) * 720, -42 + h / 2 - 2, z);
    scene.add(m); pines.push(m);
  }

  // --- large near-field bokeh for depth ---
  const nearBokeh = [];
  for (let i = 0; i < 7; i++) {
    const s = glow(pal.bokeh.clone(), 42 + Math.random() * 55, 0.018 + Math.random() * 0.02);
    s.position.set((Math.random() - 0.5) * 380, (Math.random() - 0.5) * 210, 40 + Math.random() * 90);
    s.userData = { baseY: s.position.y, phase: Math.random() * 8, speed: 0.1 + Math.random() * 0.2 };
    scene.add(s); nearBokeh.push(s);
  }

  // --- occasional shooting star ---
  const meteor = glow(pal.snow.clone(), 1, 0);
  meteor.scale.set(2.2, 40, 1);
  meteor.material.rotation = -0.62;
  meteor.position.set(150, 105, -150);
  scene.add(meteor);
  const meteorHead = glow(pal.snow.clone(), 6, 0);
  scene.add(meteorHead);
  let meteorT = -1, nextMeteor = 4 + Math.random() * 5;

  function applyPalette(p) {
    auroras.forEach((a) => a.material.color.copy(p[a.userData.key]));
    moonMat.color.copy(p.snow);
    moonHalo.material.color.copy(p.snow);
    pines.forEach((m) => m.material.color.copy(p.bg).lerp(p.a2, 0.16));
    nearBokeh.forEach((b) => b.material.color.copy(p.bokeh));
    meteor.material.color.copy(p.snow);
    meteorHead.material.color.copy(p.snow);
  }

  function update(time, dt, morph) {
    auroras.forEach((a, i) => {
      const d = a.userData;
      a.position.y = d.baseY + Math.sin(time * 0.11 + d.phase) * 9;
      a.position.x = d.baseX + Math.sin(time * 0.07 + d.phase) * 18;
      a.material.opacity = (0.042 + 0.026 * (0.5 + 0.5 * Math.sin(time * 0.28 + d.phase))) * (1 - morph * 0.35);
    });
    moonHalo.material.opacity = 0.042 + Math.sin(time * 0.6) * 0.008;
    nearBokeh.forEach((b) => {
      b.position.y = b.userData.baseY + Math.sin(time * b.userData.speed + b.userData.phase) * 8;
    });

    if (meteorT < 0) {
      if (time > nextMeteor) {
        meteorT = 0;
        meteor.position.set(150 + Math.random() * 40, 100 + Math.random() * 30, -150);
      }
    } else {
      meteorT += dt;
      const u = meteorT / 1.35;
      if (u >= 1) {
        meteorT = -1; nextMeteor = time + 8 + Math.random() * 9;
        meteor.material.opacity = 0; meteorHead.material.opacity = 0;
      } else {
        const fade = Math.sin(u * Math.PI);
        meteor.position.x = 150 - u * 200;
        meteor.position.y = 105 - u * 78;
        meteor.material.opacity = 0.34 * fade;
        meteorHead.position.copy(meteor.position);
        meteorHead.position.y -= 17;
        meteorHead.position.x += 8;
        meteorHead.material.opacity = 0.75 * fade;
      }
    }
  }

  return { applyPalette, update };
}
