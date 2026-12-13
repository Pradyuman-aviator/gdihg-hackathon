// Exposed-face culled voxel geometry builder with 4-neighbor baked ambient
// occlusion and atlas tile UV mapping. Merges an entire terrain/building into
// one draw-call BufferGeometry instead of creating one Mesh per block.
import * as THREE from './three.js';
import { ATLAS_TILES } from './textures.js';

// Six unit-cube faces (+X, -X, +Y, -Y, +Z, -Z) with corner offsets, face normal,
// directional sun shade factor, and AO tangent axes for corner occlusion sampling.
const FACES = [
  {
    dir: [1, 0, 0],
    shade: 0.86,
    corners: [
      [1, 0, 1, 0, 0],
      [1, 0, 0, 1, 0],
      [1, 1, 0, 1, 1],
      [1, 1, 1, 0, 1],
    ],
    uAxis: [0, 0, -1],
    vAxis: [0, 1, 0],
  },
  {
    dir: [-1, 0, 0],
    shade: 0.8,
    corners: [
      [0, 0, 0, 0, 0],
      [0, 0, 1, 1, 0],
      [0, 1, 1, 1, 1],
      [0, 1, 0, 0, 1],
    ],
    uAxis: [0, 0, 1],
    vAxis: [0, 1, 0],
  },
  {
    dir: [0, 1, 0],
    shade: 1.0,
    corners: [
      [0, 1, 1, 0, 0],
      [1, 1, 1, 1, 0],
      [1, 1, 0, 1, 1],
      [0, 1, 0, 0, 1],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, -1],
  },
  {
    dir: [0, -1, 0],
    shade: 0.54,
    corners: [
      [0, 0, 0, 0, 0],
      [1, 0, 0, 1, 0],
      [1, 0, 1, 1, 1],
      [0, 0, 1, 0, 1],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
  },
  {
    dir: [0, 0, 1],
    shade: 0.94,
    corners: [
      [0, 0, 1, 0, 0],
      [1, 0, 1, 1, 0],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 0, 1],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
  },
  {
    dir: [0, 0, -1],
    shade: 0.72,
    corners: [
      [1, 0, 0, 0, 0],
      [0, 0, 0, 1, 0],
      [0, 1, 0, 1, 1],
      [1, 1, 0, 0, 1],
    ],
    uAxis: [-1, 0, 0],
    vAxis: [0, 1, 0],
  },
];

const AO_TABLE = [1.0, 0.82, 0.66, 0.5];
const GRID_STEP = 0.25; // 4x4 atlas
const UV_PAD = 0.0025;

export class VoxelGrid {
  constructor() {
    this.map = new Map();
    this.cells = [];
  }

  key(x, y, z) {
    return `${x},${y},${z}`;
  }

  set(x, y, z, type) {
    x |= 0; y |= 0; z |= 0;
    const k = this.key(x, y, z);
    if (!this.map.has(k)) {
      this.cells.push([x, y, z, type]);
    } else {
      const idx = this.cells.findIndex(c => c[0] === x && c[1] === y && c[2] === z);
      if (idx >= 0) this.cells[idx][3] = type;
    }
    this.map.set(k, type);
  }

  has(x, y, z) {
    return this.map.has(this.key(x | 0, y | 0, z | 0));
  }

  fillBox(x0, y0, z0, x1, y1, z1, type) {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          this.set(x, y, z, type);
        }
      }
    }
  }
}

function vertexAO(grid, x, y, z, f, uSign, vSign) {
  const [nx, ny, nz] = f.dir;
  const s1x = x + nx + f.uAxis[0] * uSign;
  const s1y = y + ny + f.uAxis[1] * uSign;
  const s1z = z + nz + f.uAxis[2] * uSign;

  const s2x = x + nx + f.vAxis[0] * vSign;
  const s2y = y + ny + f.vAxis[1] * vSign;
  const s2z = z + nz + f.vAxis[2] * vSign;

  const cX = s1x + f.vAxis[0] * vSign;
  const cY = s1y + f.vAxis[1] * vSign;
  const cZ = s1z + f.vAxis[2] * vSign;

  const side1 = grid.has(s1x, s1y, s1z) ? 1 : 0;
  const side2 = grid.has(s2x, s2y, s2z) ? 1 : 0;
  const corner = grid.has(cX, cY, cZ) ? 1 : 0;

  if (side1 && side2) return AO_TABLE[3];
  return AO_TABLE[side1 + side2 + corner];
}

export function buildVoxelGeometry(grid, { scale = 1, center = [0, 0, 0] } = {}) {
  const pos = [];
  const norm = [];
  const uvs = [];
  const col = [];
  const idx = [];

  for (let i = 0; i < grid.cells.length; i++) {
    const [x, y, z, type] = grid.cells[i];
    const [tileCol, tileRow] = ATLAS_TILES[type] || ATLAS_TILES.end_stone;
    const u0 = tileCol * GRID_STEP + UV_PAD;
    const u1 = (tileCol + 1) * GRID_STEP - UV_PAD;
    // Canvas row 0 maps to UV top (v = 1).
    const v1 = 1 - tileRow * GRID_STEP - UV_PAD;
    const v0 = 1 - (tileRow + 1) * GRID_STEP + UV_PAD;

    for (let fi = 0; fi < 6; fi++) {
      const f = FACES[fi];
      const [nx, ny, nz] = f.dir;
      if (grid.has(x + nx, y + ny, z + nz)) continue;

      const baseVert = pos.length / 3;
      const aoVals = [];

      for (let ci = 0; ci < 4; ci++) {
        const [cx, cy, cz, uu, vv] = f.corners[ci];
        pos.push(
          (x + cx + center[0]) * scale,
          (y + cy + center[1]) * scale,
          (z + cz + center[2]) * scale,
        );
        norm.push(nx, ny, nz);
        uvs.push(uu ? u1 : u0, vv ? v1 : v0);

        const uSign = uu ? 1 : -1;
        const vSign = vv ? 1 : -1;
        const ao = vertexAO(grid, x, y, z, f, uSign, vSign) * f.shade;
        aoVals.push(ao);
        col.push(ao, ao, ao);
      }

      // Flip quad diagonal to avoid AO interpolation artifacts.
      if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
        idx.push(baseVert, baseVert + 1, baseVert + 2, baseVert, baseVert + 2, baseVert + 3);
      } else {
        idx.push(baseVert + 1, baseVert + 2, baseVert + 3, baseVert + 1, baseVert + 3, baseVert);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}
