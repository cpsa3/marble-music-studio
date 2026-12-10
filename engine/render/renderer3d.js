/**
 * V6.0 Modular Multi-Aspect 3D Studio Stage Renderer (`renderer3d.js`).
 *
 * Orchestrates decoupled subsystems:
 *  - `engine/config/stageProfile.js`  (9:16 portrait & 16:9 landscape dimensions + shadow frustum)
 *  - `engine/render/cameraRigs.js`    (studio-oblique-24 & side-follow-3d 2.5D perspective rigs)
 *  - `engine/render/textures3d.js`    (Studio RoomEnvironment IBL + procedural Song porcelain & marble)
 *  - `engine/render/backdropParallax.js` (world-locked paper/grid + 0.34× parallax distant horizon)
 *  - `engine/render/props3d.js`       (extensible 3D prop registry + sculptural twin metallic rails)
 *  - `engine/render/overlays3d.js`    (world-space karaoke cards + HUD cinema subtitle ribbon + badges)
 */

import * as THREE from 'three';
import { MARBLE_RADIUS } from '../planner/trajectoryPlanner.js';
import {
  STAGE_PROFILES,
  WORLD_SCALE,
  resolveStageProfile,
  pxToWorldX,
  pxToWorldY,
} from '../config/stageProfile.js';
import {
  CAMERA_V5,
  getCameraRig,
  computeCameraPose,
  projectWorldPxToScreen,
} from './cameraRigs.js';
import {
  createStudioRoomEnvironment,
  createRadialGlowTexture,
  createMarbleTexture,
  createPorcelainPlateTexture,
  createKoiPlateTexture,
  createPorcelainBarTexture,
  createInkFanTexture,
  createOilUmbrellaTexture,
  createCinnabarSealTexture,
  createLotusLeafTexture,
} from './textures3d.js';
import {
  drawKaraokeLyricCanvas,
  drawHudKaraokeRibbon,
  createClipBadgeTexture,
  createTextCardTexture,
} from './overlays3d.js';
import { createSharedGeometries, buildObstacleMesh, buildBridgeMesh } from './props3d.js';
import { BackdropParallaxController } from './backdropParallax.js';
import { getStickerSprite } from './stickers.js';

const SCALE = WORLD_SCALE;
const Z_WALL = CAMERA_V5.zWall;
const Z_STICKER = CAMERA_V5.zSticker;
const Z_LYRIC = CAMERA_V5.zLyric;

export class ThreeMarbleRenderer {
  constructor(canvas, initialStage = STAGE_PROFILES['9:16']) {
    this.canvas = canvas;
    this.stage = resolveStageProfile(initialStage);
    this.rigId = 'studio-oblique-24';
    this.zPlay = CAMERA_V5.zPlay;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true, // Needed for PNG snapshots & Playwright offline capture
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.stage.width, this.stage.height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f6f0df');

    // Bake Studio Softbox IBL via PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = createStudioRoomEnvironment();
    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    // Multi-Aspect Telephoto Studio Camera (added to scene so HUD overlays stay pixel-aligned!)
    const initRig = getCameraRig(this.rigId);
    this.camera = new THREE.PerspectiveCamera(
      initRig.fovDeg ?? this.stage.fovDeg,
      this.stage.width / this.stage.height,
      1,
      160
    );
    const halfH = this.stage.height * SCALE * 0.5;
    this.camDist = halfH / Math.tan(THREE.MathUtils.degToRad((initRig.fovDeg ?? this.stage.fovDeg) * 0.5));
    this.camera.position.set(0, -halfH, this.zPlay + this.camDist);
    this.scene.add(this.camera);

    // Calibrated Studio Softbox Lighting + VSM Feathered Soft Shadows
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0xeae4da, 0.92);
    this.scene.add(this.hemiLight);

