// Tall pixelated Obsidian Pillars crowned with textured Bedrock bases for End Crystals.
import * as THREE from './three.js';

export function createObsidianPillar(textures, {
  position = [0, 0, 0],
  width = 2.6,
  height = 24,
  seed = 1,
} = {}) {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);

  // Repeat crisp 16x16 obsidian pixels along height without stretching.
  const texSide = textures.obsidian.clone();
  texSide.repeat.set(Math.max(2, Math.round(width)), Math.max(8, Math.round(height)));
  texSide.needsUpdate = true;

  const texTop = textures.obsidian.clone();
  texTop.repeat.set(Math.max(2, Math.round(width)), Math.max(2, Math.round(width)));
  texTop.needsUpdate = true;

  const sideMat = new THREE.MeshStandardMaterial({
    map: texSide,
    roughness: 0.68,
    metalness: 0.14,
    emissive: new THREE.Color(0x160929),
    emissiveIntensity: 0.3,
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: texTop,
    roughness: 0.62,
    metalness: 0.18,
  });

  const pillarGeo = new THREE.BoxGeometry(width, height, width);
  const pillar = new THREE.Mesh(pillarGeo, [sideMat, sideMat, topMat, topMat, sideMat, sideMat]);
  pillar.position.y = -height * 0.5;
  group.add(pillar);

  // Subtle Bedrock crystal plinth pedestal seated atop the obsidian column.
  const bedGeo = new THREE.BoxGeometry(width * 0.56, 0.42, width * 0.56);
  const bedMat = new THREE.MeshStandardMaterial({
    color: 0x3f3b49,
    roughness: 0.9,
    metalness: 0.08,
  });
  const bedrock = new THREE.Mesh(bedGeo, bedMat);
  bedrock.position.y = 0.21;
  group.add(bedrock);

  // Decorative chiseled collar ring slightly below cap for visual depth.
  const collarGeo = new THREE.BoxGeometry(width + 0.16, 0.28, width + 0.16);
  const collar = new THREE.Mesh(collarGeo, topMat);
  collar.position.y = -0.35 + (seed % 2) * 0.05;
  group.add(collar);

  return {
    group,
    crystalAnchorY: 1.48,
    dispose() {
      pillarGeo.dispose();
      bedGeo.dispose();
      collarGeo.dispose();
      texSide.dispose();
      texTop.dispose();
      sideMat.dispose();
      topMat.dispose();
      bedMat.dispose();
    },
  };
}
