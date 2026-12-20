// ---------------------------------------------------------------------------
// Tree topper — a warm golden Moravian / Bethlehem star.
// A solid bright five-pointed core sits inside an 8-ray faceted starburst,
// with bulbs at the ray tips. No radiating straight light strings.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

export function createTopper({ glowTex, pal, treeGroup, treeHeight }) {
  const WHITE = new THREE.Color(0xffffff);
  const RAY_COUNT = 8;

  function glow(color, size, opacity = 1) {
    const m = new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const s = new THREE.Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  }

  // 8-point starburst: alternating long / short rays, top ray extra long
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

  function fivePointShape(outer, inner) {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      i === 0 ? s.moveTo(x, y) : s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  const brightOf = (c) => c.clone().lerp(WHITE, 0.12).multiplyScalar(1.22);
  const group = new THREE.Group();
  group.position.y = treeHeight / 2 + 9.5;
  group.scale.setScalar(1.18);
  treeGroup.add(group);

  const shape = bethlehemShape(7.8, 4.6, 2.15);
  const starGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.5, bevelEnabled: true, bevelSize: 0.34,
    bevelThickness: 0.34, bevelSegments: 1, curveSegments: 1,
  });

  const backMat = new THREE.MeshBasicMaterial({
    color: pal.starGold.clone().multiplyScalar(0.5), side: THREE.DoubleSide, toneMapped: false,
  });
  const backStar = new THREE.Mesh(starGeo, backMat);
  backStar.scale.setScalar(0.78);
  backStar.rotation.z = Math.PI / RAY_COUNT;
  backStar.position.z = -2.4;
  group.add(backStar);

  const starMat = new THREE.MeshBasicMaterial({
    color: pal.starGold.clone().lerp(pal.star, 0.08).multiplyScalar(0.92), side: THREE.DoubleSide, toneMapped: false,
  });
  const star = new THREE.Mesh(starGeo, starMat);
  group.add(star);

  // solid bright golden five-pointed core — the readable "star" silhouette
  const coreMat = new THREE.MeshBasicMaterial({
    color: brightOf(pal.starGold), side: THREE.DoubleSide, toneMapped: false,
  });
  const core = new THREE.Mesh(
    new THREE.ExtrudeGeometry(fivePointShape(4.1, 1.8), {
      depth: 0.7, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.22, bevelSegments: 1,
    }),
    coreMat
  );
  core.position.z = 2.2;
  group.add(core);

  // bulbs at every ray tip
  const tipBulbs = [];
  for (let k = 0; k < RAY_COUNT; k++) {
    const r = k === 0 ? 7.8 * 1.62 : (k % 2 === 0 ? 7.8 : 4.6);
    const a = -Math.PI / 2 + k * Math.PI / 4;
    const b = glow(brightOf(pal.starGold), 3.4, 0.8);
    b.position.set(Math.cos(a) * r, Math.sin(a) * r, 1.2);
    b.userData = { phase: k * 0.9 };
    group.add(b); tipBulbs.push(b);
  }

  const centerBulb = glow(brightOf(pal.starGold), 4.6, 0.55);
  centerBulb.position.z = 3.1;
  group.add(centerBulb);

  const halo = glow(pal.starGold.clone(), 30, 0.24);
  halo.position.z = -0.5;
  group.add(halo);

  // short, soft flares instead of long straight lines
  const rays = [];
  for (const rot of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const r = glow(pal.starGold.clone(), 1, 0.06);
    r.scale.set(1.8, 26, 1);
    r.material.rotation = rot;
    r.position.z = -0.3;
    group.add(r); rays.push(r);
  }

  function applyPalette(p) {
    starMat.color.copy(p.starGold).lerp(p.star, 0.08).multiplyScalar(0.92);
    backMat.color.copy(p.starGold).multiplyScalar(0.5);
    const bright = brightOf(p.starGold);
    coreMat.color.copy(bright);
    centerBulb.material.color.copy(bright);
    halo.material.color.copy(p.starGold);
    rays.forEach((r) => r.material.color.copy(p.starGold));
    tipBulbs.forEach((b) => b.material.color.copy(bright));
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
    core.scale.setScalar(pulse);
    core.rotation.z = -star.rotation.z * 1.6;

    halo.material.opacity = 0.22 + Math.sin(time * 2.0) * 0.05;
    halo.scale.setScalar(30 * pulse);
    centerBulb.scale.setScalar(4.6 * pulse);
    centerBulb.material.opacity = 0.58 + Math.sin(time * 3.1) * 0.08;
    tipBulbs.forEach((b) => {
      const w = 0.5 + 0.5 * Math.sin(time * 2.6 + b.userData.phase);
      b.material.opacity = 0.6 + 0.3 * w;
      b.scale.setScalar(3.4 * (0.9 + 0.12 * w));
    });
    rays.forEach((r, i) => {
      r.material.opacity = 0.055 + Math.sin(time * 1.3 + i * 1.5) * 0.025;
      r.scale.set(1.8, 26 * pulse, 1);
    });

    group.visible = true;
    void morph;
  }

  return { group, applyPalette, update };
}
