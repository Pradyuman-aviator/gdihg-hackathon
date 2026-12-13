// Procedural crisp 16x16 Minecraft-faithful pixel textures & shared 4x4 block atlas
// for the End Dimension scene. Uses NearestFilter to preserve authentic voxel edges.
import * as THREE from './three.js';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clampByte(n) {
  return Math.max(0, Math.min(255, n | 0));
}

// A 2D canvas, on the page or in the worker that draws the scene.
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

function makePixelCanvas(w, h, drawFn) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  return canvas;
}

function toTex(canvas, { repeat = false, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function paintTile(ctx, ox, oy, fn) {
  const img = ctx.createImageData(16, 16);
  const d = img.data;
  const set = (x, y, hex, a = 255) => {
    if (x < 0 || y < 0 || x >= 16 || y >= 16) return;
    const i = (y * 16 + x) * 4;
    d[i] = (hex >> 16) & 255;
    d[i + 1] = (hex >> 8) & 255;
    d[i + 2] = hex & 255;
    d[i + 3] = clampByte(a);
  };
  fn(set);
  ctx.putImageData(img, ox, oy);
}

// Tile layout inside the 4x4 (64x64) End World texture atlas (col, row):
export const ATLAS_TILES = {
  end_stone: [0, 0],
  end_bricks: [1, 0],
  purpur_block: [2, 0],
  purpur_pillar: [3, 0],
  purpur_trim: [0, 1],
  end_window_lit: [1, 1],
  chorus_stem: [2, 1],
  chorus_flower: [3, 1],
  obsidian: [0, 2],
  bedrock: [1, 2],
  shulker_shell: [2, 2],
  end_rod: [3, 2],
};

function paintEndStone(set, seed = 101) {
  const r = makeRng(seed);
  const base = [0xe2dd9b, 0xd8d28e, 0xcac37d, 0xddd795];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      set(x, y, base[(r() * base.length) | 0]);
    }
  }
  // Authentic dark mottled pores and subtle bright ridges.
  for (let i = 0; i < 18; i++) {
    const px = (r() * 14) | 0;
    const py = (r() * 14) | 0;
    const c = r() < 0.65 ? 0xa39d5d : 0xebe7ae;
    set(px, py, c);
    if (r() < 0.7) set(px + 1, py, c);
    if (r() < 0.4) set(px, py + 1, 0x948d4f);
  }
}

function paintEndBricks(set) {
  const mortar = 0x918a50;
  const tones = [0xe3de9e, 0xd4cd89, 0xc8c07a];
  const r = makeRng(202);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const rowSeam = y === 0 || y === 8;
      const colSeam = (y < 8 && (x === 0 || x === 8)) || (y >= 8 && (x === 4 || x === 12));
      set(x, y, rowSeam || colSeam ? mortar : tones[(r() * tones.length) | 0]);
    }
  }
}

function paintPurpurBlock(set) {
  const seam = 0x5c3762;
  const tones = [0xaa74b0, 0xb782be, 0x9c67a3, 0xbf8cc6];
  const r = makeRng(303);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const s = y === 0 || y === 8 || x === 0 || x === 8;
      const hi = !s && (y === 1 || y === 9 || x === 1 || x === 9);
      set(x, y, s ? seam : hi ? 0xc795ce : tones[(r() * tones.length) | 0]);
    }
  }
}

function paintPurpurPillar(set) {
  const cols = [0x7e4f85, 0x9c67a3, 0xb884bf, 0x9f6ba6, 0x77497e, 0xab77b2, 0xc491cb, 0x85558c];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const base = cols[x % cols.length];
      set(x, y, (y === 0 || y === 15) ? 0x623a69 : base);
    }
  }
}

function paintPurpurTrim(set) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const edge = x === 0 || x === 15 || y === 0 || y === 15;
      set(x, y, edge ? 0x6f4375 : (y < 5 ? 0xd0a2d6 : 0xb27cb8));
    }
  }
}

function paintWindowLit(set) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const border = x <= 2 || x >= 13 || y <= 2 || y >= 13;
      const inner = x >= 4 && x <= 11 && y >= 4 && y <= 11;
      set(x, y, border ? 0x5c3762 : inner ? 0xf5d0fe : 0xd946ef);
    }
  }
}

function paintChorusStem(set) {
  const r = makeRng(404);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const border = x === 0 || x === 15 || y === 0 || y === 15;
      set(x, y, border ? 0x2c1633 : r() < 0.25 ? 0x7d4c86 : r() < 0.5 ? 0x523059 : 0x3d2244);
    }
  }
}

function paintChorusFlower(set) {
  const r = makeRng(505);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const center = x >= 4 && x <= 11 && y >= 4 && y <= 11;
      const bright = x >= 6 && x <= 9 && y >= 6 && y <= 9;
      set(x, y, bright ? 0xfef3c7 : center ? 0xe879f9 : r() < 0.3 ? 0x9333ea : 0x581c87);
    }
  }
}

function paintObsidian(set) {
  const r = makeRng(606);
  const base = [0x0f0a17, 0x171024, 0x1e1430, 0x0a0710];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const v = r();
      set(x, y, v < 0.055 ? 0x43296e : v < 0.12 ? 0x2a1b47 : base[(r() * base.length) | 0]);
    }
  }
}

function paintBedrock(set) {
  const r = makeRng(707);
  const base = [0x3d3a47, 0x26232d, 0x565263, 0x19171e];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      set(x, y, base[(r() * base.length) | 0]);
    }
  }
}

function paintShulkerShell(set) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const rim = y === 0 || y === 15 || x === 0 || x === 15;
      const groove = y === 7 || y === 8;
      set(x, y, rim ? 0x5c3463 : groove ? 0x45244b : (x + y) % 5 === 0 ? 0xb17ab8 : 0x96609d);
    }
  }
}

