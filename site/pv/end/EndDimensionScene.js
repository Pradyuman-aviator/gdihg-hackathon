// Main Three.js End Dimension orchestrator for the #void section:
// coordinates textured voxel terrain, End Portal + custom GLSL shader,
// Obsidian Pillars, End Crystals, End City, falling character plunge,
// GPU ParticleSystem, selective Bloom, and adaptive FPS scaling.
import * as THREE from 'three';
import { onFrame, onLite, reduced } from '../scroll.js';
import { createEndTextures } from './textures.js';
import { createAtmosphere } from './Atmosphere.js';
import { createLighting } from './Lighting.js';
import { createEndPortal } from './EndPortal.js';
import { createMinecraftCharacter } from './MinecraftCharacter.js';
import { createObsidianPillar } from './ObsidianPillar.js';
import { createEndCrystal } from './EndCrystal.js';
import { createFloatingIsland } from './FloatingIsland.js';
import { createEndCity } from './EndCity.js';
import { createParticleSystem } from './ParticleSystem.js';
import { createPostProcessing } from './PostProcessing.js';
import { createAdaptiveQualityManager } from './AdaptiveQualityManager.js';

export function initEndDimensionScene(sec, { skinUrl = 'assets/me.png' } = {}) {
  const container = sec?.querySelector('.pv-void-stage');
  if (!container) return null;

  // Locate or mount single WebGL canvas cleanly behind HUD copy (.pv-void-over).
  let canvas = container.querySelector('.pv-end-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'pv-end-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    container.prepend(canvas);
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // Half-res bloom & crisp NearestFilter pixels keep AA clean without extra MSAA cost.
      // The same GPU as the runner's context: on laptops with two GPUs,
      // 'high-performance' created a second GPU device (slow to start) and
      // copied every frame across to the one driving the screen.
      powerPreference: 'low-power',
      alpha: false,
    });
  } catch (err) {
    console.warn('End Dimension WebGL unavailable:', err);
    canvas.remove();
    return null;
  }

  // The error check reads each new program's compile log synchronously, a
  // round trip to the GPU process per shader (as in mascot.js).
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.25, 140);
  const baseLookAt = new THREE.Vector3(0, 2.75, -4.5);

  const textures = createEndTextures();
  const atmosphere = createAtmosphere(scene);
  const lighting = createLighting(scene);

  // Foreground End Portal & Plunging Character (clipped cleanly at the portal vortex plane y = 0.73).
  const portal = createEndPortal(textures);
  portal.group.position.set(0, 0.65, 0);
  scene.add(portal.group);

  const portalClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.73);
  const character = createMinecraftCharacter(skinUrl, { clipPlane: portalClipPlane });
  character.group.position.set(0, 3.25, 0.12);
  scene.add(character.group);

  // Left & Right Stepped Floating Islands with Chorus plants (separated cleanly from obsidian pillars).
  const leftIsland = createFloatingIsland(textures, {
    position: [-11.4, -0.35, -2.5],
    rx: 6,
    rz: 5,
    depth: 5,
    blockSize: 0.72,
    seed: 19,
    chorusSpots: [[-2, 1, 5], [-4, -1, 4]],
    bobAmp: 0.12,
    bobPhase: 0.3,
  });
  scene.add(leftIsland.group);

  const rightIsland = createFloatingIsland(textures, {
    position: [11.4, -0.45, -2.3],
    rx: 6,
    rz: 5,
    depth: 5,
    blockSize: 0.72,
    seed: 47,
    chorusSpots: [[2, 1, 5], [4, -1, 4]],
    bobAmp: 0.12,
    bobPhase: 1.9,
  });
  scene.add(rightIsland.group);

  // Mid-distance left horizon End islands matching Image 1's left silhouette.
  const farLeftIsland = createFloatingIsland(textures, {
    position: [-13.4, 1.65, -24],
    rx: 8,
    rz: 6,
    depth: 5,
    blockSize: 0.66,
    seed: 83,
    chorusSpots: [[-4, 0, 5], [3, -1, 4]],
    bobAmp: 0.15,
    bobPhase: 1.1,
  });
  scene.add(farLeftIsland.group);

  // Asymmetric small flat distant islets matching Image 1's deep background depth.
  const smallFloatIsland = createFloatingIsland(textures, {
    position: [-5.4, 4.15, -31],
    rx: 2,
    rz: 1,
    depth: 1,
    blockSize: 0.34,
    seed: 109,
    bobAmp: 0.16,
    bobPhase: 2.7,
  });
  const smallFloatRight = createFloatingIsland(textures, {
    position: [4.8, 3.05, -32],
    rx: 2,
    rz: 1,
    depth: 1,
    blockSize: 0.32,
    seed: 131,
    bobAmp: 0.14,
    bobPhase: 0.9,
  });
  scene.add(smallFloatIsland.group, smallFloatRight.group);

  // Right Mid-Background End City on floating End Stone island.
  const endCity = createEndCity(textures, {
    position: [13.0, 1.5, -24],
    blockSize: 0.48,
  });
  scene.add(endCity.group);

  // Obsidian Pillars + Animated End Crystals placed cleanly behind the portal flanking foreground islands.
  const pillarLeftFront = createObsidianPillar(textures, {
    position: [-7.2, 4.15, -7.2],
    width: 2.15,
    height: 22,
    seed: 1,
  });
  const pillarLeftBack = createObsidianPillar(textures, {
    position: [-11.8, 3.25, -18.5],
    width: 1.85,
    height: 22,
    seed: 2,
  });
  const pillarRight = createObsidianPillar(textures, {
    position: [7.2, 3.45, -6.2],
    width: 2.05,
    height: 22,
    seed: 3,
  });
  scene.add(pillarLeftFront.group, pillarLeftBack.group, pillarRight.group);

  const crystalLeftFront = createEndCrystal({ position: [-7.2, 5.45, -7.2], scale: 1.0, phase: 0.2 });
  const crystalLeftBack = createEndCrystal({ position: [-11.8, 4.5, -18.5], scale: 0.86, phase: 1.7 });
  const crystalRight = createEndCrystal({ position: [7.2, 4.75, -6.2], scale: 0.94, phase: 2.9 });
  scene.add(crystalLeftFront.group, crystalLeftBack.group, crystalRight.group);

  // GPU Points particles + selective Bloom + Adaptive quality governor.
  let isMobile = innerWidth < 760;
  const particles = createParticleSystem(scene, { densityScale: isMobile ? 0.65 : 1.0 });
  const post = createPostProcessing(renderer, { threshold: 0.78, strength: 0.52 });

  const applyQuality = q => {
    renderer.setPixelRatio(q.pixelRatio);
    particles.setPixelRatio(q.pixelRatio);
    particles.setActiveRatio(q.particleRatio);
    post.setEnabled(q.bloom);
    const rect = container.getBoundingClientRect();
    post.setSize(Math.max(1, rect.width), Math.max(1, rect.height), q.pixelRatio);
  };

  const qualityMgr = createAdaptiveQualityManager({
    isMobile,
    onChange: applyQuality,
  });

  const frameCamera = (w, h) => {
    const aspect = Math.max(0.4, w / Math.max(1, h));
    isMobile = w < 760;
    // Widen FOV cleanly on narrow portrait mobile so islands, dragon & portal stay framed.
    camera.fov = aspect < 0.85 ? 64 : aspect < 1.25 ? 49 : 42;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };

  let curW = 1, curH = 1;
  const resize = () => {
    const r = container.getBoundingClientRect();
    curW = Math.max(1, Math.round(r.width));
    curH = Math.max(1, Math.round(r.height));
    renderer.setSize(curW, curH, false);
    frameCamera(curW, curH);
    const q = qualityMgr.getCurrent();
    renderer.setPixelRatio(q.pixelRatio);
    particles.setPixelRatio(q.pixelRatio);
    post.setSize(curW, curH, q.pixelRatio);
  };

  applyQuality(qualityMgr.getCurrent());
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // Off-screen rendering suspension via IntersectionObserver.
  let visible = false;
  const io = new IntersectionObserver(entries => {
    visible = Boolean(entries[0]?.isIntersecting);
  }, { rootMargin: '200px 0px' });
  io.observe(sec);

  // Pointer & scroll progress state (zero per-frame heap allocations).
  let targetMouseX = 0, targetMouseY = 0, curMouseX = 0, curMouseY = 0;
  let scrollP = 0.5, simTime = 0, needsStaticFrame = true;

  const onPointerMove = e => {
    if (isMobile || reduced) return;
    targetMouseX = (e.clientX / Math.max(1, innerWidth) - 0.5) * 2;
    targetMouseY = (e.clientY / Math.max(1, innerHeight) - 0.5) * 2;
  };
  addEventListener('pointermove', onPointerMove, { passive: true });

  const cLFPos = new THREE.Vector3();
  const cRPos = new THREE.Vector3();
  const lookVec = new THREE.Vector3();
  let fpsFrames = 0, fpsAcc = 0, lastFps = 60, statTimer = 0;

  const stepAndRender = dt => {
    if (!reduced) {
      simTime += dt;
      qualityMgr.sample(dt);
      fpsFrames++;
      fpsAcc += dt;
      statTimer += dt;
      if (statTimer >= 0.75) {
        lastFps = Math.round(fpsFrames / Math.max(0.01, fpsAcc));
        fpsFrames = 0;
        fpsAcc = 0;
        statTimer = 0;
        const q = qualityMgr.getCurrent();
        const passStats = post.getLastStats();
        canvas.dataset.endStats = JSON.stringify({
          fps: lastFps,
          tier: q.tier,
          bloom: q.bloom,
          dpr: q.pixelRatio,
          calls: passStats.calls,
          tris: passStats.triangles,
        });
      }
    }

    curMouseX += (targetMouseX - curMouseX) * Math.min(1, dt * 4);
    curMouseY += (targetMouseY - curMouseY) * Math.min(1, dt * 4);

    const aspectPull = camera.aspect < 0.85 ? 8.2 : 0;
    const camX = curMouseX * 0.55;
    const camY = 4.25 - curMouseY * 0.22 + (1 - scrollP) * 0.35;
    const camZ = 19.2 + aspectPull - scrollP * 0.55;
    camera.position.set(camX, camY, camZ);
    lookVec.set(baseLookAt.x + curMouseX * 0.25, baseLookAt.y - curMouseY * 0.15, baseLookAt.z);
    camera.lookAt(lookVec);

    atmosphere.update(simTime, camX, camY);
    portal.update(simTime, scrollP);
    character.update(simTime, scrollP);
    leftIsland.update(simTime);
    rightIsland.update(simTime);
    farLeftIsland.update(simTime);
    smallFloatIsland.update(simTime);
    smallFloatRight.update(simTime);
    endCity.update(simTime);

    crystalLeftFront.update(simTime);
    crystalLeftBack.update(simTime);
    crystalRight.update(simTime);

    crystalLeftFront.getWorldPos(cLFPos);
    crystalRight.getWorldPos(cRPos);

    lighting.update(simTime, { crystalL: cLFPos, crystalR: cRPos });
    particles.update(reduced ? 0 : dt, simTime);

    post.render(scene, camera);
  };

  // ---------- Shaders ----------
  // Every program the scene can use is compiled up front for both render
  // paths: with bloom the scene draws into a half-float target, without it
  // (low quality tier, lite mode) straight to the canvas with tone mapping,
  // which needs different programs. compileAsync links them on the GPU's
  // compile threads (KHR_parallel_shader_compile) while the page keeps
  // running; linking them on the first frame, or when quality dropped and
  // bloom switched off, stalled the page for up to a second mid-scroll.
  // compileAsync builds the clipped character without its clipping plane, so
  // one real frame down each path, in idle time, links that and uploads the
  // textures. The canvas stays transparent until then, over the nebula backdrop.
  let ready = false;
  canvas.style.opacity = '0';
  const idleFrame = () => new Promise(resolve => (window.requestIdleCallback
    ? requestIdleCallback(resolve, { timeout: 300 })
    : setTimeout(resolve, 16)));
  (async () => {
    try {
      renderer.setRenderTarget(post.target);
      await renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await renderer.compileAsync(scene, camera);
      await post.compileAsync();
    } catch (err) {
      console.warn('End Dimension shader warm-up:', err);
    }
    // Lite mode can switch bloom off meanwhile; the quality tier is the truth.
    await idleFrame();
    post.setEnabled(!qualityMgr.getCurrent().bloom);
    stepAndRender(0);
    await idleFrame();
    post.setEnabled(qualityMgr.getCurrent().bloom);
    stepAndRender(0);
    ready = true;
    canvas.style.opacity = '';
  })();

  const stopLoop = onFrame(dt => {
    if (!ready || !visible || document.hidden) return;
    if (reduced && !needsStaticFrame) return;
    needsStaticFrame = false;
    stepAndRender(dt);
  });

  onLite(() => {
    qualityMgr.forceLite();
  });

  return {
    setProgress(p) {
      scrollP = Math.max(0, Math.min(1, p));
      if (reduced) needsStaticFrame = true;
    },
    stats() {
      const q = qualityMgr.getCurrent();
      const passStats = post.getLastStats();
      return {
        tier: q.tier,
        bloom: q.bloom,
        pixelRatio: q.pixelRatio,
        calls: passStats.calls,
        triangles: passStats.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
    },
    dispose() {
      stopLoop();
      io.disconnect();
      ro.disconnect();
      removeEventListener('pointermove', onPointerMove);
      atmosphere.dispose();
      lighting.dispose();
      portal.dispose();
      character.dispose();
      leftIsland.dispose();
      rightIsland.dispose();
      farLeftIsland.dispose();
      smallFloatIsland.dispose();
      smallFloatRight.dispose();
      endCity.dispose();
      pillarLeftFront.dispose();
      pillarLeftBack.dispose();
      pillarRight.dispose();
      crystalLeftFront.dispose();
      crystalLeftBack.dispose();
      crystalRight.dispose();
      particles.dispose();
      post.dispose();
      textures.dispose();
      renderer.dispose();
    },
  };
}
