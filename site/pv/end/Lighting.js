// Cinematic End Dimension lighting: deep violet fill, cool moonlit key light,
// magenta rim light, and dynamic point lights for the End Portal and Crystals.
import * as THREE from './three.js';

export function createLighting(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // Subtle purple-tinted cosmic fill so unlit shadow faces keep rich dark violet contrast.
  const hemi = new THREE.HemisphereLight(0x8b6bb8, 0x160a24, 1.05);
  group.add(hemi);

  // Key directional light illuminating floating End Stone terrain from upper-front-left.
  const key = new THREE.DirectionalLight(0xeae0c8, 1.45);
  key.position.set(-14, 22, 18);
  group.add(key);

  // Back-right purple/teal rim light carving silhouettes on islands & pillars.
  const rim = new THREE.DirectionalLight(0xb968ff, 1.25);
  rim.position.set(16, 12, -16);
  group.add(rim);

  // Portal under-glow lighting the falling character and surrounding End Portal frames.
  const portalLight = new THREE.PointLight(0xb84dff, 7.2, 18, 1.5);
  portalLight.position.set(0, 1.65, 0.3);
  group.add(portalLight);

  // Teal eye-of-ender rim accent on the portal frame blocks.
  const portalTeal = new THREE.PointLight(0x2dd4bf, 2.4, 12, 1.7);
  portalTeal.position.set(0, 1.35, 2.2);
  group.add(portalTeal);

  // Crystal glows illuminating obsidian tops & nearby floating island ledges.
  const crystalLightLeft = new THREE.PointLight(0xd946ef, 4.8, 22, 1.45);
  const crystalLightRight = new THREE.PointLight(0xc084fc, 4.5, 22, 1.45);
  group.add(crystalLightLeft, crystalLightRight);

  return {
    portalLight,
    crystalLightLeft,
    crystalLightRight,
    update(time, { crystalL, crystalR } = {}) {
      const pulse = 0.88 + 0.16 * Math.sin(time * 2.6);
      portalLight.intensity = 6.2 * pulse;
      if (crystalL) {
        crystalLightLeft.position.copy(crystalL);
        crystalLightLeft.intensity = 4.4 + 0.8 * Math.sin(time * 3.1);
      }
      if (crystalR) {
        crystalLightRight.position.copy(crystalR);
        crystalLightRight.intensity = 4.2 + 0.8 * Math.cos(time * 2.9);
      }
    },
    dispose() {
      scene.remove(group);
    },
  };
}
