/**
 * V6.0 Extensible 3D Prop Geometry Library & Registry (`props3d.js`).
 *
 * Isolates all 16 sculpted 3D obstacle builders + sculptural twin-rail metallic bridge
 * construction from `ThreeMarbleRenderer`. New obstacle types can be added via
 * `registerPropBuilder(type, fn)` without modifying the core stage renderer.
 */

import * as THREE from 'three';
import { pxToWorldX, pxToWorldY, STAGE_PROFILES } from '../config/stageProfile.js';

/** Shared geometry library so building 500 obstacles takes < 25ms and uses minimal VRAM */
export function createSharedGeometries(zPlay = 0.88) {
  const barW = 1.44;
  const barH = 0.50;
  const r = 0.09;
  const barShape = new THREE.Shape();
  barShape.moveTo(-barW / 2 + r, -barH / 2);
  barShape.lineTo(barW / 2 - r, -barH / 2);
  barShape.quadraticCurveTo(barW / 2, -barH / 2, barW / 2, -barH / 2 + r);
  barShape.lineTo(barW / 2, barH / 2 - r);
  barShape.quadraticCurveTo(barW / 2, barH / 2, barW / 2 - r, barH / 2);
  barShape.lineTo(-barW / 2 + r, barH / 2);
  barShape.quadraticCurveTo(-barW / 2, barH / 2, -barW / 2, barH / 2 - r);
  barShape.lineTo(-barW / 2, -barH / 2 + r);
  barShape.quadraticCurveTo(-barW / 2, -barH / 2, -barW / 2 + r, -barH / 2);
  const xylophoneBar = new THREE.ExtrudeGeometry(barShape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.036,
    bevelThickness: 0.036,
  });
  xylophoneBar.center();

  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.44);
  heartShape.bezierCurveTo(-0.62, -0.06, -0.60, 0.46, -0.25, 0.46);
  heartShape.bezierCurveTo(-0.08, 0.46, 0, 0.30, 0, 0.20);
  heartShape.bezierCurveTo(0, 0.30, 0.08, 0.46, 0.25, 0.46);
  heartShape.bezierCurveTo(0.60, 0.46, 0.62, -0.06, 0, -0.44);
  const heart = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.07,
  });
  heart.center();

  const berryPts = [
    new THREE.Vector2(0.001, -0.52),
    new THREE.Vector2(0.16, -0.42),
    new THREE.Vector2(0.36, -0.18),
    new THREE.Vector2(0.46, 0.12),
    new THREE.Vector2(0.41, 0.34),
    new THREE.Vector2(0.22, 0.43),
    new THREE.Vector2(0.001, 0.44),
  ];
  const strawberry = new THREE.LatheGeometry(berryPts, 20);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.04);
  wingShape.bezierCurveTo(0.32, 0.56, 0.78, 0.34, 0.56, -0.05);
  wingShape.bezierCurveTo(0.42, -0.15, 0.14, -0.10, 0, -0.04);
  wingShape.bezierCurveTo(0.45, -0.12, 0.52, -0.48, 0.22, -0.46);
  wingShape.bezierCurveTo(0.07, -0.44, 0.02, -0.22, 0, -0.12);
  const butterflyWing = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.018,
    bevelThickness: 0.018,
  });

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.42, 0),
    new THREE.Vector3(0, -0.36, 0),
    new THREE.Vector3(-0.04, -0.52, 0),
    new THREE.Vector3(-0.15, -0.54, 0),
    new THREE.Vector3(-0.21, -0.45, 0),
  ]);
  const umbrellaHandle = new THREE.TubeGeometry(handleCurve, 18, 0.032, 8, false);

  const fanShape = new THREE.Shape();
  const fPivotY = -0.38;
  const fRIn = 0.25;
  const fROut = 0.85;
  const fA0 = Math.PI * 0.17;
  const fA1 = Math.PI * 0.83;
  fanShape.absarc(0, fPivotY, fROut, fA0, fA1, false);
  fanShape.absarc(0, fPivotY, fRIn, fA1, fA0, true);
  fanShape.closePath();
  const fanBlade = new THREE.ExtrudeGeometry(fanShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.020,
    bevelThickness: 0.020,
  });
  const fanUv = fanBlade.attributes.uv;
  const fanPos = fanBlade.attributes.position;
  for (let i = 0; i < fanPos.count; i++) {
    const px = fanPos.getX(i);
    const py = fanPos.getY(i);
    fanUv.setXY(i, (px + 0.84) / 1.68, (py - (fPivotY + 0.10)) / 0.80);
  }
  fanUv.needsUpdate = true;
  fanBlade.translate(0, 0, -0.07);

  const koiShape = new THREE.Shape();
  koiShape.moveTo(-0.34, 0.05);
  koiShape.quadraticCurveTo(-0.08, 0.30, 0.24, 0.12);
  koiShape.quadraticCurveTo(0.38, 0.06, 0.42, 0.22);
  koiShape.quadraticCurveTo(0.41, -0.02, 0.25, -0.02);
  koiShape.quadraticCurveTo(-0.02, 0.06, -0.25, -0.08);
  koiShape.quadraticCurveTo(-0.38, -0.05, -0.34, 0.05);
  const koiBody = new THREE.ExtrudeGeometry(koiShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.025,
    bevelThickness: 0.028,
  });
  koiBody.center();

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.46);
  leafShape.bezierCurveTo(0.56, -0.44, 0.68, 0.08, 0.40, 0.42);
  leafShape.bezierCurveTo(0.22, 0.56, 0.06, 0.44, 0, 0.32);
  leafShape.bezierCurveTo(-0.06, 0.44, -0.22, 0.56, -0.40, 0.42);
  leafShape.bezierCurveTo(-0.68, 0.08, -0.56, -0.44, 0, -0.46);
  const lotusLeaf = new THREE.ExtrudeGeometry(leafShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.032,
    bevelThickness: 0.032,
  });
  lotusLeaf.center();
  const leafUv = lotusLeaf.attributes.uv;
  const leafPos = lotusLeaf.attributes.position;
  for (let i = 0; i < leafPos.count; i++) {
    leafUv.setXY(i, (leafPos.getX(i) + 0.62) / 1.24, (leafPos.getY(i) + 0.54) / 1.08);
  }
  leafUv.needsUpdate = true;

  const moonShape = new THREE.Shape();
  const mOuterR = 0.55;
  const mA0 = Math.PI * 0.22;
  const mA1 = Math.PI * 1.66;
  moonShape.absarc(0, 0, mOuterR, mA0, mA1, false);
  moonShape.bezierCurveTo(
    -0.02, -0.28,
    -0.18, 0.16,
    Math.cos(mA0) * mOuterR, Math.sin(mA0) * mOuterR
  );
  moonShape.closePath();
  const crescentMoon = new THREE.ExtrudeGeometry(moonShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: 0.04,
    bevelThickness: 0.045,
  });
  crescentMoon.center();

  // Smooth 28-segment arched couture umbrella canopy (reversed bottom-to-top so normals face outward!)
  const domePts = [];
  for (let i = 14; i >= 0; i--) {
    const u = i / 14;
    const rad = Math.max(0.004, Math.sin(u * Math.PI * 0.52) * 0.78);
    const y = 0.29 * Math.cos(u * Math.PI * 0.50) - 0.04;
    domePts.push(new THREE.Vector2(rad, y));
  }
  const nocturneCanopy = new THREE.LatheGeometry(domePts, 28);

  // Curved thin silver-gold umbrella rib hugging the dome profile
  const ribCurvePts = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const rad = Math.sin(u * Math.PI * 0.52) * 0.79;
    const y = 0.295 * Math.cos(u * Math.PI * 0.50) - 0.038;
    ribCurvePts.push(new THREE.Vector3(rad, y, 0));
  }
  const nocturneRib = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribCurvePts), 14, 0.013, 6, false);

  return {
    baseZPlay: zPlay,
    xylophoneBar,
    xylophoneTrim: new THREE.BoxGeometry(1.18, 0.28, 0.03),
    barTopFrame: new THREE.BoxGeometry(1.18, 0.022, 0.36),
    pianoWhiteKey: new THREE.BoxGeometry(0.215, 0.34, 0.065),
    pianoBlackKey: new THREE.BoxGeometry(0.118, 0.215, 0.095),
    pianoGoldTrim: new THREE.BoxGeometry(1.36, 0.036, 0.44),
    nocturneCanopy,
    nocturneRib,
    porcelainInlay: new THREE.PlaneGeometry(1.24, 0.34),
    porcelainDisc: new THREE.CylinderGeometry(0.63, 0.56, 0.28, 30),
    porcelainRim: new THREE.TorusGeometry(0.61, 0.044, 10, 32),
    springCollarRing: new THREE.TorusGeometry(0.66, 0.028, 8, 28),
    koiBody,
    koiSpot: new THREE.SphereGeometry(0.065, 10, 8),
    fanBlade,
    fanRib: new THREE.CylinderGeometry(0.015, 0.015, 0.82, 6),
    peonyPetal: new THREE.SphereGeometry(0.24, 14, 12),
    lotusLeaf,
    dewPearl: new THREE.SphereGeometry(0.088, 14, 12),
    crescentMoon,
    oilUmbrellaCone: new THREE.ConeGeometry(0.75, 0.38, 16),
    sealBlock: new THREE.BoxGeometry(0.96, 0.96, 0.32),
    pinRod: new THREE.CylinderGeometry(0.032, 0.032, zPlay, 10),
    pinCollar: new THREE.CylinderGeometry(0.072, 0.082, 0.045, 14),
    pinHead: new THREE.SphereGeometry(0.068, 14, 10),
    drumBody: new THREE.CylinderGeometry(0.58, 0.56, 0.38, 26),
    drumHead: new THREE.CylinderGeometry(0.54, 0.54, 0.04, 26),
    drumRim: new THREE.TorusGeometry(0.565, 0.034, 10, 28),
    flowerPetal: new THREE.SphereGeometry(0.26, 16, 14),
    flowerCenter: new THREE.SphereGeometry(0.20, 16, 14),
    flowerStem: new THREE.CylinderGeometry(0.034, 0.038, 0.62, 10),
    cloudSphere: new THREE.SphereGeometry(0.32, 16, 14),
    umbrellaCone: new THREE.ConeGeometry(0.79, 0.54, 12),
    umbrellaHandle,
    heart,
    strawberry,
    berryLeaf: new THREE.ConeGeometry(0.14, 0.28, 6),
    berrySeed: new THREE.SphereGeometry(0.024, 6, 6),
    butterflyWing,
    butterflyBody: new THREE.CapsuleGeometry(0.055, 0.34, 6, 10),
    tomatoBody: new THREE.SphereGeometry(0.50, 22, 16),
    rippleRing: new THREE.RingGeometry(0.24, 0.32, 28),
    sparkSphere: new THREE.SphereGeometry(0.055, 8, 8),
    rainStreak: new THREE.BoxGeometry(0.022, 0.42, 0.02),
    petalGeo: new THREE.CircleGeometry(0.095, 10),
  };
}

