// Lightweight half-resolution selective Emissive Bloom pass using core Three.js
// WebGLRenderTargets + separable Gaussian blur shaders + ACES Filmic composite.
import * as THREE from './three.js';
import {
  screenQuadVertex,
  brightExtractFragment,
  blurFragment,
  compositeFragment,
} from './shaders/bloom.glsl.js';

export function createPostProcessing(renderer, { threshold = 0.82, strength = 0.48 } = {}) {
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  const rtOpts = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
  };
  const rtHalfOpts = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  };

  const sceneRT = new THREE.WebGLRenderTarget(1, 1, rtOpts);
  const brightRT = new THREE.WebGLRenderTarget(1, 1, rtHalfOpts);
  const blurH = new THREE.WebGLRenderTarget(1, 1, rtHalfOpts);
  const blurV = new THREE.WebGLRenderTarget(1, 1, rtHalfOpts);

  const extractMat = new THREE.ShaderMaterial({
    vertexShader: screenQuadVertex,
    fragmentShader: brightExtractFragment,
    uniforms: {
      tDiffuse: { value: null },
      uThreshold: { value: threshold },
    },
    depthTest: false,
    depthWrite: false,
  });

  const blurMat = new THREE.ShaderMaterial({
    vertexShader: screenQuadVertex,
    fragmentShader: blurFragment,
    uniforms: {
      tDiffuse: { value: null },
      uDirection: { value: new THREE.Vector2(1, 0) },
      uResolution: { value: new THREE.Vector2(512, 512) },
    },
    depthTest: false,
    depthWrite: false,
  });

  const compMat = new THREE.ShaderMaterial({
    vertexShader: screenQuadVertex,
    fragmentShader: compositeFragment,
    uniforms: {
      tScene: { value: null },
      tBloom: { value: null },
      uBloomStrength: { value: strength },
    },
    depthTest: false,
    depthWrite: false,
    toneMapped: true,
  });

  const passMesh = new THREE.Mesh(quadGeo, extractMat);
  const passScene = new THREE.Scene();
  passScene.add(passMesh);

  let enabled = true;
  let sizedW = 1, sizedH = 1, sizedPr = 1, targetsAllocated = false;
  let lastCalls = 0;
  let lastTriangles = 0;

  const syncTargetSizes = () => {
    if (!enabled) return;
    const rw = Math.max(2, Math.round(sizedW * sizedPr));
    const rh = Math.max(2, Math.round(sizedH * sizedPr));
    const hw = Math.max(2, Math.floor(rw * 0.5));
    const hh = Math.max(2, Math.floor(rh * 0.5));
    sceneRT.setSize(rw, rh);
    brightRT.setSize(hw, hh);
    blurH.setSize(hw, hh);
    blurV.setSize(hw, hh);
    blurMat.uniforms.uResolution.value.set(hw, hh);
    targetsAllocated = true;
  };

  return {
    setEnabled(v) {
      enabled = Boolean(v);
      if (enabled && !targetsAllocated) syncTargetSizes();
    },
    isEnabled() {
      return enabled;
    },
    getLastStats() {
      return { calls: lastCalls, triangles: lastTriangles };
    },
    // The target the scene draws into while bloom is on.
    get target() {
      return sceneRT;
    },
    // Link the three pass programs off the main thread, each for the target
    // it draws into (the composite draws to the canvas, with tone mapping).
    async compileAsync() {
      if (!enabled) return;
      if (!targetsAllocated) syncTargetSizes();
      for (const [mat, rt] of [[extractMat, brightRT], [blurMat, blurH], [compMat, null]]) {
        passMesh.material = mat;
        renderer.setRenderTarget(rt);
        await renderer.compileAsync(passScene, quadCam);
      }
      renderer.setRenderTarget(null);
    },
    setSize(width, height, pixelRatio) {
      sizedW = width; sizedH = height; sizedPr = pixelRatio;
      if (!enabled) return;
      syncTargetSizes();
    },
    render(scene, camera) {
      if (!enabled) {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        lastCalls = renderer.info.render.calls;
        lastTriangles = renderer.info.render.triangles;
        return;
      }

      // 1. Render main HDR scene into offscreen HalfFloat target.
      renderer.setRenderTarget(sceneRT);
      renderer.clear();
      renderer.render(scene, camera);
      const sceneCalls = renderer.info.render.calls;
      const sceneTris = renderer.info.render.triangles;

      // 2. Threshold extract emissive highlights at half resolution.
      passMesh.material = extractMat;
      extractMat.uniforms.tDiffuse.value = sceneRT.texture;
      renderer.setRenderTarget(brightRT);
      renderer.render(passScene, quadCam);

      // 3. Separable Gaussian blur (Horizontal then Vertical).
      passMesh.material = blurMat;
      blurMat.uniforms.tDiffuse.value = brightRT.texture;
      blurMat.uniforms.uDirection.value.set(1.6, 0);
      renderer.setRenderTarget(blurH);
      renderer.render(passScene, quadCam);

      blurMat.uniforms.tDiffuse.value = blurH.texture;
      blurMat.uniforms.uDirection.value.set(0, 1.6);
      renderer.setRenderTarget(blurV);
      renderer.render(passScene, quadCam);

      // 4. Additive composite + ACESFilmicToneMapping to screen.
      passMesh.material = compMat;
      compMat.uniforms.tScene.value = sceneRT.texture;
      compMat.uniforms.tBloom.value = blurV.texture;
      renderer.setRenderTarget(null);
      renderer.render(passScene, quadCam);
      lastCalls = sceneCalls + 4;
      lastTriangles = sceneTris + 8;
    },
    dispose() {
      sceneRT.dispose();
      brightRT.dispose();
      blurH.dispose();
      blurV.dispose();
      quadGeo.dispose();
      extractMat.dispose();
      blurMat.dispose();
      compMat.dispose();
    },
  };
}
