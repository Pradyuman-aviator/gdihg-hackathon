// Multi-tower Minecraft End City fortress on a floating End Stone island,
// built with exposed-face culled voxel geometry, Purpur blocks/pillars, stained
// windows, End Rods, stair bridges, and animated peeking 3D Shulkers.
import * as THREE from './three.js';
import { VoxelGrid, buildVoxelGeometry } from './voxelMesher.js';

function createShulker({ position = [0, 0, 0], scale = 0.56, phase = 0 } = {}) {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);
  group.scale.setScalar(scale);

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x9963a2,
    roughness: 0.72,
    metalness: 0.08,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: 0xb57ebe,
    roughness: 0.65,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: new THREE.Color(0xca8a04),
    emissiveIntensity: 0.45,
    roughness: 0.55,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c1024 });

  const baseGeo = new THREE.BoxGeometry(1, 0.48, 1);
  const baseShell = new THREE.Mesh(baseGeo, shellMat);
  baseShell.position.y = 0.24;
  group.add(baseShell);

  const headGeo = new THREE.BoxGeometry(0.64, 0.58, 0.64);
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 0.46;

  const eyeGeo = new THREE.BoxGeometry(0.12, 0.1, 0.04);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.15, 0.05, 0.33);
  eyeR.position.set(0.15, 0.05, 0.33);
  head.add(eyeL, eyeR);
  group.add(head);

  const lidGeo = new THREE.BoxGeometry(1.02, 0.54, 1.02);
  const lid = new THREE.Mesh(lidGeo, topMat);
  lid.position.y = 0.74;
  group.add(lid);

  return {
    group,
    update(time) {
      const open = Math.max(0, Math.sin(time * 1.45 + phase));
      const lift = open * 0.42;
      lid.position.y = 0.74 + lift;
      lid.rotation.y = open * 0.38;
      head.position.y = 0.42 + lift * 0.65;
    },
    dispose() {
      baseGeo.dispose();
      headGeo.dispose();
      eyeGeo.dispose();
      lidGeo.dispose();
      shellMat.dispose();
      topMat.dispose();
      headMat.dispose();
      eyeMat.dispose();
    },
  };
}

function addTower(grid, cx, baseY, cz, halfW, height) {
  // Lower End Bricks plinth + Purpur body + alternating Purpur Pillar corners.
  grid.fillBox(cx - halfW, baseY, cz - halfW, cx + halfW, baseY + 1, cz + halfW, 'end_bricks');

  for (let y = baseY + 2; y < baseY + height; y++) {
    for (let x = cx - halfW; x <= cx + halfW; x++) {
      for (let z = cz - halfW; z <= cz + halfW; z++) {
        const isEdgeX = x === cx - halfW || x === cx + halfW;
        const isEdgeZ = z === cz - halfW || z === cz + halfW;
        if (!isEdgeX && !isEdgeZ) continue;
        const isCorner = isEdgeX && isEdgeZ;
        const isMidWall = !isCorner && ((x === cx || z === cz) && (y - baseY) % 4 === 2);
        const type = isCorner ? 'purpur_pillar' : isMidWall ? 'end_window_lit' : 'purpur_block';
        grid.set(x, y, z, type);
      }
    }
  }

  // Overhanging crenellated crown parapet & corner End Rods.
  const topY = baseY + height;
  const cw = halfW + 1;
  grid.fillBox(cx - cw, topY, cz - cw, cx + cw, topY, cz + cw, 'purpur_trim');
  for (const [bx, bz] of [
    [cx - cw, cz - cw],
    [cx + cw, cz - cw],
    [cx - cw, cz + cw],
    [cx + cw, cz + cw],
    [cx, cz - cw],
    [cx, cz + cw],
  ]) {
    grid.set(bx, topY + 1, bz, 'purpur_block');
  }
  grid.set(cx - cw, topY + 2, cz - cw, 'end_rod');
  grid.set(cx + cw, topY + 2, cz + cw, 'end_rod');
}

export function createEndCity(textures, {
  position = [16, 4.5, -24],
  blockSize = 0.5,
} = {}) {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);

  const grid = new VoxelGrid();

  // Base End Stone island supporting the End City complex.
  for (let x = -12; x <= 12; x++) {
    for (let z = -9; z <= 9; z++) {
      const dist = Math.hypot(x / 12, z / 9);
      if (dist > 1.0) continue;
      const depth = Math.max(1, Math.round((1 - dist * 0.85) * 6));
      for (let y = -depth; y <= 0; y++) {
        grid.set(x, y, z, 'end_stone');
      }
    }
  }

  // Left secondary spire.
  addTower(grid, -6, 1, 1, 2, 10);
  // Central elevated citadel tower.
  addTower(grid, -1, 5, -2, 2, 11);
  // Main tall right flagship tower.
  addTower(grid, 6, 1, 0, 3, 14);

  // Connecting stepped Purpur stair bridges between towers.
  for (let s = 0; s < 5; s++) {
    grid.fillBox(-4 + s, 7 + Math.floor(s * 0.7), 0, -4 + s, 7 + Math.floor(s * 0.7), 1, 'purpur_trim');
    grid.fillBox(2 + s, 10 - Math.floor(s * 0.6), -1, 2 + s, 10 - Math.floor(s * 0.6), 0, 'purpur_trim');
  }

  // Lower bridge between left and right towers.
  grid.fillBox(-4, 5, 0, 3, 5, 1, 'purpur_block');

  const geo = buildVoxelGeometry(grid, { scale: blockSize });
  const mat = new THREE.MeshStandardMaterial({
    map: textures.atlas,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.08,
    emissive: new THREE.Color(0x2a0f44),
    emissiveIntensity: 0.25,
  });

  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  // Subtle glowing beacons at tower End Rod finials.
  const rodMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const rodGeo = new THREE.BoxGeometry(0.16, 0.55, 0.16);
  for (const [rx, ry, rz] of [
    [-6 * blockSize, 13 * blockSize, 1 * blockSize],
    [-1 * blockSize, 18 * blockSize, -2 * blockSize],
    [6 * blockSize, 17 * blockSize, 0],
  ]) {
    const rod = new THREE.Mesh(rodGeo, rodMat);
    rod.position.set(rx, ry, rz);
    group.add(rod);
  }

  const shulkers = [
    createShulker({ position: [-6 * blockSize, 11.4 * blockSize, 3.2 * blockSize], scale: 0.52, phase: 0.3 }),
    createShulker({ position: [6 * blockSize, 15.2 * blockSize, 3.5 * blockSize], scale: 0.56, phase: 2.1 }),
  ];
  shulkers.forEach(s => group.add(s.group));

  const baseY = position[1];

  return {
    group,
    update(time) {
      group.position.y = baseY + Math.sin(time * 0.7 + 1.2) * 0.18;
      for (let i = 0; i < shulkers.length; i++) {
        shulkers[i].update(time);
      }
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      rodGeo.dispose();
      rodMat.dispose();
      shulkers.forEach(s => s.dispose());
    },
  };
}