/** Extensible prop-builder registry */
const customPropBuilders = new Map();

export function registerPropBuilder(type, builderFn) {
  customPropBuilders.set(type, builderFn);
}

/** Build one sculptural 3D obstacle group with studio wall mounting peg + optional spring-pad accent */
export function buildObstacleMesh(obs, ctx) {
  const {
    geos,
    isPorcelainTheme,
    brassMat,
    chromeMat,
    getClayMaterial,
    porcelainBarTextures,
    porcelainPlateTextures,
    koiPlateTex,
    inkFanTex,
    lotusLeafTex,
    oilUmbrellaTex,
    zPlay = 0.88,
    pinOffsetY = 0,
  } = ctx;

  const group = new THREE.Group();
  const pinMat = isPorcelainTheme ? brassMat : chromeMat;
  const darkMat = getClayMaterial('#3b3733', 0.55);
  const whiteMat = getClayMaterial('#fbfbfc', 0.45);
  const greenMat = getClayMaterial('#56ad50', 0.50);
  const zRatio = zPlay / (geos.baseZPlay || 0.88);

  // Sculptural wall-mounting peg: metallic shaft from z=-zPlay (paper wall) into obstacle body + wall flange!
  const wallPin = new THREE.Mesh(geos.pinRod, pinMat);
  wallPin.rotation.x = Math.PI / 2;
  wallPin.scale.set(1, zRatio, 1);
  wallPin.position.set(0, pinOffsetY, -zPlay * 0.5);
  wallPin.castShadow = true;
  wallPin.receiveShadow = true;
  group.add(wallPin);

  const wallCollar = new THREE.Mesh(geos.pinCollar, pinMat);
  wallCollar.rotation.x = Math.PI / 2;
  wallCollar.position.set(0, pinOffsetY, -zPlay + 0.022);
  wallCollar.castShadow = true;
  group.add(wallCollar);

  const mainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obs.color),
    roughness:
      obs.type === 'cloud'
        ? 0.72
        : obs.type === 'heart' || obs.type === 'strawberry' || obs.type === 'tomato'
          ? 0.24
          : obs.type === 'chopinKey' || obs.type === 'nocturneUmbrella'
            ? 0.32
            : 0.44,
    metalness: obs.type === 'chopinKey' ? 0.12 : 0.05,
    flatShading: obs.type === 'umbrella',
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  group.userData.flashMat = mainMat;

  if (customPropBuilders.has(obs.type)) {
    customPropBuilders.get(obs.type)({ obs, group, mainMat, pinMat, darkMat, whiteMat, greenMat, ctx });
  } else if (obs.type === 'chopinKey') {
    // Sculpted 3D miniature Chopin grand-piano key cluster (midnight-lacquer case stays razor sharp;
    // ivory keys illuminate with warm champagne-gold flash on strike — zero khaki case washout!)
    const body = new THREE.Mesh(geos.xylophoneBar, mainMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const topGold = new THREE.Mesh(geos.pianoGoldTrim, brassMat);
    topGold.position.set(0, 0.265, 0.04);
    group.add(topGold);

    const ivoryMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#faf5e8'),
      roughness: 0.24,
      metalness: 0.04,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    group.userData.flashMat = ivoryMat;
    group.userData.extraMats = [mainMat];
    const ebonyMat = getClayMaterial('#161924', 0.14);
    for (let k = 0; k < 5; k++) {
      const kx = -0.49 + k * 0.245;
      const wk = new THREE.Mesh(geos.pianoWhiteKey, ivoryMat);
      wk.position.set(kx, -0.025, 0.265);
      wk.castShadow = true;
      wk.receiveShadow = true;
      group.add(wk);
    }
    // Authentic Chopin 2-black + 1-black or 3-black sharp key rhythm
    const sharpOffsets = obs.id % 2 === 0 ? [-0.368, -0.122, 0.368] : [-0.368, 0.122, 0.368];
    for (const sx of sharpOffsets) {
      const bk = new THREE.Mesh(geos.pianoBlackKey, ebonyMat);
      bk.position.set(sx, 0.055, 0.305);
      bk.castShadow = true;
      group.add(bk);
    }
  } else if (obs.type === 'nocturneUmbrella') {
    // High-subdivision 28-segment smooth arched satin rain umbrella with fine antique-silver ribs & walnut hook handle
    mainMat.side = THREE.DoubleSide;
    const canopy = new THREE.Mesh(geos.nocturneCanopy, mainMat);
    canopy.position.set(0, 0.14, 0);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    group.add(canopy);
    group.userData.canopyMesh = canopy;

    const ribMat = getClayMaterial('#c8cfd9', 0.28);
    for (let r = 0; r < 8; r++) {
      const rib = new THREE.Mesh(geos.nocturneRib, ribMat);
      rib.rotation.y = (r * Math.PI * 2) / 8;
      canopy.add(rib);
    }

    const ferrule = new THREE.Mesh(geos.pinHead, brassMat);
    ferrule.scale.setScalar(0.76);
    ferrule.position.set(0, 0.41, 0);
    group.add(ferrule);

    const handle = new THREE.Mesh(geos.umbrellaHandle, getClayMaterial('#694a36', 0.36));
    handle.position.set(0, 0.06, 0);
    handle.castShadow = true;
    group.add(handle);
  } else if (obs.type === 'xylophone') {
    const bar = new THREE.Mesh(geos.xylophoneBar, mainMat);
    bar.castShadow = true;
    bar.receiveShadow = true;
    group.add(bar);

    const trim = new THREE.Mesh(geos.xylophoneTrim, whiteMat);
    trim.position.set(0, 0, 0.278);
    group.add(trim);

    const topFrame = new THREE.Mesh(geos.barTopFrame, whiteMat);
    topFrame.position.set(0, 0.282, 0);
    group.add(topFrame);

    const underPeg = new THREE.Mesh(geos.pinRod, pinMat);
    underPeg.rotation.x = Math.PI / 2;
    underPeg.scale.set(0.95, 1.38 * zRatio, 0.95);
    underPeg.position.set(0, -0.34, -zPlay * 0.5 + 0.16);
    underPeg.castShadow = true;
    group.add(underPeg);

    const frontKnob = new THREE.Mesh(geos.pinHead, pinMat);
    frontKnob.position.set(0, -0.34, 0.34);
    frontKnob.castShadow = true;
    group.add(frontKnob);
  } else if (obs.type === 'drum') {
    const body = new THREE.Mesh(geos.drumBody, mainMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const head = new THREE.Mesh(geos.drumHead, whiteMat);
    head.position.set(0, 0.185, 0);
    group.add(head);

    const rim = new THREE.Mesh(geos.drumRim, darkMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.185, 0);
    group.add(rim);

    const topPin = new THREE.Mesh(geos.pinHead, pinMat);
    topPin.position.set(0, 0.34, -0.14);
    group.add(topPin);
  } else if (obs.type === 'flower') {
    const stem = new THREE.Mesh(geos.flowerStem, greenMat);
    stem.position.set(0, -0.44, -0.05);
    stem.castShadow = true;
    group.add(stem);

    mainMat.color.set('#fbd84c');
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5 + Math.PI / 2;
      const p = new THREE.Mesh(geos.flowerPetal, mainMat);
      p.position.set(Math.cos(ang) * 0.31, Math.sin(ang) * 0.31, 0);
      p.scale.set(1, 1, 0.72);
      p.castShadow = true;
      group.add(p);
    }
    const center = new THREE.Mesh(geos.flowerCenter, getClayMaterial('#6e4223', 0.55));
    center.position.set(0, 0, 0.08);
    center.scale.set(1, 1, 0.75);
    group.add(center);
  } else if (obs.type === 'cloud') {
    mainMat.color.set('#f2f6fb');
    const puffs = [
      [-0.32, -0.08, 0.0, 0.96],
      [0.32, -0.08, 0.0, 0.96],
      [-0.16, 0.16, 0.04, 1.04],
      [0.16, 0.15, 0.04, 1.0],
      [0.0, -0.10, 0.06, 1.02],
      [0.0, 0.04, 0.10, 1.12],
    ];
    for (const [px, py, pz, sc] of puffs) {
      const s = new THREE.Mesh(geos.cloudSphere, mainMat);
      s.position.set(px, py, pz);
      s.scale.setScalar(sc);
      s.castShadow = true;
      group.add(s);
    }
  } else if (obs.type === 'umbrella') {
    const cone = new THREE.Mesh(geos.umbrellaCone, mainMat);
    cone.position.set(0, 0.22, 0);
    cone.castShadow = true;
    group.add(cone);
    group.userData.canopyMesh = cone;

    const handle = new THREE.Mesh(geos.umbrellaHandle, getClayMaterial('#7c5a40', 0.52));
    handle.position.set(0, 0.06, 0);
    handle.castShadow = true;
    group.add(handle);
  } else if (obs.type === 'heart') {
    const h = new THREE.Mesh(geos.heart, mainMat);
    h.castShadow = true;
    group.add(h);
  } else if (obs.type === 'strawberry') {
    mainMat.color.set('#ee3e4d');
    const berry = new THREE.Mesh(geos.strawberry, mainMat);
    berry.castShadow = true;
    group.add(berry);

    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      const leaf = new THREE.Mesh(geos.berryLeaf, greenMat);
      leaf.position.set(Math.cos(ang) * 0.22, 0.40, Math.sin(ang) * 0.14);
      leaf.rotation.z = -Math.cos(ang) * 0.95;
      leaf.rotation.x = Math.sin(ang) * 0.55;
      group.add(leaf);
    }
    const seedMat = getClayMaterial('#ffeaa3', 0.4);
    for (let i = 0; i < 9; i++) {
      const ang = i * 0.85 - 1.1;
      const rowY = i < 4 ? 0.12 : i < 7 ? -0.10 : -0.28;
      const rad = i < 4 ? 0.43 : i < 7 ? 0.36 : 0.22;
      const seed = new THREE.Mesh(geos.berrySeed, seedMat);
      seed.position.set(Math.sin(ang) * rad, rowY, Math.cos(ang) * rad * 0.95);
      group.add(seed);
    }
  } else if (obs.type === 'butterfly') {
    const body = new THREE.Mesh(geos.butterflyBody, darkMat);
    body.castShadow = true;
    group.add(body);

    const rightWing = new THREE.Mesh(geos.butterflyWing, mainMat);
    rightWing.castShadow = true;
    group.add(rightWing);

    const leftWing = new THREE.Mesh(geos.butterflyWing, mainMat);
    leftWing.scale.x = -1;
    leftWing.castShadow = true;
    group.add(leftWing);

    group.userData.leftWing = leftWing;
    group.userData.rightWing = rightWing;
  } else if (obs.type === 'tomato') {
    mainMat.color.set('#ee4a39');
    const tom = new THREE.Mesh(geos.tomatoBody, mainMat);
    tom.scale.set(1.16, 0.94, 0.92);
    tom.castShadow = true;
    group.add(tom);

    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      const leaf = new THREE.Mesh(geos.berryLeaf, greenMat);
      leaf.position.set(Math.cos(ang) * 0.22, 0.44, Math.sin(ang) * 0.14);
      leaf.rotation.z = -Math.cos(ang) * 1.15;
      leaf.rotation.x = Math.sin(ang) * 0.6;
      group.add(leaf);
    }
  } else if (obs.type === 'porcelainBar') {
    const glazeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fbfaf6'),
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    group.userData.flashMat = glazeMat;
    mainMat.dispose();

    const bar = new THREE.Mesh(geos.xylophoneBar, glazeMat);
    bar.castShadow = true;
    bar.receiveShadow = true;
    group.add(bar);

    const inlayMat = new THREE.MeshStandardMaterial({
      map: porcelainBarTextures[obs.id % porcelainBarTextures.length],
      roughness: 0.22,
      metalness: 0.02,
    });
    const inlay = new THREE.Mesh(geos.porcelainInlay, inlayMat);
    inlay.position.set(0, 0, 0.282);
    inlay.userData.disposeMat = true;
    group.add(inlay);

    const topFrame = new THREE.Mesh(geos.barTopFrame, getClayMaterial('#2a5ca0', 0.22));
    topFrame.position.set(0, 0.282, 0);
    group.add(topFrame);

    const underPeg = new THREE.Mesh(geos.pinRod, brassMat);
    underPeg.rotation.x = Math.PI / 2;
    underPeg.scale.set(0.95, 1.38 * zRatio, 0.95);
    underPeg.position.set(0, -0.33, -zPlay * 0.5 + 0.16);
    underPeg.castShadow = true;
    group.add(underPeg);

    const bottomPin = new THREE.Mesh(geos.pinHead, brassMat);
    bottomPin.position.set(0, -0.33, 0.34);
    bottomPin.castShadow = true;
    group.add(bottomPin);
  } else if (obs.type === 'porcelain') {
    const sideGlaze = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(obs.color || '#eaf2fa'),
      roughness: 0.16,
      metalness: 0.03,
      clearcoat: 0.90,
      clearcoatRoughness: 0.10,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const faceGlaze = new THREE.MeshPhysicalMaterial({
      map: porcelainPlateTextures[obs.id % porcelainPlateTextures.length],
      roughness: 0.14,
      metalness: 0.02,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    group.userData.flashMat = faceGlaze;
    mainMat.dispose();

    const disc = new THREE.Mesh(geos.porcelainDisc, [sideGlaze, faceGlaze, sideGlaze]);
    disc.rotation.x = Math.PI / 2;
    disc.rotation.y = (((obs.id * 37) % 12) - 6) * 0.11;
    disc.castShadow = true;
    disc.receiveShadow = true;
    disc.userData.disposeMat = false;
    group.userData.extraMats = [sideGlaze];
    group.add(disc);

    const rimMat = getClayMaterial('#235599', 0.20);
    const rim = new THREE.Mesh(geos.porcelainRim, rimMat);
    rim.position.set(0, 0, 0.132);
    rim.castShadow = true;
    group.add(rim);
  } else if (obs.type === 'koiBowl') {
    const sideGlaze = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#dceaf6'),
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.90,
      clearcoatRoughness: 0.10,
    });
    const pondGlaze = new THREE.MeshPhysicalMaterial({
      map: koiPlateTex,
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    group.userData.flashMat = pondGlaze;
    group.userData.extraMats = [sideGlaze];
    mainMat.dispose();

    const disc = new THREE.Mesh(geos.porcelainDisc, [sideGlaze, pondGlaze, sideGlaze]);
    disc.rotation.x = Math.PI / 2;
    disc.scale.set(1.04, 1.0, 1.04);
    disc.castShadow = true;
    group.add(disc);

    const rim = new THREE.Mesh(geos.porcelainRim, getClayMaterial('#205092', 0.20));
    rim.scale.setScalar(1.04);
    rim.position.set(0, 0, 0.136);
    group.add(rim);

    const koiGroup = new THREE.Group();
    koiGroup.position.set(0, 0, 0.188);
    if (obs.id % 2 === 1) koiGroup.scale.x = -1;
    koiGroup.rotation.z = (((obs.id * 19) % 7) - 3) * 0.09;
    const koiMesh = new THREE.Mesh(geos.koiBody, getClayMaterial('#fffaf4', 0.22));
    koiMesh.castShadow = true;
    koiGroup.add(koiMesh);
    const redSpot = new THREE.Mesh(geos.koiSpot, getClayMaterial('#df4c3f', 0.24));
    redSpot.scale.set(1.4, 0.95, 0.72);
    redSpot.position.set(-0.14, 0.07, 0.048);
    koiGroup.add(redSpot);
    const redSpot2 = new THREE.Mesh(geos.koiSpot, getClayMaterial('#e56648', 0.24));
    redSpot2.scale.set(1.1, 0.8, 0.65);
    redSpot2.position.set(0.08, 0.06, 0.045);
    koiGroup.add(redSpot2);
    const koiEye = new THREE.Mesh(geos.berrySeed, darkMat);
    koiEye.position.set(-0.27, 0.05, 0.06);
    koiGroup.add(koiEye);
    group.add(koiGroup);
    group.userData.koiGroup = koiGroup;
  } else if (obs.type === 'fan') {
    const fanMat = new THREE.MeshStandardMaterial({
      map: inkFanTex,
      color: new THREE.Color('#ffffff'),
      roughness: 0.56,
      metalness: 0.02,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    group.userData.flashMat = fanMat;
    mainMat.dispose();

    const fanPivot = new THREE.Group();
    fanPivot.position.set(0, -0.38, 0);
    const blade = new THREE.Mesh(geos.fanBlade, fanMat);
    blade.position.set(0, 0.38, 0);
    blade.castShadow = true;
    blade.receiveShadow = true;
    fanPivot.add(blade);

    const bambooMat = getClayMaterial('#a07a4c', 0.48);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.17 + (i / 6) * Math.PI * 0.66;
      const rib = new THREE.Mesh(geos.fanRib, bambooMat);
      rib.position.set(Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0.08);
      rib.rotation.z = a - Math.PI * 0.5;
      fanPivot.add(rib);
    }
    group.add(fanPivot);
    group.userData.fanPivot = fanPivot;

    const rivet = new THREE.Mesh(geos.pinHead, getClayMaterial('#c8443c', 0.30));
    rivet.scale.setScalar(1.08);
    rivet.position.set(0, -0.38, 0.10);
    group.add(rivet);
  } else if (obs.type === 'peony') {
    const jadeStemMat = getClayMaterial('#649c88', 0.50);
    const stem = new THREE.Mesh(geos.flowerStem, jadeStemMat);
    stem.position.set(0, -0.44, -0.05);
    stem.castShadow = true;
    group.add(stem);

    mainMat.roughness = 0.36;
    for (let i = 0; i < 7; i++) {
      const ang = (i * Math.PI * 2) / 7;
      const p = new THREE.Mesh(geos.peonyPetal, mainMat);
      p.position.set(Math.cos(ang) * 0.34, Math.sin(ang) * 0.32, 0);
      p.scale.set(1.15, 0.92, 0.62);
      p.rotation.z = ang;
      p.castShadow = true;
      group.add(p);
    }
    const innerMat = getClayMaterial('#f7d2dc', 0.34);
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5 + 0.35;
      const p = new THREE.Mesh(geos.peonyPetal, innerMat);
      p.position.set(Math.cos(ang) * 0.19, Math.sin(ang) * 0.18, 0.09);
      p.scale.set(0.84, 0.72, 0.58);
      p.rotation.z = ang;
      p.castShadow = true;
      group.add(p);
    }
    const stamen = new THREE.Mesh(geos.flowerCenter, getClayMaterial('#f3c759', 0.42));
    stamen.position.set(0, 0, 0.16);
    stamen.scale.set(0.82, 0.82, 0.62);
    group.add(stamen);
  } else if (obs.type === 'lotus') {
    const leafMat = new THREE.MeshStandardMaterial({
      map: lotusLeafTex,
      color: new THREE.Color('#ffffff'),
      roughness: 0.42,
      metalness: 0.02,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    group.userData.flashMat = leafMat;
    mainMat.dispose();

    const leaf = new THREE.Mesh(geos.lotusLeaf, leafMat);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    group.add(leaf);

    const dewMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d8f2ff'),
      roughness: 0.04,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
    });
    group.userData.extraMats = [dewMat];
    const dewDrops = [];
    for (const [dx, dy, sc] of [[-0.25, 0.12, 0.96], [0.24, -0.18, 0.64]]) {
      const drop = new THREE.Mesh(geos.dewPearl, dewMat);
      drop.position.set(dx, dy, 0.115);
      drop.scale.set(sc, sc, sc * 0.68);
      group.add(drop);
      dewDrops.push({ mesh: drop, bx: dx, by: dy, bz: 0.115, sc });
    }
    group.userData.dewDrops = dewDrops;
  } else if (obs.type === 'moon') {
    mainMat.color.set(obs.color || '#f6df98');
    mainMat.roughness = 0.28;
    const moon = new THREE.Mesh(geos.crescentMoon, mainMat);
    moon.rotation.z = 0.18;
    moon.castShadow = true;
    group.add(moon);

    const mistMat = getClayMaterial('#e3eff8', 0.68);
    for (const [cx, cy, sc] of [[-0.08, -0.34, 0.50], [0.12, -0.36, 0.58], [0.30, -0.30, 0.44]]) {
      const puff = new THREE.Mesh(geos.cloudSphere, mistMat);
      puff.position.set(cx, cy, 0.14);
      puff.scale.setScalar(sc);
      group.add(puff);
    }
  } else if (obs.type === 'oilUmbrella') {
    const canopyMat = new THREE.MeshStandardMaterial({
      map: oilUmbrellaTex,
      color: new THREE.Color('#ffffff'),
      roughness: 0.44,
      metalness: 0.02,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    group.userData.flashMat = canopyMat;
    mainMat.dispose();

    const cone = new THREE.Mesh(geos.oilUmbrellaCone, canopyMat);
    cone.position.set(0, 0.20, 0);
    cone.castShadow = true;
    group.add(cone);
    group.userData.canopyMesh = cone;

    const bambooHandle = new THREE.Mesh(geos.umbrellaHandle, getClayMaterial('#9b7346', 0.48));
    bambooHandle.position.set(0, 0.04, 0);
    bambooHandle.castShadow = true;
    group.add(bambooHandle);

    const knob = new THREE.Mesh(geos.pinHead, getClayMaterial('#255394', 0.25));
    knob.scale.setScalar(0.82);
    knob.position.set(0, 0.40, 0);
    group.add(knob);
  }

  // Subtle refined brass wall-flange accent on active Spring Pads (preserves pure silhouette of fans/umbrellas!)
  if (obs.isSpringPad) {
    const flange = new THREE.Mesh(geos.pinCollar, brassMat);
    flange.rotation.x = Math.PI / 2;
    flange.scale.set(1.75, 1.0, 1.75);
    flange.position.set(0, 0, -zPlay + 0.028);
    flange.castShadow = true;
    group.add(flange);
  }

  return group;
}

/** Build sculptural twin parallel metallic marble rails with wall pegs & spherical end-knobs */
export function buildBridgeMesh(bridge, ctx) {
  const {
    geos,
    isPorcelainTheme,
    bronzeTrackMat,
    chromeMat,
    brassMat,
    getClayMaterial,
    railColor = '#2a2826',
    stage = STAGE_PROFILES['9:16'],
    zPlay = 0.88,
  } = ctx;

  const group = new THREE.Group();
  const { p0, p1, p2, p3 } = bridge;
  const trackMat = isPorcelainTheme ? bronzeTrackMat : chromeMat;
  const knobMat = isPorcelainTheme ? brassMat : chromeMat;
  const staffWireMat = getClayMaterial(railColor, 0.42);
  const baseZPlay = geos.baseZPlay || 0.88;

  const makeCurve = (dyPx, zOff = 0) =>
    new THREE.CubicBezierCurve3(
      new THREE.Vector3(pxToWorldX(p0.x, stage), pxToWorldY(p0.y + dyPx, stage), zPlay + zOff),
      new THREE.Vector3(pxToWorldX(p1.x, stage), pxToWorldY(p1.y + dyPx, stage), zPlay + zOff),
      new THREE.Vector3(pxToWorldX(p2.x, stage), pxToWorldY(p2.y + dyPx, stage), zPlay + zOff),
      new THREE.Vector3(pxToWorldX(p3.x, stage), pxToWorldY(p3.y + dyPx, stage), zPlay + zOff)
    );

  for (const zOff of [-0.19, 0.19]) {
    const curve = makeCurve(2, zOff);
    const geo = new THREE.TubeGeometry(curve, 44, 0.036, 10, false);
    const mesh = new THREE.Mesh(geo, trackMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.disposeGeo = true;
    group.add(mesh);

    for (const endPt of [curve.getPoint(0), curve.getPoint(1)]) {
      const cap = new THREE.Mesh(geos.pinHead, knobMat);
      cap.scale.setScalar(0.68);
      cap.position.copy(endPt);
      cap.castShadow = true;
      group.add(cap);
    }
  }

  const underGeo = new THREE.TubeGeometry(makeCurve(14, 0), 36, 0.015, 8, false);
  const underMesh = new THREE.Mesh(underGeo, staffWireMat);
  underMesh.castShadow = true;
  underMesh.userData.disposeGeo = true;
  group.add(underMesh);

  const centerCurve = makeCurve(8, 0);
  const spanLen = centerCurve.getLength();
  const pegCount = Math.max(7, Math.min(24, Math.round(spanLen / 0.62)));
  const pegZTip = zPlay + 0.28;
  for (let k = 0; k <= pegCount; k++) {
    const u = (k + 0.2) / (pegCount + 0.4);
    const pt = centerCurve.getPoint(Math.min(0.98, Math.max(0.02, u)));
    const rod = new THREE.Mesh(geos.pinRod, trackMat);
    rod.rotation.x = Math.PI / 2;
    rod.scale.set(0.82, pegZTip / baseZPlay, 0.82);
    rod.position.set(pt.x, pt.y, pegZTip * 0.5);
    rod.castShadow = true;
    rod.receiveShadow = true;
    group.add(rod);

    const knob = new THREE.Mesh(geos.pinHead, knobMat);
    knob.scale.setScalar(0.76);
    knob.position.set(pt.x, pt.y, pegZTip);
    knob.castShadow = true;
    group.add(knob);
  }

  return group;
}
