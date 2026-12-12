// Textured 12-block 3D End Portal with sculpted Eyes of Ender, custom GLSL swirling
// cosmic abyss ShaderMaterial, and additive volumetric vertical portal light shafts.
import * as THREE from './three.js';
import {
  portalVertexShader,
  portalFragmentShader,
  rayVertexShader,
  rayFragmentShader,
} from './shaders/portal.glsl.js';

export function createEndPortal(textures) {
  const group = new THREE.Group();

  // Frame block materials (textured top socket + textured Endstone/teal sides).
  const matTop = new THREE.MeshStandardMaterial({
    map: textures.portalFrameTop,
    roughness: 0.78,
    metalness: 0.08,
  });
  const matSide = new THREE.MeshStandardMaterial({
    map: textures.portalFrameSide,
    roughness: 0.85,
    metalness: 0.05,
  });
  const matBottom = new THREE.MeshStandardMaterial({
    color: 0xb7b06d,
    roughness: 0.92,
  });

  // BoxGeometry face order: +X, -X, +Y (top), -Y (bottom), +Z, -Z
  const frameMats = [matSide, matSide, matTop, matBottom, matSide, matSide];
  const blockGeo = new THREE.BoxGeometry(1.02, 0.84, 1.02);

  // Eye of Ender geometry & glowing emerald/aqua material.
  const eyeGeo = new THREE.BoxGeometry(0.46, 0.24, 0.46);
  const eyeMat = new THREE.MeshStandardMaterial({
    map: textures.eyeOfEnder,
    emissive: new THREE.Color(0x1fb881),
    emissiveMap: textures.eyeOfEnder,
    emissiveIntensity: 0.95,
    roughness: 0.35,
    metalness: 0.15,
  });

  // 12 portal blocks forming the classic 3x3 inner well (perimeter at ±2.05 on X/Z, offsets -1.03, 0, +1.03).
  const offsets = [-1.04, 0, 1.04];
  const placements = [];
  for (const o of offsets) {
    placements.push([o, -2.08], [o, 2.08], [-2.08, o], [2.08, o]);
  }

  for (let i = 0; i < placements.length; i++) {
    const [fx, fz] = placements[i];
    const block = new THREE.Mesh(blockGeo, frameMats);
    block.position.set(fx, -0.06, fz);
    group.add(block);

    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(fx, 0.44, fz);
    group.add(eye);
  }

  // Animated GLSL swirling cosmic End Portal well inside the frame.
  const vortexUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
  };
  const vortexGeo = new THREE.PlaneGeometry(3.26, 3.26);
  const vortexMat = new THREE.ShaderMaterial({
    vertexShader: portalVertexShader,
    fragmentShader: portalFragmentShader,
    uniforms: vortexUniforms,
    side: THREE.DoubleSide,
  });
  const vortex = new THREE.Mesh(vortexGeo, vortexMat);
  vortex.rotation.x = -Math.PI / 2;
  vortex.position.y = 0.08;
  group.add(vortex);

  // Subtle dark pit shadow rim underneath the portal to give dimensional floating solidity.
  const underMat = new THREE.MeshBasicMaterial({ color: 0x05020b });
  const underGeo = new THREE.PlaneGeometry(3.32, 3.32);
  const under = new THREE.Mesh(underGeo, underMat);
  under.rotation.x = -Math.PI / 2;
  under.position.y = -0.35;
  group.add(under);

  // Volumetric vertical purple portal light shafts (crossed billboard planes rising from portal edges).
  const rayUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0.36 },
    uColor: { value: new THREE.Color(0xb84dff) },
  };
  const rayGeo = new THREE.PlaneGeometry(3.8, 3.9);
  const rayMat = new THREE.ShaderMaterial({
    vertexShader: rayVertexShader,
    fragmentShader: rayFragmentShader,
    uniforms: rayUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const rayGroup = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const plane = new THREE.Mesh(rayGeo, rayMat);
    plane.rotation.y = (i * Math.PI) / 4;
    plane.position.y = 2.02;
    rayGroup.add(plane);
  }
  group.add(rayGroup);

  return {
    group,
    update(time, progress = 0.5) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.3);
      // Portal flares brighter as the character drops into the vortex (progress ~ 0.25..0.55).
      const enterSurge = Math.exp(-Math.pow((progress - 0.36) / 0.16, 2));
      vortexUniforms.uTime.value = time;
      vortexUniforms.uPulse.value = pulse + enterSurge * 0.65;
      rayUniforms.uTime.value = time;
      rayUniforms.uIntensity.value = 0.34 + 0.12 * pulse + enterSurge * 0.42;
      eyeMat.emissiveIntensity = 0.85 + 0.3 * Math.sin(time * 2.8) + enterSurge * 0.45;
      group.position.y = 0.65 + Math.sin(time * 1.1) * 0.05;
    },
    dispose() {
      blockGeo.dispose();
      eyeGeo.dispose();
      vortexGeo.dispose();
      underGeo.dispose();
      rayGeo.dispose();
      matTop.dispose();
      matSide.dispose();
      matBottom.dispose();
      eyeMat.dispose();
      vortexMat.dispose();
      underMat.dispose();
      rayMat.dispose();
    },
  };
}
