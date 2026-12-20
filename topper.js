// ---------------------------------------------------------------------------
// Tree topper — a 3D Moravian / Bethlehem star.
// Reference: real tree toppers are 8-point faceted starbursts with alternating
// long/short rays, one extra-long upward ray, bulbs at the tips, and a halo of
// radiating light strings ("dome of light") spreading from the star down the tree.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

export function createTopper({ glowTex, pal, treeGroup, treeHeight, treeRadius }) {
  const WHITE = new THREE.Color(0xffffff);
  const RAY_COUNT = 8;
  const STRING_COUNT = 8;
  const BEADS_PER_STRING = 9;

  function glow(color, size, opacity = 1) {
    const m = new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const s = new THREE.Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  }

  // 8-point star: alternating long / short rays, top ray extra long
  function bethlehemShape(outerLong, outerShort, inner) {
    const s = new THREE.Shape();
    const n = RAY_COUNT * 2;
    for (let i = 0; i < n; i++) {
      let r;
      if (i % 2 === 0) {
        const k = i / 2;
        r = k === 0 ? outerLong * 1.62 : (k % 2 === 0 ? outerLong : outerShort);
      } else r = inner;
      const a = -Math.PI / 2 + i * Math.PI / RAY_COUNT;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      i === 0 ? s.moveTo(x, y) : s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  const topY = treeHeight / 2 + 9.5;
  const group = new THREE.Group();
  group.position.y = topY;
  treeGroup.add(group);

  // --- faceted star body: back layer + main extrusion + bright core ---
  const shape = bethlehemShape(7.8, 4.6, 2.15);
  const starGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.5, bevelEnabled: true, bevelSize: 0.34,
    bevelThickness: 0.34, bevelSegments: 1, curveSegments: 1,
  });

  const backMat = new THREE.MeshBasicMaterial({
    color: pal.star.clone().multiplyScalar(0.65), side: THREE.DoubleSide, toneMapped: false,
  });
  const backStar = new THREE.Mesh(starGeo, backMat);
  backStar.scale.setScalar(0.78);
  backStar.rotation.z = Math.PI / RAY_COUNT;
  backStar.position.z = -2.4;
  group.add(backStar);

  const starMat = new THREE.MeshBasicMaterial({
    color: pal.star.clone().lerp(WHITE, 0.32), side: THREE.DoubleSide, toneMapped: false,
  });
  const star = new THREE.Mesh(starGeo, starMat);
  group.add(star);

  const coreMat = new THREE.MeshBasicMaterial({
    color: WHITE.clone(), side: THREE.DoubleSide, toneMapped: false,
    transparent: true, opacity: 0.72,
  });
  const core = new THREE.Mesh(starGeo, coreMat);
  core.scale.setScalar(0.28);
  core.position.z = 2.1;
  group.add(core);

  // bulbs at every ray tip
  const tipBulbs = [];
  for (let k = 0; k < RAY_COUNT; k++) {
    const r = k === 0 ? 7.8 * 1.62 : (k % 2 === 0 ? 7.8 : 4.6);
    const a = -Math.PI / 2 + k * Math.PI / 4;
    const b = glow(pal.star.clone().lerp(WHITE, 0.22), 3.6, 0.85);
    b.position.set(Math.cos(a) * r, Math.sin(a) * r, 1.2);
    b.userData = { phase: k * 0.9 };
    group.add(b); tipBulbs.push(b);
  }

  const centerBulb = glow(pal.star.clone().lerp(WHITE, 0.6), 9, 0.95);
  centerBulb.position.z = 2.6;
  group.add(centerBulb);

  const halo = glow(pal.star.clone(), 34, 0.26);
  halo.position.z = -0.5;
  group.add(halo);

  const rays = [];
  for (const rot of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const r = glow(pal.star.clone(), 1, 0.12);
    r.scale.set(1.7, 46, 1);
    r.material.rotation = rot;
    r.position.z = -0.3;
    group.add(r); rays.push(r);
  }

  // --- radiating light strings from the star ("dome of light") ---
  // Attached to treeGroup, not the billboarded star group, so they spin with the tree.
  const stringLines = [];
  const stringBeads = [];
  const bottomY = -treeHeight / 2 + 4;
  for (let i = 0; i < STRING_COUNT; i++) {
    const a = (i / STRING_COUNT) * Math.PI * 2 + 0.18;
    const pts = [];
    for (let j = 0; j <= 26; j++) {
      const u = j / 26;
      const r = treeRadius * 1.06 * u;
      const y = topY - (topY - bottomY) * Math.pow(u, 1.25) - 3.5 * Math.sin(u * Math.PI);
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const mat = new THREE.LineBasicMaterial({
      color: pal.star.clone(), transparent: true, opacity: 0.19,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
    treeGroup.add(line); stringLines.push(line);

    for (let j = 1; j <= BEADS_PER_STRING; j++) {
      const u = j / (BEADS_PER_STRING + 1);
      const r = treeRadius * 1.06 * u;
      const y = topY - (topY - bottomY) * Math.pow(u, 1.25) - 3.5 * Math.sin(u * Math.PI);
      const bead = glow(pal.lights[(i + j) % 5].clone(), 3.1, 0.7);
      bead.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      bead.userData = { phase: i * 0.7 + j * 0.8, role: (i + j) % 5 };
      treeGroup.add(bead); stringBeads.push(bead);
    }
  }

  function applyPalette(p) {
    starMat.color.copy(p.star).lerp(WHITE, 0.32);
    backMat.color.copy(p.star).multiplyScalar(0.65);
    halo.material.color.copy(p.star);
    centerBulb.material.color.copy(p.star).lerp(WHITE, 0.6);
    rays.forEach((r) => r.material.color.copy(p.star));
    tipBulbs.forEach((b) => b.material.color.copy(p.star).lerp(WHITE, 0.22));
    stringLines.forEach((l) => l.material.color.copy(p.star));
    stringBeads.forEach((b) => b.material.color.copy(p.lights[b.userData.role]));
  }

  function update({ time, morph, rotation, pitch }) {
    // keep the star facing the camera (cancel the tree spin)
    group.rotation.y = -rotation;
    group.rotation.x = -pitch;
    const pulse = 1 + Math.sin(time * 2.0) * 0.045;
    star.scale.set(pulse, pulse, pulse);
    star.rotation.z = Math.sin(time * 0.28) * 0.045;
    backStar.scale.setScalar(0.78 * pulse);
    backStar.rotation.z = Math.PI / RAY_COUNT + Math.sin(time * 0.22 + 1) * 0.05;
    core.scale.setScalar(0.28 * pulse);
    core.rotation.z = -star.rotation.z * 1.6;
    coreMat.opacity = 0.62 + Math.sin(time * 3.1) * 0.12;

    halo.material.opacity = 0.24 + Math.sin(time * 2.0) * 0.05;
    halo.scale.setScalar(34 * pulse);
    centerBulb.scale.setScalar(9 * pulse);
    centerBulb.material.opacity = 0.85 + Math.sin(time * 3.1) * 0.13;
    tipBulbs.forEach((b) => {
      b.material.opacity = 0.65 + 0.32 * (0.5 + 0.5 * Math.sin(time * 2.6 + b.userData.phase));
      b.scale.setScalar(3.6 * (0.9 + 0.12 * Math.sin(time * 2.6 + b.userData.phase)));
    });
    rays.forEach((r, i) => {
      r.material.opacity = 0.1 + Math.sin(time * 1.3 + i * 1.5) * 0.045;
      r.scale.set(1.7, 46 * pulse, 1);
    });

    const vis = morph < 0.75;
    stringLines.forEach((l) => {
      l.visible = vis;
      l.material.opacity = 0.19 * (1 - morph) + 0.02;
    });
    stringBeads.forEach((b) => {
      b.visible = vis;
      const d = b.userData;
      b.material.opacity = (0.42 + 0.5 * (0.5 + 0.5 * Math.sin(time * 2.2 + d.phase))) * (1 - morph);
    });

    // the star itself stays visible even when the tree scatters
    group.visible = true;
  }

  return { group, applyPalette, update };
}
