// GPU Points particle systems: subtle distant End starfield and rising violet
// End Portal magic motes & ambient floating End dust.
import * as THREE from './three.js';
import { pointsVertexShader, pointsFragmentShader } from './shaders/particles.glsl.js';

function createPointsPool(count, { squareMask = 0, twinkleSpeed = 2.0, blending = THREE.AdditiveBlending } = {}) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uTwinkleSpeed: { value: twinkleSpeed },
    uSquareMask: { value: squareMask },
  };

  const mat = new THREE.ShaderMaterial({
    vertexShader: pointsVertexShader,
    fragmentShader: pointsFragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  return { geo, mat, uniforms, points, positions, sizes, phases, colors };
}

export function createParticleSystem(scene, { densityScale = 1 } = {}) {
  const group = new THREE.Group();
  scene.add(group);

  const scaleCount = base => Math.max(18, Math.round(base * densityScale));

  // 1. Subtle distant starfield (kept restrained and mostly tiny pale lavender/ice specks).
  const starCount = scaleCount(180);
  const stars = createPointsPool(starCount, { twinkleSpeed: 1.5, blending: THREE.AdditiveBlending });
  for (let i = 0; i < starCount; i++) {
    stars.positions[i * 3] = (Math.random() - 0.5) * 110;
    stars.positions[i * 3 + 1] = (Math.random() - 0.2) * 52;
    stars.positions[i * 3 + 2] = -24 - Math.random() * 26;
    stars.sizes[i] = 1.6 + Math.random() * 2.6;
    stars.phases[i] = Math.random() * 40;
    const isViolet = Math.random() < 0.35;
    stars.colors[i * 3] = isViolet ? 0.78 : 0.85;
    stars.colors[i * 3 + 1] = isViolet ? 0.58 : 0.88;
    stars.colors[i * 3 + 2] = 1.0;
  }
  stars.geo.attributes.position.needsUpdate = true;
  stars.geo.attributes.aSize.needsUpdate = true;
  stars.geo.attributes.aPhase.needsUpdate = true;
  stars.geo.attributes.aColor.needsUpdate = true;
  group.add(stars.points);

  // 2. Floating purple End Portal particles & ambient cosmic sparks rising around the scene.
  const magicCount = scaleCount(130);
  const magic = createPointsPool(magicCount, { squareMask: 0.7, twinkleSpeed: 3.1 });
  const magicVel = Array.from({ length: magicCount }, () => ({ vy: 0, vx: 0, vz: 0, portal: false }));
  const spawnMagic = (i, randomY = false) => {
    const portal = i < magicCount * 0.55;
    magicVel[i].portal = portal;
    if (portal) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.25 + Math.random() * 2.1;
      magic.positions[i * 3] = Math.cos(ang) * rad;
      magic.positions[i * 3 + 1] = randomY ? Math.random() * 4.5 : -0.1;
      magic.positions[i * 3 + 2] = Math.sin(ang) * rad;
      magicVel[i].vy = 0.65 + Math.random() * 1.1;
      magicVel[i].vx = (Math.random() - 0.5) * 0.25;
      magicVel[i].vz = (Math.random() - 0.5) * 0.25;
      magic.sizes[i] = 2.6 + Math.random() * 3.0;
    } else {
      magic.positions[i * 3] = (Math.random() - 0.5) * 32;
      magic.positions[i * 3 + 1] = randomY ? -6 + Math.random() * 18 : -6;
      magic.positions[i * 3 + 2] = -20 + Math.random() * 18;
      magicVel[i].vy = 0.22 + Math.random() * 0.45;
      magicVel[i].vx = (Math.random() - 0.5) * 0.25;
      magicVel[i].vz = (Math.random() - 0.5) * 0.15;
      magic.sizes[i] = 1.8 + Math.random() * 2.8;
    }
    magic.phases[i] = Math.random() * 30;
    const bright = Math.random() < 0.35;
    magic.colors[i * 3] = bright ? 0.95 : 0.72;
    magic.colors[i * 3 + 1] = bright ? 0.65 : 0.26;
    magic.colors[i * 3 + 2] = 1.0;
  };
  for (let i = 0; i < magicCount; i++) spawnMagic(i, true);
  magic.geo.attributes.position.needsUpdate = true;
  magic.geo.attributes.aSize.needsUpdate = true;
  magic.geo.attributes.aPhase.needsUpdate = true;
  magic.geo.attributes.aColor.needsUpdate = true;
  group.add(magic.points);

  return {
    setPixelRatio(pr) {
      stars.uniforms.uPixelRatio.value = pr;
      magic.uniforms.uPixelRatio.value = pr;
    },
    setActiveRatio(ratio) {
      stars.geo.setDrawRange(0, Math.round(starCount * ratio));
      magic.geo.setDrawRange(0, Math.round(magicCount * ratio));
    },
    update(dt, time) {
      stars.uniforms.uTime.value = time;
      magic.uniforms.uTime.value = time;

      // Update drifting magic & portal particles.
      for (let i = 0; i < magicCount; i++) {
        const v = magicVel[i];
        magic.positions[i * 3] += (v.vx + Math.sin(time * 1.6 + i) * 0.14) * dt;
        magic.positions[i * 3 + 1] += v.vy * dt;
        magic.positions[i * 3 + 2] += v.vz * dt;
        const limitY = v.portal ? 4.8 : 13.0;
        if (magic.positions[i * 3 + 1] > limitY) {
          spawnMagic(i, false);
        }
      }
      magic.geo.attributes.position.needsUpdate = true;
    },
    dispose() {
      scene.remove(group);
      [stars, magic].forEach(pool => {
        pool.geo.dispose();
        pool.mat.dispose();
      });
    },
  };
}
