/**
 * V6.0 Dual-Layer World-Locked & Parallax Backdrop Controller (`backdropParallax.js`).
 *
 * Styles:
 *  - `paper-plain`: Classic V5 Xuan-paper / warm journal grain (exact zero-regression baseline)
 *  - `paper-grid`: World-locked architectural ledger dot-grid + measure lines (strong horizontal cue!)
 *  - `parallax-journal`: World-locked grid/paper + 0.35× parallax theme horizon silhouettes
 *    (Song ink-wash misty hills for `ink-hills`, sunlit meadow & clouds for `warm-meadow`)
 */

import * as THREE from 'three';
import {
  createPaperTexture,
  createJournalGridTexture,
  createParallaxHorizonTexture,
} from './textures3d.js';

const WALL_W = 110;
const WALL_H = 60;

export class BackdropParallaxController {
  constructor(scene, zWall = 0.0) {
    this.scene = scene;
    this.zWall = zWall;
    this.style = 'paper-plain';
    this.parallaxStyle = 'warm-meadow';

    this.paperTex = createPaperTexture();
    // Exact V5 repeat density (0.4 repeats / world unit) scaled cleanly to 110×60 plane
    this.paperTex.repeat.set(WALL_W * 0.4, WALL_H * 0.4);

    this.gridTex = createJournalGridTexture();
    // 1 major grid square = 3.2 world units (320px) -> crisp measure rhythm during horizontal glide!
    this.gridTex.repeat.set(WALL_W / 3.2, WALL_H / 3.2);

    this.backdropMat = new THREE.MeshStandardMaterial({
      color: 0xf6f0df,
      map: this.paperTex,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.16,
    });
    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W, WALL_H), this.backdropMat);
    this.backdropMesh.position.set(0, -9.6, zWall);
    this.backdropMesh.receiveShadow = true;
    this.scene.add(this.backdropMesh);

    // Layer 1: Seamless horizontal parallax distant horizon ribbon (z = zWall + 0.012, non-shadowing, low contrast)
    this.horizonTexCache = new Map();
    this.horizonW = 64;
    this.horizonH = 11.5;
    this.horizonMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.horizonMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.horizonW, this.horizonH), this.horizonMat);
    this.horizonMesh.position.set(0, -9.6, zWall + 0.012);
    this.horizonMesh.renderOrder = 0;
    this.horizonMesh.visible = false;
    this.scene.add(this.horizonMesh);
  }

  getHorizonTexture(parallaxStyle) {
    const key = parallaxStyle === 'ink-hills' ? 'ink-hills' : 'warm-meadow';
    if (!this.horizonTexCache.has(key)) {
      const tex = createParallaxHorizonTexture(key);
      // 1 seamless tile spans 22 world units (2200px) -> majestic unhurried mountain sweep
      tex.repeat.set(this.horizonW / 22.0, 1);
      this.horizonTexCache.set(key, tex);
    }
    return this.horizonTexCache.get(key);
  }

  configure({ backdropStyle = 'paper-plain', parallaxStyle = 'warm-meadow' } = {}) {
    this.style = backdropStyle;
    this.parallaxStyle = parallaxStyle;
    const useGrid = backdropStyle === 'paper-grid' || backdropStyle === 'parallax-journal';
    this.backdropMat.map = useGrid ? this.gridTex : this.paperTex;
    this.backdropMat.needsUpdate = true;

    const showHorizon = backdropStyle === 'parallax-journal';
    this.horizonMesh.visible = showHorizon;
    if (showHorizon) {
      this.horizonMat.map = this.getHorizonTexture(parallaxStyle);
      this.horizonMat.needsUpdate = true;
    }
  }

  update(camWorldX, camCenterY, bgCol) {
    this.backdropMesh.position.set(camWorldX, camCenterY, this.zWall);
    this.backdropMat.color.copy(bgCol);

    if (this.style === 'paper-grid' || this.style === 'parallax-journal') {
      this.gridTex.offset.set(camWorldX / 3.2, camCenterY / 3.2);
    } else {
      this.paperTex.offset.set(camWorldX * 0.4, camCenterY * 0.4);
    }

    if (this.horizonMesh.visible) {
      // Lock distant horizon vertically with subtle vertical parallax and scroll horizontally at 0.34× world speed!
      this.horizonMesh.position.set(camWorldX, camCenterY - 1.4, this.zWall + 0.012);
      if (this.horizonMat.map) {
        this.horizonMat.map.offset.set((camWorldX * 0.34) / 22.0, 0);
      }
    }
  }
}
