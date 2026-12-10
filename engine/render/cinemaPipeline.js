/**
 * Shared Offline/Realtime Cinema Optical Pipeline (`engine/render/cinemaPipeline.js`).
 *
 * Reusable across all 3D templates (M3/M5/M6) so every style shares one battle-tested
 * linear HDR optical backbone instead of copy-pasting EffectComposer / SSR / 7× shutter blur:
 *  1. 4×MSAA Linear HalfFloat HDR Scene RenderTarget + EffectComposer + RenderPass
 *  2. Optional 0.65× Selective Wet-Surface SSRPass + Safe-Zone-Feathered Blend Shader
 *  3. Optional 7× Linear HDR Shutter Motion-Blur Accumulator (`cosine` or `trailing` shutter)
 *  4. Single Post-Accumulation Selective UnrealBloomPass (zero 7× bloom overhead!)
 *  5. Optional 35mm Organic Film Grain + Breathing Radial Vignette + Selective Desaturation Pass
 *  6. ACES Filmic + sRGB OutputPass
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SSRPass } from 'three/addons/postprocessing/SSRPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class CinemaOpticalPipeline {
  constructor(renderer, scene, camera, stage, opts = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.width = stage.width;
    this.height = stage.height;

    const samples = opts.msaaSamples ?? 4;
    this.ssrScale = opts.ssrScale ?? 0.65;
    this.enableSSR = Boolean(opts.enableSSR);
    this.enableFilmGrade = Boolean(opts.enableFilmGrade);

    // 1. 4×MSAA Linear HalfFloat HDR Scene Composer
    this.renderTarget = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
      samples,
    });
    this.composer = new EffectComposer(this.renderer, this.renderTarget);
    this.composer.setPixelRatio(1);
    this.composer.setSize(this.width, this.height);
    this.composer.renderToScreen = false;
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    // 2. Optional Selective Wet-Surface SSR (0.65× resolution + safe-zone feather)
    this.ssrPass = null;
    this.ssrOutTarget = null;
    this.ssrBlendPass = null;
    if (this.enableSSR) {
      const ssrW = Math.max(256, Math.round(this.width * this.ssrScale));
      const ssrH = Math.max(256, Math.round(this.height * this.ssrScale));
      this.ssrPass = new SSRPass({
        renderer: this.renderer,
        scene: this.scene,
        camera: this.camera,
        width: ssrW,
        height: ssrH,
        selects: [],
        bouncing: false,
        groundReflector: null,
      });
      this.ssrPass.output = SSRPass.OUTPUT.SSR;
      this.ssrPass.opacity = opts.ssrOpacity ?? 0.56;
      this.ssrPass.maxDistance = opts.ssrMaxDistance ?? 20;
      this.ssrPass.thickness = opts.ssrThickness ?? 0.09;
      this.ssrPass.blur = true;
      this.ssrPass.fresnel = true;
      this.ssrPass.distanceAttenuation = true;
      for (const rt of [this.ssrPass.ssrRenderTarget, this.ssrPass.blurRenderTarget, this.ssrPass.blurRenderTarget2]) {
        rt.texture.minFilter = THREE.LinearFilter;
        rt.texture.magFilter = THREE.LinearFilter;
      }
      this.ssrOutTarget = new THREE.WebGLRenderTarget(ssrW, ssrH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        type: THREE.HalfFloatType,
        depthBuffer: false,
      });

      this.ssrBlendPass = new ShaderPass({
        uniforms: {
          tDiffuse: { value: null },
          tSSR: { value: null },
          uStrength: { value: opts.ssrBlendStrength ?? 0.52 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          uniform sampler2D tSSR;
          uniform float uStrength;
          varying vec2 vUv;
          void main() {
            vec4 base = texture2D(tDiffuse, vUv);
            vec4 ssr = texture2D(tSSR, vUv);
            float subSafe = smoothstep(0.14, 0.28, vUv.y);
            float sideFade = smoothstep(0.04, 0.14, vUv.x) * smoothstep(0.96, 0.86, vUv.x);
            float a = clamp(ssr.a * uStrength * subSafe * sideFade, 0.0, 0.48);
            vec3 refl = min(ssr.rgb, vec3(0.84)) * vec3(0.86, 0.90, 0.96);
            gl_FragColor = vec4(base.rgb + refl * a, base.a);
          }
        `,
      });
      this.ssrBlendPass.uniforms.tSSR.value = this.ssrOutTarget.texture;
      this.composer.addPass(this.ssrBlendPass);
    }

    // 3. Linear HDR Sub-Frame Shutter Motion-Blur Accumulator
    this.accumTarget = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
    this.accumMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uWeight: { value: 1.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uWeight;
        varying vec2 vUv;
        void main() {
          vec4 col = texture2D(tDiffuse, vUv);
          gl_FragColor = vec4(col.rgb * uWeight, 1.0);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.accumQuad = new FullScreenQuad(this.accumMat);

    // 4. Optional 35mm Organic Film Grain + Radial Vignette + Selective Desaturation Pass
    this.filmTarget = null;
    this.filmMat = null;
    this.filmQuad = null;
    if (this.enableFilmGrade) {
      this.filmTarget = new THREE.WebGLRenderTarget(this.width, this.height, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      });
      this.filmMat = new THREE.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: null },
          uTime: { value: 0 },
          uVignette: { value: opts.vignette ?? 0.42 },
          uGrain: { value: opts.grain ?? 0.016 },
          uDesat: { value: 0.0 },
          uSelectiveCrimson: { value: opts.selectiveCrimson ?? 0.0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
        `,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          uniform float uTime;
          uniform float uVignette;
          uniform float uGrain;
          uniform float uDesat;
          uniform float uSelectiveCrimson;
          varying vec2 vUv;
          float hash12(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }
          void main() {
            vec3 col = texture2D(tDiffuse, vUv).rgb;
            vec2 d = (vUv - 0.5) * vec2(1.05, 1.22);
            float vig = 1.0 - smoothstep(0.30, 0.92, dot(d, d)) * uVignette;
            col *= vig;
            float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
            if (uSelectiveCrimson > 0.001) {
              // 35mm Ilford HP5 Silver-Gelatin monochrome: rich midtone ivory/pewter relief, deep obsidian shadows, velvet #9E1422 crimson retention
              float otherMax = max(col.g, col.b);
              float redExcess = col.r - otherMax;
              float redRatio = redExcess / max(col.r, 0.0005);
              float crimMask = smoothstep(0.012, 0.065, redExcess) * smoothstep(0.28, 0.50, redRatio);
              vec3 silver = pow(max(vec3(luma), vec3(0.0)), vec3(1.14)) * vec3(0.95, 0.98, 1.03);
              vec3 wineCrimson = vec3(col.r * 1.08, col.g * 0.16, col.b * 0.22);
              vec3 graded = mix(silver, wineCrimson, crimMask);
              col = mix(col, graded, clamp(uSelectiveCrimson, 0.0, 1.0));
            }
            col = mix(col, vec3(luma) * vec3(0.94, 0.97, 1.03), uDesat);
            float g = (hash12(vUv * vec2(1080.0, 1920.0) + fract(uTime * 17.31)) - 0.5) * uGrain;
            col = max(vec3(0.0), col + vec3(g) * (0.35 + 0.65 * clamp(luma * 2.5, 0.0, 1.0)));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        depthTest: false,
        depthWrite: false,
      });
      this.filmQuad = new FullScreenQuad(this.filmMat);
    }

    // 5. Restrained Post-Exposure Selective Bloom + ACES Filmic OutputPass
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      opts.bloomStrength ?? 0.22,
      opts.bloomRadius ?? 0.32,
      opts.bloomThreshold ?? 0.86
    );
    this.bloomPass.renderToScreen = false;

    this.outputPass = new OutputPass();
    this.outputPass.renderToScreen = true;
  }

  setSsrSelects(meshes) {
    if (this.ssrPass) {
      this.ssrPass.selects = Array.isArray(meshes) ? meshes : [];
    }
  }

  runSSR() {
    if (!this.ssrPass || !this.ssrOutTarget) return;
    this.ssrPass.ssrMaterial.uniforms['cameraProjectionMatrix'].value.copy(this.camera.projectionMatrix);
    this.ssrPass.ssrMaterial.uniforms['cameraInverseProjectionMatrix'].value.copy(this.camera.projectionMatrixInverse);
    this.ssrPass.render(this.renderer, this.ssrOutTarget);
  }

  setBloomStrength(strength) {
    this.bloomPass.strength = strength;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
    this.accumTarget.setSize(width, height);
    if (this.filmTarget) this.filmTarget.setSize(width, height);
    if (this.ssrPass && this.ssrOutTarget) {
      const ssrW = Math.max(256, Math.round(width * this.ssrScale));
      const ssrH = Math.max(256, Math.round(height * this.ssrScale));
      this.ssrPass.setSize(ssrW, ssrH);
      this.ssrOutTarget.setSize(ssrW, ssrH);
    }
  }

  /** Apply single post-exposure Bloom -> Optional 35mm Film Grade -> ACES sRGB OutputPass. */
  finalizeBuffer(sourceRT, time, filmUniforms = null) {
    this.bloomPass.render(this.renderer, null, sourceRT);
    if (this.enableFilmGrade && this.filmMat && this.filmTarget && this.filmQuad) {
      this.filmMat.uniforms.tDiffuse.value = sourceRT.texture;
      this.filmMat.uniforms.uTime.value = time;
      if (filmUniforms) {
        if (filmUniforms.vignette !== undefined) this.filmMat.uniforms.uVignette.value = filmUniforms.vignette;
        if (filmUniforms.grain !== undefined) this.filmMat.uniforms.uGrain.value = filmUniforms.grain;
        if (filmUniforms.desat !== undefined) this.filmMat.uniforms.uDesat.value = filmUniforms.desat;
        if (filmUniforms.selectiveCrimson !== undefined) {
          this.filmMat.uniforms.uSelectiveCrimson.value = filmUniforms.selectiveCrimson;
        }
      }
      this.renderer.setRenderTarget(this.filmTarget);
      this.filmQuad.render(this.renderer);
      this.outputPass.render(this.renderer, null, this.filmTarget);
    } else {
      this.outputPass.render(this.renderer, null, sourceRT);
    }
  }

  /**
   * Render either 1× fast interactive frame or N× Linear HDR Cinema Shutter Motion-Blur frame.
   *
   * `onSubFrame(subTime, idx, isFinal)` must step scene state & return state metadata.
   * `weightMode`: `'cosine'` (symmetric centered shutter) or `'trailing'` (peaks at exact beat `time`).
   */
  renderFrame({
    time,
    subSamples = 1,
    shutterSec = 0.34 / 60.0,
    weightMode = 'cosine',
    clearAlpha = 1,
    freezeShadowsAfterFirst = false,
    onBeforeAccum = null,
    onSubFrame,
    getFilmUniforms = null,
  }) {
    let finalState = null;

    if (subSamples <= 1) {
      finalState = onSubFrame(time, 0, true);
      this.composer.render();
      const filmU = getFilmUniforms ? getFilmUniforms(finalState) : null;
      this.finalizeBuffer(this.composer.readBuffer, time, filmU);
      return finalState;
    }

    const schedule = [];
    let weightSum = 0;
    if (weightMode === 'trailing') {
      for (let k = 0; k < subSamples; k++) {
        const u = k / (subSamples - 1);
        const w = 0.45 + 0.55 * Math.sin(u * Math.PI * 0.72 + 0.25);
        schedule.push({ off: -shutterSec * (1 - u), w, isKey: k === subSamples - 1 });
        weightSum += w;
      }
    } else {
      const mid = Math.floor(subSamples / 2);
      for (let s = 0; s < subSamples; s++) {
        const u = (s + 0.5) / subSamples;
        const w = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
        const frac = (s / (subSamples - 1)) - 0.5;
        schedule.push({ off: frac * shutterSec, w, isKey: s === mid });
        weightSum += w;
      }
    }

    if (onBeforeAccum) onBeforeAccum(shutterSec);

    const prevAutoClear = this.renderer.autoClear;
    this.renderer.setRenderTarget(this.accumTarget);
    this.renderer.setClearColor(0x000000, clearAlpha);
    this.renderer.clear(true, false, false);

    for (let i = 0; i < schedule.length; i++) {
      const sp = schedule[i];
      const subT = Math.max(0, time + sp.off);
      if (freezeShadowsAfterFirst) {
        this.renderer.shadowMap.autoUpdate = (i === 0);
      }
      const st = onSubFrame(subT, i, sp.isKey);
      if (sp.isKey) finalState = st;

      this.composer.render();

      this.renderer.autoClear = false;
      this.renderer.setRenderTarget(this.accumTarget);
      this.accumMat.uniforms.tDiffuse.value = this.composer.readBuffer.texture;
      this.accumMat.uniforms.uWeight.value = sp.w / weightSum;
      this.accumQuad.render(this.renderer);
      this.renderer.autoClear = prevAutoClear;
    }

    if (freezeShadowsAfterFirst) {
      this.renderer.shadowMap.autoUpdate = true;
    }

    const filmU = getFilmUniforms ? getFilmUniforms(finalState) : null;
    this.finalizeBuffer(this.accumTarget, time, filmU);
    return finalState;
  }

  dispose() {
    this.renderTarget?.dispose();
    this.composer?.dispose();
    this.ssrPass?.dispose();
    this.ssrOutTarget?.dispose();
    this.accumTarget?.dispose();
    this.accumMat?.dispose();
    this.accumQuad?.dispose();
    this.filmTarget?.dispose();
    this.filmMat?.dispose();
    this.filmQuad?.dispose();
    this.bloomPass?.dispose();
    this.outputPass?.dispose();
  }
}