function paintEndRod(set) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      set(x, y, y >= 13 ? 0x734a7a : x >= 5 && x <= 10 ? 0xfefce8 : 0xe9d5ff);
    }
  }
}

export function createEndTextures() {
  // Shared 4x4 block atlas for islands, pillars, End City & Shulkers.
  const atlasCanvas = makePixelCanvas(64, 64, ctx => {
    const painters = [
      [ATLAS_TILES.end_stone, paintEndStone],
      [ATLAS_TILES.end_bricks, paintEndBricks],
      [ATLAS_TILES.purpur_block, paintPurpurBlock],
      [ATLAS_TILES.purpur_pillar, paintPurpurPillar],
      [ATLAS_TILES.purpur_trim, paintPurpurTrim],
      [ATLAS_TILES.end_window_lit, paintWindowLit],
      [ATLAS_TILES.chorus_stem, paintChorusStem],
      [ATLAS_TILES.chorus_flower, paintChorusFlower],
      [ATLAS_TILES.obsidian, paintObsidian],
      [ATLAS_TILES.bedrock, paintBedrock],
      [ATLAS_TILES.shulker_shell, paintShulkerShell],
      [ATLAS_TILES.end_rod, paintEndRod],
    ];
    for (const [[col, row], fn] of painters) {
      paintTile(ctx, col * 16, row * 16, fn);
    }
  });

  // Dedicated End Portal Frame top & side 16x16 textures.
  const portalFrameTopCanvas = makePixelCanvas(16, 16, ctx => {
    paintTile(ctx, 0, 0, set => {
      const r = makeRng(808);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const outer = x === 0 || y === 0 || x === 15 || y === 15;
          const socket = x >= 4 && x <= 11 && y >= 4 && y <= 11;
          const rim = x >= 2 && x <= 13 && y >= 2 && y <= 13;
          if (socket) set(x, y, 0x0f2d2a);
          else if (outer) set(x, y, 0x16413b);
          else if (rim) set(x, y, r() < 0.25 ? 0x4ca998 : 0x2c786c);
          else set(x, y, 0x225a52);
        }
      }
    });
  });

  const portalFrameSideCanvas = makePixelCanvas(16, 16, ctx => {
    paintTile(ctx, 0, 0, set => {
      const r = makeRng(909);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const isTealTop = y < 4 || ((x < 2 || x > 13) && y < 6);
          if (isTealTop) {
            set(x, y, y === 0 ? 0x3b8f80 : y === 3 ? 0x153a35 : 0x236057);
          } else {
            const arch = y >= 7 && x >= 5 && x <= 10;
            set(x, y, arch ? 0x878048 : r() < 0.25 ? 0xcac37f : 0xe3de9f);
          }
        }
      }
    });
  });

  const eyeCanvas = makePixelCanvas(16, 16, ctx => {
    paintTile(ctx, 0, 0, set => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const dx = x - 7.5;
          const dy = y - 7.5;
          const d = dx * dx + dy * dy;
          if (d < 6) set(x, y, x >= 7 && x <= 8 && y >= 5 && y <= 10 ? 0x05281c : 0x6ee7b7);
          else if (d < 20) set(x, y, x === 6 && y === 6 ? 0xd1fae5 : 0x24b47e);
          else set(x, y, 0x0d5c42);
        }
      }
    });
  });

  const dragonSkinCanvas = makePixelCanvas(32, 32, ctx => {
    const r = makeRng(1111);
    const img = ctx.createImageData(32, 32);
    const d = img.data;
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4;
        const scale = (x + y) % 4 === 0 ? 0x44395c : r() < 0.25 ? 0x342a47 : 0x221b30;
        const accent = (x % 8 === 0 && y % 6 === 0) ? 0x5e4985 : scale;
        d[i] = (accent >> 16) & 255;
        d[i + 1] = (accent >> 8) & 255;
        d[i + 2] = accent & 255;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  const dragonWingCanvas = makePixelCanvas(32, 32, ctx => {
    const img = ctx.createImageData(32, 32);
    const d = img.data;
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4;
        const rib = y < 3 || x < 2 || x === 14 || y === 15;
        const c = rib ? 0x5b4e78 : ((x + y) % 3 === 0 ? 0x271f36 : 0x1c1628);
        d[i] = (c >> 16) & 255;
        d[i + 1] = (c >> 8) & 255;
        d[i + 2] = c & 255;
        d[i + 3] = rib ? 255 : 230;
      }
    }
    ctx.putImageData(img, 0, 0);
  });

  const obsidianColCanvas = makePixelCanvas(16, 16, ctx => paintTile(ctx, 0, 0, paintObsidian));

  const atlas = toTex(atlasCanvas);
  const obsidian = toTex(obsidianColCanvas, { repeat: true });
  const portalFrameTop = toTex(portalFrameTopCanvas);
  const portalFrameSide = toTex(portalFrameSideCanvas);
  const eyeOfEnder = toTex(eyeCanvas);
  const dragonSkin = toTex(dragonSkinCanvas, { repeat: true });
  const dragonWing = toTex(dragonWingCanvas);

  return {
    atlas,
    obsidian,
    portalFrameTop,
    portalFrameSide,
    eyeOfEnder,
    dragonSkin,
    dragonWing,
    dispose() {
      atlas.dispose();
      obsidian.dispose();
      portalFrameTop.dispose();
      portalFrameSide.dispose();
      eyeOfEnder.dispose();
      dragonSkin.dispose();
      dragonWing.dispose();
    },
  };
}