    this.lightDir = new THREE.Vector3(-0.48, 0.76, 0.92).normalize();
    this.keyLight = new THREE.DirectionalLight(0xfffef8, 1.82);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.radius = 6.5;
    this.keyLight.shadow.blurSamples = 16;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);
    this.applyShadowFrustum(this.stage);

    this.rimLight = new THREE.DirectionalLight(0xffffff, 0.22);
    this.rimLight.position.set(9, -6, 10);
    this.scene.add(this.rimLight);

    // Dual-layer world-locked & parallax backdrop controller
    this.backdrop = new BackdropParallaxController(this.scene, Z_WALL);

    // Shared gleaming metallic peg materials
    this.chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d8de, metalness: 0.88, roughness: 0.20 });
    this.brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a864, metalness: 0.80, roughness: 0.26 });
    this.bronzeTrackMat = new THREE.MeshStandardMaterial({ color: 0x384d6b, metalness: 0.72, roughness: 0.28 });

    this.geos = createSharedGeometries(CAMERA_V5.zPlay);
    this.porcelainPlateTextures = [
      createPorcelainPlateTexture(0),
      createPorcelainPlateTexture(1),
      createPorcelainPlateTexture(2),
    ];
    this.koiPlateTex = createKoiPlateTexture();
    this.porcelainBarTextures = [
      createPorcelainBarTexture(0),
      createPorcelainBarTexture(1),
    ];
    this.inkFanTex = createInkFanTexture();
    this.oilUmbrellaTex = createOilUmbrellaTexture();
    this.cinnabarSealTex = createCinnabarSealTexture('青花');
    this.lotusLeafTex = createLotusLeafTexture();
    this.radialGlowTex = createRadialGlowTexture();
    this.stickerTexCache = new Map();
    this.materialCache = new Map();

    this.planGroup = null;
    this.obstacleEntries = [];
    this.stickerMeshes = [];
    this.lyricMeshes = [];
    this.endingMesh = null;
    this.endingHeart = null;
    this.clipBadgeMesh = null;
    this.hudSubtitle = null;
    this.plan = null;

    // Swirled physical glass marble + subtle local PointLight + soft trail spheres
    this.marbleGroup = new THREE.Group();
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.11,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 2.2,
    });
    this.marbleMesh = new THREE.Mesh(
      new THREE.SphereGeometry(MARBLE_RADIUS * SCALE, 40, 28),
      this.marbleMat
    );
    this.marbleMesh.castShadow = true;
    this.marbleGroup.add(this.marbleMesh);
    this.ballLight = new THREE.PointLight(0x6ea8ff, 0.45, 2.8, 1.8);
    this.ballLight.position.set(0, 0, -0.22);
    this.marbleGroup.add(this.ballLight);
    this.scene.add(this.marbleGroup);

    this.trailMeshes = [];
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(MARBLE_RADIUS * SCALE * (0.42 + (1 - k / 7) * 0.4), 12, 10),
        new THREE.MeshBasicMaterial({
          color: 0x8cc0ff,
          transparent: true,
          opacity: (1 - k / 7) * 0.24,
          depthWrite: false,
        })
      );
      this.scene.add(m);
      this.trailMeshes.push(m);
    }

    // Dynamic VFX pool (wall-blooming backlight glows + dual concentric impact rings + burst particles)
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.vfxGroup);
    this.wallGlowPool = [];
    const glowPlane = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.radialGlowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(glowPlane, mat);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.vfxGroup.add(mesh);
      this.wallGlowPool.push(mesh);
    }
    this.ringPool = [];
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.geos.rippleRing, mat);
      mesh.visible = false;
      this.vfxGroup.add(mesh);
      this.ringPool.push(mesh);
    }
    this.particlePool = [];
    for (let i = 0; i < 68; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.geos.sparkSphere, mat);
      mesh.visible = false;
      this.vfxGroup.add(mesh);
      this.particlePool.push(mesh);
    }

    // Ambient weather pool (rain streaks / petals / maple leaves / butterflies / hearts)
    this.weatherGroup = new THREE.Group();
    this.scene.add(this.weatherGroup);
    this.rainPool = [];
    for (let i = 0; i < 56; i++) {
      const mesh = new THREE.Mesh(
        this.geos.rainStreak,
        new THREE.MeshBasicMaterial({
          color: 0x5c7ca0,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      );
      mesh.rotation.z = -0.22;
      mesh.visible = false;
      this.weatherGroup.add(mesh);
      this.rainPool.push(mesh);
    }
    this.floatPool = [];
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(
        this.geos.petalGeo,
        new THREE.MeshBasicMaterial({
          color: 0xf8d24c,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      mesh.visible = false;
      this.weatherGroup.add(mesh);
      this.floatPool.push(mesh);
    }

    // Pure-white soft elliptical halo behind active world-space lyric phrase (reaches exact 0.0 alpha inside border — zero rectangular seam or beige stain!)
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 256;
    haloCanvas.height = 128;
    const hctx = haloCanvas.getContext('2d');
    hctx.save();
    hctx.scale(2, 1);
    const hg = hctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    hg.addColorStop(0, 'rgba(255, 255, 255, 0.56)');
    hg.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
    hg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    hctx.fillStyle = hg;
    hctx.fillRect(0, 0, 128, 128);
    hctx.restore();
    const haloTex = new THREE.CanvasTexture(haloCanvas);
    haloTex.colorSpace = THREE.SRGBColorSpace;
    this.activeLyricGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(7.8, 2.5),
      new THREE.MeshBasicMaterial({ map: haloTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })
    );
    this.activeLyricGlow.visible = false;
    this.scene.add(this.activeLyricGlow);

    // Gentle pastel closing fade veil attached directly to camera (oversized for both 9:16 & 16:9!)
    this.fadeVeilMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fbf2f5'),
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    this.fadeVeilMesh = new THREE.Mesh(new THREE.PlaneGeometry(32, 20), this.fadeVeilMat);
    this.fadeVeilMesh.position.set(0, 0, -5);
    this.fadeVeilMesh.renderOrder = 999;
    this.fadeVeilMesh.visible = false;
    this.camera.add(this.fadeVeilMesh);
  }

  applyShadowFrustum(stage) {
    const sf = stage.shadowFrustum || STAGE_PROFILES['9:16'].shadowFrustum;
    this.keyLight.shadow.camera.left = sf.left;
    this.keyLight.shadow.camera.right = sf.right;
    this.keyLight.shadow.camera.top = sf.top;
    this.keyLight.shadow.camera.bottom = sf.bottom;
    this.keyLight.shadow.camera.updateProjectionMatrix();
  }

  resizeToStage(stage, rigId = 'studio-oblique-24') {
    const nextStage = resolveStageProfile(stage);
    const rig = getCameraRig(rigId);
    this.stage = nextStage;
    this.rigId = rigId;
    this.zPlay = rig.zPlay ?? CAMERA_V5.zPlay;

    const fovDeg = rig.fovDeg ?? nextStage.fovDeg;
    this.renderer.setSize(nextStage.width, nextStage.height, false);
    this.camera.fov = fovDeg;
    this.camera.aspect = nextStage.width / nextStage.height;
    this.camera.updateProjectionMatrix();

    const halfH = nextStage.height * SCALE * 0.5;
    this.camDist = halfH / Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    this.applyShadowFrustum(nextStage);
  }

  getClayMaterial(colorHex, roughness = 0.48, flatShading = false) {
    const key = `${colorHex}_${roughness}_${flatShading}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness,
      metalness: 0.04,
      flatShading,
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  getStickerTexture(kind) {
    if (this.stickerTexCache.has(kind)) return this.stickerTexCache.get(kind);
    const spriteCanvas = getStickerSprite(kind);
    const tex = new THREE.CanvasTexture(spriteCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.stickerTexCache.set(kind, tex);
    return tex;
  }

  disposeCameraOverlay(mesh) {
    if (!mesh) return;
    this.camera.remove(mesh);
    if (mesh.material?.map) mesh.material.map.dispose();
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) mesh.material.dispose();
  }

  /** Rebuild 3D scene objects whenever song/theme/mode/stage changes */
  setPlan(plan) {
    if (this.planGroup) {
      this.planGroup.traverse((obj) => {
        if (obj.userData?.disposeTex && obj.material?.map) obj.material.map.dispose();
        if (obj.userData?.disposeGeo && obj.geometry) obj.geometry.dispose();
        if (obj.userData?.disposeMat && obj.material) obj.material.dispose();
        if (obj.userData?.flashMat) obj.userData.flashMat.dispose();
        if (Array.isArray(obj.userData?.extraMats)) {
          obj.userData.extraMats.forEach((m) => m.dispose());
        }
      });
      this.scene.remove(this.planGroup);
    }

    this.disposeCameraOverlay(this.clipBadgeMesh);
    this.clipBadgeMesh = null;
    if (this.hudSubtitle?.mesh) {
      this.disposeCameraOverlay(this.hudSubtitle.mesh);
      this.hudSubtitle = null;
    }

    this.plan = plan;
    const profile = plan.profile || {};
    const stage = resolveStageProfile(plan.stage || profile.stage || STAGE_PROFILES['9:16']);
    const rigId = profile.cameraRig || 'studio-oblique-24';
    this.resizeToStage(stage, rigId);
    this.backdrop.configure({
      backdropStyle: profile.backdropStyle || 'paper-plain',
      parallaxStyle: plan.theme?.parallaxStyle || 'warm-meadow',
    });

    const isLandscape = stage.orientation === 'landscape';
    const isHudLyrics = (profile.lyricLayout || 'world-card') === 'hud-karaoke';
    const zPlay = this.zPlay;

    this.planGroup = new THREE.Group();
    this.obstacleEntries = [];
    this.stickerMeshes = [];
    this.lyricMeshes = [];
    this.endingMesh = null;
    this.endingHeart = null;

    // Update swirled glass marble texture & local PointLight for active theme
    if (this.marbleMat.map) this.marbleMat.map.dispose();
    this.marbleMat.map = createMarbleTexture(plan.theme.marbleColors);
    this.marbleMat.needsUpdate = true;
    this.ballLight.color.set(plan.theme.marbleColors.base || '#2c5fd6');

    const trailColor = new THREE.Color(plan.theme.marbleColors.light || '#7db5ff');
    this.trailMeshes.forEach((m) => m.material.color.copy(trailColor));

    // 1. Opening Cover Title Card (pinned cleanly on opening camera frame!)
    const cover = createTextCardTexture({
      lines: [plan.title || 'Marble Music Studio'],
      subtitle: plan.artist || '',
      highlightColor: plan.theme.titleHighlight,
      isCover: true,
    });
    const coverGeo = new THREE.PlaneGeometry(cover.width, cover.height);
    const coverMat = new THREE.MeshBasicMaterial({ map: cover.tex, transparent: true, depthWrite: false });
    const coverMesh = new THREE.Mesh(coverGeo, coverMat);
    coverMesh.position.set(
      pxToWorldX(plan.coverX ?? stage.width * 0.5, stage),
      pxToWorldY(plan.coverY ?? 360, stage),
      Z_LYRIC
    );
    coverMesh.userData = { disposeTex: true, disposeGeo: true, disposeMat: true };
    this.planGroup.add(coverMesh);

    const propCtx = {
      geos: this.geos,
      isPorcelainTheme: plan.theme?.visualFamily === 'porcelain',
      brassMat: this.brassMat,
      chromeMat: this.chromeMat,
      bronzeTrackMat: this.bronzeTrackMat,
      getClayMaterial: this.getClayMaterial.bind(this),
      porcelainBarTextures: this.porcelainBarTextures,
      porcelainPlateTextures: this.porcelainPlateTextures,
      koiPlateTex: this.koiPlateTex,
      inkFanTex: this.inkFanTex,
      lotusLeafTex: this.lotusLeafTex,
      oilUmbrellaTex: this.oilUmbrellaTex,
      railColor: plan.theme.bridgeRailColor || '#2a2826',
      stage,
      zPlay,
    };

    // 2. Curved 3D Twin-Rail Metallic Bridges
    for (const bridge of plan.bridges) {
      this.planGroup.add(buildBridgeMesh(bridge, propCtx));
    }

    // 3. All 3D Clay / Porcelain Obstacles
    for (const obs of plan.obstacles) {
      const mesh = buildObstacleMesh(obs, propCtx);
      const baseX = pxToWorldX(obs.x, stage);
      const baseY = pxToWorldY(obs.y, stage);
      mesh.position.set(baseX, baseY, zPlay);
      mesh.rotation.z = -obs.angle;
      mesh.scale.setScalar(obs.scaleSeed);
      this.planGroup.add(mesh);
      this.obstacleEntries.push({ obs, mesh, baseX, baseY });
    }

    // 4. Die-Cut White-Border Magazine Stickers (soft wall drop-shadow + hit-reactive jiggle!)
    for (let sIdx = 0; sIdx < plan.stickers.length; sIdx++) {
      const st = plan.stickers[sIdx];
      const tex = this.getStickerTexture(st.kind);
      const dim = 2.34 * st.scale;
      const geo = new THREE.PlaneGeometry(dim, dim);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.03,
        depthWrite: false,
        roughness: 0.68,
        metalness: 0.0,
        envMapIntensity: 0.22,
      });
      const shMat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0x261c14,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });

      const grp = new THREE.Group();
      const shMesh = new THREE.Mesh(geo, shMat);
      shMesh.position.set(0.036, -0.044, -0.004);
      shMesh.renderOrder = 1;
      const faceMesh = new THREE.Mesh(geo, mat);
      faceMesh.receiveShadow = true;
      faceMesh.renderOrder = 2;
      grp.add(shMesh, faceMesh);

      const wx = pxToWorldX(st.x, stage);
      const wy = pxToWorldY(st.y, stage);
      grp.position.set(wx, wy, Z_STICKER + (sIdx % 7) * 0.0005);
      grp.rotation.z = -st.rotation;

      let nearHitTime = null;
      let nearDist = 360;
      for (const obs of plan.obstacles) {
        if (Math.abs(obs.y - st.y) > 360 || Math.abs(obs.x - st.x) > 360) continue;
        const d = Math.hypot(obs.x - st.x, obs.y - st.y);
        if (d < nearDist) {
          nearDist = d;
          nearHitTime = obs.time;
        }
      }

      grp.userData = {
        worldX: wx,
        worldY: wy,
        baseRot: -st.rotation,
        nearHitTime,
        jiggleSign: sIdx % 2 === 0 ? 1 : -1,
      };
      shMesh.userData = { disposeGeo: true, disposeMat: true };
      faceMesh.userData = { disposeMat: true };
      this.planGroup.add(grp);
      this.stickerMeshes.push(grp);
    }

    // 5. Lyric Presentation: either World-Space Editorial Cards (`world-card`) or Camera-Attached HUD Ribbon (`hud-karaoke`)
    const badgeZ = -8.0;
    const fovDeg = getCameraRig(rigId).fovDeg ?? stage.fovDeg;
    const hudHalfH = Math.abs(badgeZ) * Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    const pxToHud = hudHalfH / (stage.height * 0.5);

    if (!isHudLyrics) {
      for (const ly of plan.lyrics) {
        const card = createTextCardTexture({
          lines: ly.lines || [ly.text],
          highlightColor: ly.highlightColor,
          charTimings: ly.charTimings,
          karaokeColor: ly.karaokeColor,
          isCredit: ly.isCredit,
        });
        const geo = new THREE.PlaneGeometry(card.width, card.height);
        const mat = new THREE.MeshBasicMaterial({ map: card.tex, transparent: true, opacity: 0.85, depthWrite: false });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(pxToWorldX(ly.x, stage), pxToWorldY(ly.y, stage), Z_LYRIC);
        mesh.rotation.z = -ly.tilt;
        mesh.renderOrder = 4;
        mesh.userData = {
          disposeTex: true,
          disposeGeo: true,
          disposeMat: true,
          ly,
          worldX: pxToWorldX(ly.x, stage),
          worldY: pxToWorldY(ly.y, stage),
          canvas: ly.charTimings ? card.canvas : null,
          ctx: ly.charTimings ? card.ctx : null,
          tex: ly.charTimings ? card.tex : null,
          karaokeState: 'init',
        };
        this.planGroup.add(mesh);
        this.lyricMeshes.push(mesh);
      }
    } else {
      // Camera-locked bottom cinema karaoke subtitle ribbon (zero motion-sickness in horizontal-runner!)
      const subCanvas = document.createElement('canvas');
      subCanvas.width = 1480;
      subCanvas.height = 152;
      const subCtx = subCanvas.getContext('2d');
      const subTex = new THREE.CanvasTexture(subCanvas);
      subTex.colorSpace = THREE.SRGBColorSpace;
      subTex.anisotropy = 4;

      const subWpx = isLandscape ? 1320 : 960;
      const subHpx = Math.round(subWpx * (subCanvas.height / subCanvas.width));
      const subBottomOffsetPx = isLandscape ? 98 : 230;
      const subY = -(stage.height * 0.5 - subBottomOffsetPx) * pxToHud;

      const subMat = new THREE.MeshBasicMaterial({
        map: subTex,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      const subMesh = new THREE.Mesh(new THREE.PlaneGeometry(subWpx * pxToHud, subHpx * pxToHud), subMat);
      subMesh.position.set(0, subY, badgeZ);
      subMesh.renderOrder = 940;
      subMesh.visible = false;
      this.camera.add(subMesh);
      this.hudSubtitle = {
        mesh: subMesh,
        canvas: subCanvas,
        ctx: subCtx,
        tex: subTex,
        baseY: subY,
        pxToHud,
        lastKey: '',
      };
    }

    // 5b. Camera-Attached Opening Song Title Badge (pixel-aligned horizontal across all rigs & aspects!)
    const badge = createClipBadgeTexture({
      title: plan.title || 'Marble Music Studio',
      artist: plan.artist || '',
      highlightColor: plan.theme.titleHighlight,
      visualFamily: plan.theme?.visualFamily || 'warm',
      sealChar: plan.theme?.sealChar || null,
    });
    const badgeWpx = isLandscape ? 540 : 580;
    const badgeHpx = Math.round(badgeWpx * (112 / 620));
    const badgeTopOffsetPx = isLandscape ? 82 : 118;
    const bGeo = new THREE.PlaneGeometry(badgeWpx * pxToHud, badgeHpx * pxToHud);
    const bMat = new THREE.MeshBasicMaterial({
      map: badge.tex,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const bMesh = new THREE.Mesh(bGeo, bMat);
    const badgeBaseY = (stage.height * 0.5 - badgeTopOffsetPx) * pxToHud;
    const badgeBaseX = isLandscape ? -(stage.width * 0.5 - 320) * pxToHud : 0;
    bMesh.position.set(badgeBaseX, badgeBaseY, badgeZ);
    bMesh.renderOrder = 950;
    bMesh.visible = false;
    bMesh.userData = { baseX: badgeBaseX, baseY: badgeBaseY, pxToHud };
    this.camera.add(bMesh);
    this.clipBadgeMesh = bMesh;

    // 6. Closing Ceremony Card + Decorative 3D Sakura Heart or Cinnabar Seal
    if (plan.endingCard) {
      const ec = plan.endingCard;
      const endCard = createTextCardTexture({
        lines: [ec.title],
        subtitle: ec.subtitle,
        highlightColor: ec.highlightColor,
        isEnding: true,
      });
      const eGeo = new THREE.PlaneGeometry(endCard.width, endCard.height);
      const eMat = new THREE.MeshBasicMaterial({ map: endCard.tex, transparent: true, opacity: 0, depthWrite: false });
      const eMesh = new THREE.Mesh(eGeo, eMat);
      eMesh.position.set(pxToWorldX(ec.x, stage), pxToWorldY(ec.y, stage), Z_LYRIC + 0.02);
      eMesh.userData = { disposeTex: true, disposeGeo: true, disposeMat: true, ec };
      this.planGroup.add(eMesh);
      this.endingMesh = eMesh;

      if (ec.accentType === 'seal') {
        const stoneMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#eadec9'), roughness: 0.42, metalness: 0.04 });
        const faceMat = new THREE.MeshStandardMaterial({ map: this.cinnabarSealTex, roughness: 0.36, metalness: 0.03 });
        const eSeal = new THREE.Mesh(this.geos.sealBlock, [stoneMat, stoneMat, stoneMat, stoneMat, faceMat, stoneMat]);
        eSeal.castShadow = true;
        eSeal.scale.setScalar(0.001);
        eSeal.position.set(pxToWorldX(ec.x, stage), pxToWorldY(ec.y + 185, stage), zPlay);
        eSeal.userData = { extraMats: [stoneMat, faceMat], ec };
        this.planGroup.add(eSeal);
        this.endingHeart = eSeal;
      } else {
        const heartMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#f489a8'), roughness: 0.28, metalness: 0.04 });
        const eHeart = new THREE.Mesh(this.geos.heart, heartMat);
        eHeart.castShadow = true;
        eHeart.scale.setScalar(0.001);
        eHeart.position.set(pxToWorldX(ec.x, stage), pxToWorldY(ec.y + 185, stage), zPlay);
        eHeart.userData = { disposeMat: true, ec };
        this.planGroup.add(eHeart);
        this.endingHeart = eHeart;
      }
    }

    this.scene.add(this.planGroup);
  }

  /** Render one deterministic 3D frame at exact timestamp `time` */
  render(time, options = {}) {
    if (!this.plan) return null;
    const showStickers = options.showStickers ?? true;
    const showLyrics = options.showLyrics ?? true;
    const clipStart = options.clipStart;
    const clipDur = options.clipDur;

    const stage = this.stage;
    const zPlay = this.zPlay;
    const ball = this.plan.evaluateBall(time);
    const camCenterXPx = ball.cameraX ?? stage.width * 0.5;
    const camTopY = ball.cameraY;
    const camWorldX = pxToWorldX(camCenterXPx, stage);
    const camCenterY = pxToWorldY(camTopY + stage.height * 0.5, stage);
    const chapterState = this.plan.getChapterInfo(time);

    // 1. Update dual-layer backdrop + shadow-casting studio key light smoothly with 2D camera!
    const bgCol = new THREE.Color().setRGB(
      chapterState.bgRgb[0] / 255,
      chapterState.bgRgb[1] / 255,
      chapterState.bgRgb[2] / 255,
      THREE.SRGBColorSpace
    );
    this.scene.background.copy(bgCol);
    this.backdrop.update(camWorldX, camCenterY, bgCol);

    this.keyLight.position.set(camWorldX, camCenterY, Z_WALL).addScaledVector(this.lightDir, 38);
    this.keyLight.target.position.set(camWorldX, camCenterY, Z_WALL);
    this.keyLight.target.updateMatrixWorld();

    const visHalfX = stage.worldWidth * 0.5 + 8.5;
    const visHalfY = stage.worldHeight * 0.5 + 6.5;
    const visMinX = camWorldX - visHalfX;
    const visMaxX = camWorldX + visHalfX;
    const visMinY = camCenterY - visHalfY;
    const visMaxY = camCenterY + visHalfY;

    // 2. 2D Visibility culling & spring recoil on 3D obstacles + bespoke tactile reactions
    const activeVfx = [];
    const activeGlows = [];
    let camShakeX = 0;
    let camShakeY = 0;
    let camPunch = 0;
    const clayJiggleTypes = new Set(['strawberry', 'drum', 'heart', 'peony', 'flower', 'tomato', 'cloud']);

    for (let i = 0; i < this.obstacleEntries.length; i++) {
      const { obs, mesh, baseX, baseY } = this.obstacleEntries[i];
      const inView = baseX >= visMinX && baseX <= visMaxX && baseY >= visMinY && baseY <= visMaxY;
      mesh.visible = inView;
      if (!inView) continue;

      const dt = time - obs.time;
      if (mesh.userData.fanPivot) {
        if (dt < 0) {
          mesh.userData.fanPivot.scale.set(0.84, 0.96, 1);
        } else if (dt < 0.38) {
          const p = Math.min(1, dt / 0.14);
          const snap = 1 - Math.pow(1 - p, 3);
          const ring = Math.sin(dt * 30) * Math.exp(-dt * 12) * 0.095;
          mesh.userData.fanPivot.scale.set(0.84 + 0.16 * snap + ring, 0.96 + 0.04 * snap + ring * 0.35, 1);
        } else {
          mesh.userData.fanPivot.scale.set(1, 1, 1);
        }
      }

      if (dt >= 0 && dt < 0.95) {
        activeGlows.push({ obs, dt, baseX, baseY });
      }

      if (dt >= 0 && dt < 0.58) {
        const decay = Math.exp(-dt * 10.5);
        const springBoost = obs.isSpringPad ? 1.38 : 1.0;
        const amp = (obs.isStrong ? 0.21 : 0.13) * (0.75 + obs.strength * 0.35) * springBoost;
        const recoil = Math.sin(dt * 36) * decay * amp;
        const wobble = Math.sin(dt * 28) * decay * (obs.isStrong ? 0.16 : 0.10);
        const flash = Math.max(0, 1 - dt / 0.22);

        mesh.position.set(baseX - obs.nx * recoil, baseY + obs.ny * recoil, zPlay);
        mesh.rotation.z = -(obs.angle + wobble);

        if (clayJiggleTypes.has(obs.type)) {
          const jig = Math.sin(dt * 38) * Math.exp(-dt * 13) * (obs.isStrong ? 0.13 : 0.085);
          mesh.scale.set(obs.scaleSeed * (1 + jig), obs.scaleSeed * (1 - jig * 0.82), obs.scaleSeed * (1 + jig * 0.45));
        } else {
          const chime = Math.sin(dt * 44) * Math.exp(-dt * 16) * (obs.isStrong ? 0.055 : 0.035);
          mesh.scale.set(obs.scaleSeed * (1 + chime), obs.scaleSeed * (1 - chime * 0.6), obs.scaleSeed * (1 + chime * 0.3));
        }

        if (mesh.userData.flashMat) {
          mesh.userData.flashMat.emissive.setHex(obs.type === 'chopinKey' ? 0xffe4aa : 0xffffff);
          mesh.userData.flashMat.emissiveIntensity = flash * (obs.type === 'chopinKey' ? 0.56 : 0.40);
        }
        if (mesh.userData.leftWing && mesh.userData.rightWing) {
          const flapAngle = Math.sin(dt * 34) * decay * 0.68;
          mesh.userData.rightWing.rotation.y = -flapAngle;
          mesh.userData.leftWing.rotation.y = flapAngle;
        }
        if (mesh.userData.koiGroup) {
          const baseYaw = (((obs.id * 19) % 7) - 3) * 0.09;
          mesh.userData.koiGroup.rotation.z = baseYaw + Math.sin(dt * 34) * decay * 0.34;
          mesh.userData.koiGroup.rotation.x = Math.sin(dt * 26) * decay * 0.22;
          mesh.userData.koiGroup.position.z = 0.188 + Math.max(0, Math.sin(dt * 22)) * decay * 0.14;
        }
        if (mesh.userData.canopyMesh) {
          mesh.userData.canopyMesh.rotation.y = Math.sin(dt * 20) * Math.exp(-dt * 6.5) * (obs.isStrong ? 0.68 : 0.46);
          const dome = Math.sin(dt * 34) * Math.exp(-dt * 13) * 0.11;
          mesh.userData.canopyMesh.scale.set(1 + dome * 0.7, 1 - dome, 1 + dome * 0.7);
        }
        if (mesh.userData.dewDrops) {
          for (let dIdx = 0; dIdx < mesh.userData.dewDrops.length; dIdx++) {
            const d = mesh.userData.dewDrops[dIdx];
            const arcT = Math.min(1, dt / 0.42);
            const hop = Math.sin(arcT * Math.PI) * (dIdx === 0 ? 0.30 : 0.22);
            const dir = dIdx === 0 ? -1 : 1;
            d.mesh.position.set(
              d.bx + dir * arcT * 0.14 * (1 - arcT * 0.35),
              d.by + hop * 0.55,
              d.bz + hop * 0.85
            );
            const stretch = 1 + hop * 0.45;
            d.mesh.scale.set(d.sc / Math.sqrt(stretch), d.sc * stretch, d.sc * 0.68);
          }
        }

        if (dt < 0.14) {
          const imp = Math.sin(dt * 48) * Math.exp(-dt * 26) * (obs.isStrong ? 0.018 : 0.007);
          camShakeX -= obs.nx * imp;
          camShakeY += obs.ny * imp;
        }
        if (obs.isStrong && dt < 0.35) {
          const p = 0.012 * Math.min(1.0, 0.65 + obs.strength * 0.45) * Math.exp(-dt / 0.11);
          if (p > camPunch) camPunch = p;
        }
        if (dt < 0.70 && activeVfx.length < 7) {
          activeVfx.push({ obs, dt });
        }
      } else {
        mesh.position.set(baseX, baseY, zPlay);
        mesh.rotation.z = -obs.angle;
        mesh.scale.setScalar(obs.scaleSeed);
        if (mesh.userData.flashMat && mesh.userData.flashMat.emissiveIntensity > 0) {
          mesh.userData.flashMat.emissiveIntensity = 0;
        }
        if (mesh.userData.leftWing) {
          mesh.userData.leftWing.rotation.y = 0;
          mesh.userData.rightWing.rotation.y = 0;
        }
        if (mesh.userData.koiGroup) {
          mesh.userData.koiGroup.rotation.z = (((obs.id * 19) % 7) - 3) * 0.09;
          mesh.userData.koiGroup.rotation.x = 0;
          mesh.userData.koiGroup.position.z = 0.188;
        }
        if (mesh.userData.canopyMesh) {
          mesh.userData.canopyMesh.rotation.y = 0;
          mesh.userData.canopyMesh.scale.set(1, 1, 1);
        }
        if (mesh.userData.dewDrops) {
          for (const d of mesh.userData.dewDrops) {
            d.mesh.position.set(d.bx, d.by, d.bz);
            d.mesh.scale.set(d.sc, d.sc, d.sc * 0.68);
          }
        }
      }
    }

    // Apply Multi-Rig 3D Studio Camera Pose
    camShakeX = Math.max(-0.020, Math.min(0.020, camShakeX));
    camShakeY = Math.max(-0.020, Math.min(0.020, camShakeY));
    const camPose = computeCameraPose(time, camCenterXPx, camTopY, {
      stage,
      rigId: this.rigId,
      punch: camPunch,
      shakeX: camShakeX,
      shakeY: camShakeY,
    });
    this.camera.position.set(camPose.eye[0], camPose.eye[1], camPose.eye[2]);
    this.camera.up.set(camPose.upHint[0], camPose.upHint[1], camPose.upHint[2]);
    this.camera.lookAt(camPose.target[0], camPose.target[1], camPose.target[2]);

    // 2b. Wall-Blooming Soft Impact Backlight Halos
    activeGlows.sort((a, b) => a.dt - b.dt);
    for (let i = 0; i < this.wallGlowPool.length; i++) {
      const gMesh = this.wallGlowPool[i];
      const e = activeGlows[i];
      if (!e) {
        gMesh.visible = false;
        continue;
      }
      const isBar = e.obs.type === 'xylophone' || e.obs.type === 'porcelainBar' || e.obs.type === 'chopinKey' || e.obs.type === 'drum';
      const env = e.dt < 0.15 ? 1.0 : Math.exp(-(e.dt - 0.15) / 0.30);
      const op = (isBar ? 0.52 : 0.36) * (0.65 + 0.45 * e.obs.strength) * env;
      if (op < 0.01) {
        gMesh.visible = false;
        continue;
      }
      gMesh.visible = true;
      gMesh.position.set(e.baseX + 0.24, e.baseY - 0.36, Z_WALL + 0.025 + i * 0.001);
      gMesh.scale.setScalar((isBar ? 3.5 : 3.0) + e.dt * 1.55);
      gMesh.material.color.set(e.obs.color).lerp(new THREE.Color(0xffffff), 0.12);
      gMesh.material.opacity = op;
    }

    // 3. Stickers (2D culling + hit-reactive physical jiggle!)
    for (let i = 0; i < this.stickerMeshes.length; i++) {
      const m = this.stickerMeshes[i];
      const { worldX: wx, worldY: wy, baseRot, nearHitTime, jiggleSign } = m.userData;
      const vis = showStickers && wx >= visMinX && wx <= visMaxX && wy >= visMinY && wy <= visMaxY;
      m.visible = vis;
      if (vis) {
        let rot = baseRot;
        let sc = 1.0;
        if (nearHitTime != null) {
          const age = time - nearHitTime;
          if (age > 0 && age < 1.3) {
            rot += jiggleSign * 0.13 * Math.exp(-age * 4.8) * Math.sin(age * 18);
            sc += 0.10 * Math.exp(-age * 6.5);
          }
        }
        m.rotation.z = rot;
        m.scale.setScalar(sc);
      }
    }

    // 3b. Lyrics: World Cards OR HUD Cinema Karaoke Subtitle Ribbon
    let activeLyricMesh = null;
    let highestVisibleLyricTopPx = 9999;
    const isMidClipMode = clipStart != null && clipDur != null && clipStart > 1.5;

    if (this.hudSubtitle) {
      // HUD Karaoke mode (`horizontal-runner`): find active lyric line cleanly by timestamp
      let curLy = null;
      if (showLyrics && this.plan.lyrics?.length) {
        for (let i = 0; i < this.plan.lyrics.length; i++) {
          const ly = this.plan.lyrics[i];
          if (ly.isCredit) continue;
          const endT = ly.endTime || ly.time + 4.5;
          if (time >= ly.time - 0.25 && time <= endT + 0.35) {
            curLy = ly;
            break;
          }
        }
      }
      if (curLy) {
        const endT = curLy.endTime || curLy.time + 4.5;
        let op = 1.0;
        if (time < curLy.time) op = Math.max(0, Math.min(1, (time - (curLy.time - 0.25)) / 0.25));
        else if (time > endT) op = Math.max(0, Math.min(1, 1 - (time - endT) / 0.35));
        const key = `${curLy.id}_${Math.round(time * 60)}`;
        if (this.hudSubtitle.lastKey !== key) {
          drawHudKaraokeRibbon(
            this.hudSubtitle.ctx,
            this.hudSubtitle.canvas,
            curLy,
            time,
            this.plan.theme?.visualFamily === 'porcelain'
          );
          this.hudSubtitle.tex.needsUpdate = true;
          this.hudSubtitle.lastKey = key;
        }
        this.hudSubtitle.mesh.visible = op > 0.01;
        this.hudSubtitle.mesh.material.opacity = op;
      } else {
        this.hudSubtitle.mesh.visible = false;
      }
      this.activeLyricGlow.visible = false;
    } else {
      for (let i = 0; i < this.lyricMeshes.length; i++) {
        const m = this.lyricMeshes[i];
        const ly = m.userData.ly;
        const wx = m.userData.worldX;
        const wy = m.userData.worldY;
        const isStalePreClip = isMidClipMode && (ly.endTime || ly.time + 4) < clipStart + 0.25;
        m.visible = !isStalePreClip && showLyrics && wx >= visMinX && wx <= visMaxX && wy >= visMinY && wy <= visMaxY;
        if (m.visible) {
          if (isMidClipMode && time - clipStart >= -0.05 && time - clipStart <= 2.8) {
            const halfH = ly.lines.length > 1 ? 82 : 52;
            const topProj = projectWorldPxToScreen(ly.x, ly.y - halfH, Z_LYRIC, camPose);
            const botProj = projectWorldPxToScreen(ly.x, ly.y + halfH, Z_LYRIC, camPose);
            if (botProj.y > 40 && topProj.y < highestVisibleLyricTopPx) {
              highestVisibleLyricTopPx = topProj.y;
            }
          }

          if (ly.charTimings && m.userData.ctx && m.userData.tex) {
            const firstRow = ly.charTimings[0];
            const lastRow = ly.charTimings[ly.charTimings.length - 1];
            const firstT = firstRow?.[0]?.t0 ?? ly.time;
            const lastT = lastRow?.[lastRow.length - 1]?.t0 ?? ly.endTime;
            let targetState;
            let drawTime;
            if (time < firstT - 0.05) {
              targetState = 'unsung';
              drawTime = firstT - 1.0;
            } else if (time > lastT + 0.55) {
              targetState = 'sung';
              drawTime = lastT + 1.0;
            } else {
              targetState = `t_${Math.round(time * 60)}`;
              drawTime = time;
            }
            if (m.userData.karaokeState !== targetState) {
              drawKaraokeLyricCanvas(
                m.userData.ctx,
                m.userData.canvas,
                {
                  lines: ly.lines || [ly.text],
                  highlightColor: ly.highlightColor,
                  charTimings: ly.charTimings,
                  karaokeColor: ly.karaokeColor,
                },
                drawTime
              );
              m.userData.tex.needsUpdate = true;
              m.userData.karaokeState = targetState;
            }
          }

          const endT = ly.endTime || ly.time + 5.0;
          const baseScale = ly.scale || 1.0;
          const isActive = !ly.isCredit && time >= ly.time - 0.18 && time <= endT + 0.15;
          if (isActive) {
            const prog = Math.min(1, Math.max(0, (time - (ly.time - 0.18)) / 0.35));
            const ease = prog * prog * (3 - 2 * prog);
            const breathe = baseScale * (1 + 0.038 * ease + Math.sin((time - ly.time) * 3.6) * 0.010 * ease);
            m.scale.setScalar(breathe);
            m.material.opacity = 0.86 + 0.14 * ease;
            activeLyricMesh = m;
          } else {
            m.scale.setScalar(baseScale * (time < ly.time ? 0.985 : 1.0));
            m.material.opacity = time < ly.time ? 0.80 : 0.92;
          }
        }
      }
      if (activeLyricMesh && showLyrics) {
        this.activeLyricGlow.visible = true;
        this.activeLyricGlow.position.set(activeLyricMesh.position.x, activeLyricMesh.position.y, Z_LYRIC - 0.015);
        this.activeLyricGlow.rotation.z = activeLyricMesh.rotation.z;
        // Dynamically harmonize glow tint with current paper tone so paper color crossfades stay 100% spotless!
        this.activeLyricGlow.material.color
          .setRGB(chapterState.bgRgb[0] / 255, chapterState.bgRgb[1] / 255, chapterState.bgRgb[2] / 255)
          .lerp(new THREE.Color(0xffffff), 0.72);
        this.activeLyricGlow.material.opacity = 0.34 + 0.12 * Math.sin(time * 3.8);
      } else {
        this.activeLyricGlow.visible = false;
      }
    }

    // Closing Ceremony Card & Decorative Heart/Seal fade-in
    if (this.endingMesh) {
      const ec = this.endingMesh.userData.ec;
      const dtEnd = time - ec.time;
      const vis = dtEnd >= -0.2;
      this.endingMesh.visible = vis;
      if (vis) {
        const p = Math.min(1, Math.max(0, (dtEnd + 0.2) / 1.5));
        const ease = p * p * (3 - 2 * p);
        this.endingMesh.material.opacity = ease;
        this.endingMesh.scale.setScalar(0.94 + 0.06 * ease);
        if (this.endingHeart) {
          this.endingHeart.visible = true;
          const hScale = 1.05 * ease * (1 + 0.05 * Math.sin(time * 2.6));
          this.endingHeart.scale.setScalar(Math.max(0.001, hScale));
          this.endingHeart.rotation.y = Math.sin(time * 1.4) * 0.28;
        }
      } else if (this.endingHeart) {
        this.endingHeart.visible = false;
      }
    }

    // Camera-attached opening clip badge
    if (this.clipBadgeMesh) {
      if (isMidClipMode) {
        const relT = time - clipStart;
        if (relT >= -0.05 && relT <= 2.75) {
          let op = 1;
          let slidePx = 0;
          if (relT < 0.35) {
            const p = Math.max(0, relT / 0.35);
            const e = p * p * (3 - 2 * p);
            op = e;
            slidePx = (1 - e) * 22;
          } else if (relT > 2.05) {
            const p = Math.min(1, (relT - 2.05) / 0.70);
            const e = p * p * (3 - 2 * p);
            op = 1 - e;
            slidePx = -e * 18;
          }
          if (!this.hudSubtitle && highestVisibleLyricTopPx < 228) {
            const clearFade = Math.max(0, Math.min(1, (highestVisibleLyricTopPx - 182) / 46));
            op *= clearFade;
          }
          this.clipBadgeMesh.visible = op > 0.01;
          this.clipBadgeMesh.position.y =
            this.clipBadgeMesh.userData.baseY + slidePx * this.clipBadgeMesh.userData.pxToHud;
          this.clipBadgeMesh.material.opacity = op;
        } else {
          this.clipBadgeMesh.visible = false;
        }
      } else {
        this.clipBadgeMesh.visible = false;
      }
    }

    // Gentle pastel closing veil (only on full/highlight clips >= 15s, never washing out 6s critic previews!)
    const timeRemaining = this.plan.duration - time;
    const clipRemain =
      clipStart != null && clipDur != null && clipDur >= 15 && clipDur < this.plan.duration - 4
        ? clipStart + clipDur - time
        : Infinity;
    let veilFactor = 0;
    if (timeRemaining < 1.65 && this.plan.duration > 20) {
      const f = Math.min(1, Math.max(0, (1.65 - timeRemaining) / 1.65));
      veilFactor = Math.max(veilFactor, f * f * 0.62);
    }
    if (clipRemain < 1.25 && clipRemain > -0.2) {
      const f = Math.min(1, Math.max(0, (1.25 - clipRemain) / 1.25));
      veilFactor = Math.max(veilFactor, f * f * 0.80);
    }
    if (veilFactor > 0.002) {
      this.fadeVeilMesh.visible = true;
      const veilTint = this.plan.theme.endingVeilColor || '#fff9fb';
      this.fadeVeilMat.color.copy(bgCol).lerp(new THREE.Color(veilTint), 0.55);
      this.fadeVeilMat.opacity = veilFactor;
    } else {
      this.fadeVeilMesh.visible = false;
    }

    // 4. Update Swirled Glass Marble + 3-Phase Squash-and-Stretch + Velocity Stretch + Trail
    const bx = pxToWorldX(ball.x, stage);
    const by = pxToWorldY(ball.y, stage);
    this.marbleGroup.position.set(bx, by, zPlay);

    let squash = 0;
    let impactAng = 0;
    let hitFound = false;
    for (let i = 0; i < activeVfx.length; i++) {
      const { obs, dt } = activeVfx[i];
      if (dt >= 0 && dt < 0.19) {
        if (dt < 0.085) {
          squash = Math.sin((1 - dt / 0.085) * Math.PI * 0.5) * (obs.isStrong ? 0.28 : 0.20);
        } else {
          const rp = (dt - 0.085) / 0.105;
          squash = -Math.sin(rp * Math.PI) * (obs.isStrong ? 0.11 : 0.075);
        }
        impactAng = -obs.angle;
        hitFound = true;
        break;
      }
    }
    if (!hitFound && !ball.isResting) {
      const prevSample = this.plan.evaluateBall(Math.max(0, time - 0.016));
      const dvx = (ball.x - prevSample.x) / 0.016;
      const dvy = (ball.y - prevSample.y) / 0.016;
      const spd = Math.hypot(dvx, dvy);
      if (spd > 420) {
        const stretch = Math.min(0.055, ((spd - 420) / 1400) * 0.055);
        squash = -stretch;
        impactAng = Math.atan2(-dvy, dvx) - Math.PI * 0.5;
      }
    }
    this.marbleGroup.rotation.z = impactAng;
    this.marbleGroup.scale.set(1 + squash, 1 - squash * 0.88, 1 + squash * 0.42);
    this.marbleMesh.rotation.set(ball.roll * 0.45, ball.roll * 0.85, -ball.roll * 0.6);

    const hideTrail = Boolean(ball.isResting);
    for (let k = 0; k < this.trailMeshes.length; k++) {
      this.trailMeshes[k].visible = !hideTrail;
      if (!hideTrail) {
        const past = this.plan.evaluateBall(Math.max(0, time - (k + 1) * 0.018));
        this.trailMeshes[k].position.set(pxToWorldX(past.x, stage), pxToWorldY(past.y, stage), zPlay - 0.04);
      }
    }

    // 5. Deterministic Dual Concentric Impact Rings & Burst Particles
    let rCursor = 0;
    let pCursor = 0;
    for (let i = 0; i < activeVfx.length && rCursor < this.ringPool.length; i++) {
      const { obs, dt } = activeVfx[i];
      const prog = dt / 0.68;
      const alpha = (1 - prog) * (1 - prog);
      const hx = pxToWorldX(obs.hitX, stage);
      const hy = pxToWorldY(obs.hitY, stage);
      const ringCol =
        obs.type === 'chopinKey' ? '#a67b35' :
        obs.splashType === 'droplets' ? '#5c84b8' :
        obs.splashType === 'inkSplash' ? '#3a72b8' :
        obs.splashType === 'peonyPetals' ? '#d8a6b4' :
        obs.color;

      const ring = this.ringPool[rCursor++];
      ring.visible = true;
      ring.position.set(hx, hy, zPlay + 0.16);
      ring.scale.setScalar(0.8 + prog * (obs.isStrong || obs.type === 'chopinKey' ? 4.1 : 2.9));
      ring.material.color.set(ringCol);
      ring.material.opacity = alpha * (obs.type === 'chopinKey' ? 0.96 : 0.84);

      if ((obs.isStrong || obs.type === 'chopinKey' || obs.type === 'koiBowl' || obs.type === 'porcelain' || obs.type === 'lotus') && dt >= 0.055 && rCursor < this.ringPool.length) {
        const dt2 = dt - 0.055;
        const p2 = Math.min(1, dt2 / 0.62);
        const a2 = (1 - p2) * (1 - p2);
        const ring2 = this.ringPool[rCursor++];
        ring2.visible = true;
        ring2.position.set(hx, hy, zPlay + 0.15);
        ring2.scale.setScalar(0.65 + p2 * 3.1);
        ring2.material.color.set(ringCol);
        ring2.material.opacity = a2 * 0.50;
      }

      const wantParticles = (obs.isStrong || obs.type === 'chopinKey') ? 8 : 5;
      const count = Math.min(wantParticles, this.particlePool.length - pCursor);
      const isNocturneTheme = this.plan?.theme?.visualFamily === 'nocturne';
      for (let p = 0; p < count; p++) {
        const pm = this.particlePool[pCursor++];
        const seed = obs.id * 31 + p * 17;
        const spread = ((seed % 100) / 100 - 0.5) * 2.25;
        const spd = 1.45 + ((seed * 7) % 145) * 0.012;
        const vx = Math.sin(spread) * spd;
        const vy = Math.abs(Math.cos(spread)) * spd + 0.72;
        pm.visible = true;
        pm.position.set(hx + vx * dt, hy + vy * dt - 2.6 * dt * dt, zPlay + 0.22);
        pm.scale.setScalar((obs.type === 'chopinKey' ? 1.18 : 1.02) - prog * 0.56);
        const col =
          obs.type === 'chopinKey' ? (p % 2 === 0 ? '#cfa65c' : '#334670') :
          obs.splashType === 'droplets' ? (isNocturneTheme ? (p % 2 === 0 ? '#5c7aa6' : '#a4b8d6') : '#5bb2f7') :
          obs.splashType === 'inkSplash' ? (p % 2 === 0 ? '#2b5ea3' : '#96c2eb') :
          obs.splashType === 'peonyPetals' ? (p % 2 === 0 ? '#e8c8d1' : '#f8f0f2') :
          obs.splashType === 'petals' ? '#f8d24c' :
          obs.splashType === 'hearts' ? (isNocturneTheme ? (p % 2 === 0 ? '#9c2842' : '#d6a4b0') : (p % 2 === 0 ? '#f48aa8' : '#e85353')) :
          obs.splashType === 'berries' ? '#ff6f80' :
          obs.color;
        pm.material.color.set(col);
        pm.material.opacity = alpha * 0.94;
      }
    }
    for (let k = rCursor; k < this.ringPool.length; k++) this.ringPool[k].visible = false;
    for (let k = pCursor; k < this.particlePool.length; k++) this.particlePool[k].visible = false;

    // 6. 3D Ambient Weather wrapped cleanly in a stage-aware world box
    const modPos = (a, n) => ((a % n) + n) % n;
    const amb = chapterState.chapter.ambient;
    const showRain = amb === 'rain' || amb === 'maple' || amb === 'mistRain';
    const weatherSpanX = stage.worldWidth + 8.0;
    const weatherSpanY = stage.worldHeight + 6.0;
    for (let i = 0; i < this.rainPool.length; i++) {
      const m = this.rainPool[i];
      m.visible = showRain;
      if (!showRain) continue;
      m.material.color.set(amb === 'mistRain' ? '#4a76a3' : '#5c7ca0');
      m.material.opacity = amb === 'mistRain' ? 0.25 : 0.30;
      const rawRx = i * 2.39 - time * 2.4;
      const rawRy = i * 1.97 - time * (amb === 'mistRain' ? 10.6 : 12.8);
      const rx = (camWorldX - weatherSpanX * 0.5) + modPos(rawRx - (camWorldX - weatherSpanX * 0.5), weatherSpanX);
      const ry = (camCenterY - weatherSpanY * 0.5) + modPos(rawRy - (camCenterY - weatherSpanY * 0.5), weatherSpanY);
      m.position.set(rx, ry, zPlay + 0.45 + (i % 5) * 0.22);
    }

    const showFloat =
      amb === 'petals' ||
      amb === 'maple' ||
      amb === 'hearts' ||
      amb === 'butterflies' ||
      amb === 'sparkles' ||
      amb === 'inkPetals' ||
      amb === 'peonyPetals';
    for (let i = 0; i < this.floatPool.length; i++) {
      const m = this.floatPool[i];
      m.visible = showFloat;
      if (!showFloat) continue;
      const upDir = amb === 'hearts' || amb === 'butterflies';
      const rawFx = i * 1.73 + Math.sin(time * 0.9 + i) * 0.7 - time * 0.32;
      const rawFy = i * 2.11 + (upDir ? time * 0.78 : -time * 1.05);
      const fx = (camWorldX - weatherSpanX * 0.5) + modPos(rawFx - (camWorldX - weatherSpanX * 0.5), weatherSpanX);
      const fy = (camCenterY - weatherSpanY * 0.5) + modPos(rawFy - (camCenterY - weatherSpanY * 0.5), weatherSpanY);
      m.position.set(fx, fy, zPlay + 0.40 + (i % 4) * 0.22);
      m.rotation.set(time * 1.2 + i, time * 1.6 + i * 0.7, time * 0.9 + i);
      if (amb === 'maple') {
        m.material.color.set(i % 2 === 0 ? '#e87542' : '#f4ae48');
        m.scale.set(1.5, 0.9, 1);
      } else if (amb === 'inkPetals') {
        m.material.color.set(i % 3 === 0 ? '#3a6eb0' : i % 3 === 1 ? '#8ab7e2' : '#eef5fc');
        m.scale.set(1.35, 0.72, 1);
      } else if (amb === 'peonyPetals') {
        m.material.color.set(i % 2 === 0 ? '#f3b2c3' : '#fbe2e9');
        m.scale.set(1.35, 0.80, 1);
      } else if (amb === 'hearts') {
        const isNocturne = this.plan?.theme?.visualFamily === 'nocturne';
        m.material.color.set(isNocturne ? (i % 2 === 0 ? '#9c2842' : '#d6b4be') : (i % 2 === 0 ? '#f492b0' : '#e85c6c'));
        m.scale.set(1.15, 1.15, 1);
      } else if (amb === 'butterflies') {
        const wing = 0.55 + 0.45 * Math.abs(Math.sin(time * 8 + i));
        m.material.color.set(i % 2 === 0 ? '#82baf8' : '#b298f6');
        m.scale.set(1.4 * wing, 0.9, 1);
      } else if (amb === 'sparkles') {
        m.material.color.set('#ffe27a');
        m.scale.set(0.8, 0.8, 1);
      } else {
        m.material.color.set(i % 3 === 0 ? '#f6b2c6' : '#f8d44a');
        m.scale.set(1.3, 0.65, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
    return chapterState;
  }
}
