// Procedural stepped End Stone floating islands built via exposed-face culled
// voxel meshing with baked vertex AO and branching Chorus plants.
import * as THREE from './three.js';
import { VoxelGrid, buildVoxelGeometry } from './voxelMesher.js';

function pseudoNoise(x, z, seed) {
  const n = Math.sin(x * 12.9898 + z * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function addChorusPlant(grid, x, y, z, seed, maxHeight = 6) {
  let cy = y;
  grid.set(x, cy++, z, 'chorus_stem');
  grid.set(x, cy++, z, 'chorus_stem');

  // Main trunk + 2 stepped branching arms.
  const b1Dir = seed % 2 === 0 ? 1 : -1;
  grid.set(x, cy, z, 'chorus_stem');
  for (let i = 1; i <= 2; i++) {
    grid.set(x + b1Dir * i, cy, z, 'chorus_stem');
  }
  const armTop = cy + 2 + (seed % 2);
  for (let ay = cy + 1; ay <= armTop; ay++) {
    grid.set(x + b1Dir * 2, ay, z, ay === armTop ? 'chorus_flower' : 'chorus_stem');
  }

  for (let sy = cy; sy <= y + maxHeight; sy++) {
    grid.set(x, sy, z, sy === y + maxHeight ? 'chorus_flower' : 'chorus_stem');
  }

  // Opposite secondary branch on taller plants.
  if (maxHeight >= 5) {
    const bz = z + (seed % 3 === 0 ? 1 : -1);
    grid.set(x - b1Dir, cy - 1, z, 'chorus_stem');
    grid.set(x - b1Dir, cy, bz, 'chorus_stem');
    grid.set(x - b1Dir, cy + 1, bz, 'chorus_stem');
    grid.set(x - b1Dir, cy + 2, bz, 'chorus_flower');
  }
}

export function createFloatingIsland(textures, {
  position = [0, 0, 0],
  rx = 7,
  rz = 6,
  depth = 6,
  blockSize = 0.72,
  seed = 17,
  chorusSpots = [],
  bobAmp = 0.14,
  bobPhase = 0,
} = {}) {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);

  const grid = new VoxelGrid();
  for (let x = -rx; x <= rx; x++) {
    for (let z = -rz; z <= rz; z++) {
      const nx = x / rx;
      const nz = z / rz;
      const edgeJitter = (pseudoNoise(x, z, seed) - 0.5) * 0.36;
      const dist = Math.hypot(nx, nz) + edgeJitter;
      if (dist > 1.0) continue;

      // Stepped top surface height variation + tapered rocky End Stone keel underneath.
      const topH = dist < 0.45 && pseudoNoise(x + 9, z + 3, seed) > 0.48 ? 1 : 0;
      const keelDepth = Math.max(1, Math.round((1.0 - dist * 0.82) * depth + pseudoNoise(x * 2, z * 2, seed + 5) * 1.8));
      for (let y = -keelDepth; y <= topH; y++) {
        grid.set(x, y, z, 'end_stone');
      }
    }
  }

  for (let i = 0; i < chorusSpots.length; i++) {
    const [cx, cz, ch] = chorusSpots[i];
    const baseTop = grid.has(cx, 1, cz) ? 2 : 1;
    addChorusPlant(grid, cx, baseTop, cz, seed + i * 7, ch || 5);
  }

  const geo = buildVoxelGeometry(grid, { scale: blockSize });
  const mat = new THREE.MeshStandardMaterial({
    map: textures.atlas,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
  });

  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  const baseY = position[1];

  return {
    group,
    update(time) {
      group.position.y = baseY + Math.sin(time * 0.85 + bobPhase) * bobAmp;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
