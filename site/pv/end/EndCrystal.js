// Animated 3D End Crystal with counter-rotating wireframe glass cages,
// glowing magenta-white octahedral core, and ambient glow halo.
import * as THREE from './three.js';
import { makeCanvas } from './textures.js';

export function createEndCrystal({
  position = [0, 0, 0],
  scale = 1,
  phase = 0,
} = {}) {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);
  group.scale.setScalar(scale);

  const worldPos = new THREE.Vector3(position[0], position[1], position[2]);

  // Glowing crystal core octahedron.
  const coreGeo = new THREE.OctahedronGeometry(0.42, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xf5d0fe,
    emissive: new THREE.Color(0xd946ef),
    emissiveIntensity: 2.1,
    roughness: 0.2,
    metalness: 0.1,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  // Two counter-rotating glass cage cubes (edges only + subtle tinted translucent cube).
  const boxA = new THREE.BoxGeometry(0.84, 0.84, 0.84);
  const edgeGeoA = new THREE.EdgesGeometry(boxA);
  const edgeMatA = new THREE.LineBasicMaterial({
    color: 0xf0abfc,
    transparent: true,
    opacity: 0.92,
  });
  const cageA = new THREE.LineSegments(edgeGeoA, edgeMatA);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.2,
    roughness: 0.15,
    metalness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glassA = new THREE.Mesh(boxA, shellMat);
  cageA.add(glassA);
  group.add(cageA);

  const boxB = new THREE.BoxGeometry(0.7, 0.7, 0.7);
  const edgeGeoB = new THREE.EdgesGeometry(boxB);
  const edgeMatB = new THREE.LineBasicMaterial({
    color: 0xe9d5ff,
    transparent: true,
    opacity: 0.82,
  });
  const cageB = new THREE.LineSegments(edgeGeoB, edgeMatB);
  group.add(cageB);

  // Additive radial halo plane facing camera so the crystal shines clearly in atmospheric haze.
  const haloCanvas = makeCanvas(64, 64);
  const hctx = haloCanvas.getContext('2d');
  const grad = hctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255, 224, 255, 0.92)');
  grad.addColorStop(0.35, 'rgba(217, 70, 239, 0.48)');
  grad.addColorStop(1, 'rgba(107, 47, 209, 0)');
  hctx.fillStyle = grad;
  hctx.fillRect(0, 0, 64, 64);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;

  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(2.9, 2.9, 1);
  group.add(halo);

  const baseY = position[1];

  return {
    group,
    getWorldPos(target = worldPos) {
      return target.copy(group.position);
    },
    update(time) {
      const bob = Math.sin(time * 2.4 + phase) * 0.24;
      group.position.y = baseY + bob;

      cageA.rotation.set(time * 0.9 + phase, time * 1.25 + phase, time * 0.5);
      cageB.rotation.set(-time * 1.1 + phase, -time * 0.75 + phase, time * 0.85);
      core.rotation.set(time * 1.4, time * 1.9, 0);

      const pulse = 1.9 + 0.5 * Math.sin(time * 3.4 + phase);
      coreMat.emissiveIntensity = pulse;
      const hs = (2.7 + 0.35 * Math.sin(time * 3.0 + phase));
      halo.scale.set(hs, hs, 1);
    },
    dispose() {
      coreGeo.dispose();
      boxA.dispose();
      edgeGeoA.dispose();
      boxB.dispose();
      edgeGeoB.dispose();
      haloTex.dispose();
      coreMat.dispose();
      edgeMatA.dispose();
      shellMat.dispose();
      edgeMatB.dispose();
      haloMat.dispose();
    },
  };
}
