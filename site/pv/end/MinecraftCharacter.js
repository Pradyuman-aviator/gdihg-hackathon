// Plunging Minecraft character falling straight into the End Portal vortex along scroll progress,
// wearing the project's actual 64x64 developer skin (assets/me.png),
// clipped cleanly at the swirling portal surface with purple portal rim illumination.
import * as THREE from './three.js';
import { paintSkin, boxRegions } from '../../../engine/world/skin.js';
import { makeCanvas } from './textures.js';

// The player body as engine/world/avatar.js builds it (8-px head with a hat
// layer, 12-px limbs, 32 px tall), without its walking, swimming and phone
// poses. avatar.js needs the page's import map and DOM, which the worker
// drawing this scene does not have.
const PX = 1.8 / 32;

function skinnedBox(w, h, d, regions, material, inflate = 0) {
  const g = new THREE.BoxGeometry((w + inflate) * PX, (h + inflate) * PX, (d + inflate) * PX);
  const uv = g.getAttribute('uv');
  regions.forEach(([x, y, rw, rh], face) => {
    const u0 = x / 64, u1 = (x + rw) / 64, vt = 1 - y / 64, vb = 1 - (y + rh) / 64;
    const o = face * 4;
    uv.setXY(o, u0, vt); uv.setXY(o + 1, u1, vt); uv.setXY(o + 2, u0, vb); uv.setXY(o + 3, u1, vb);
  });
  return new THREE.Mesh(g, material);
}

function buildPlayer(material) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const torso = skinnedBox(8, 12, 4, boxRegions(16, 16, 8, 12, 4), material);
  torso.position.y = 18 * PX;
  body.add(torso);
  const head = new THREE.Group();
  head.position.y = 24 * PX;
  const headMesh = skinnedBox(8, 8, 8, boxRegions(0, 0, 8, 8, 8), material);
  const hat = skinnedBox(8, 8, 8, boxRegions(32, 0, 8, 8, 8), material, 1);
  headMesh.position.y = hat.position.y = 4 * PX;
  head.add(headMesh, hat);
  body.add(head);
  const limb = (u, v, x, y, drop) => {
    const pivot = new THREE.Group();
    pivot.position.set(x * PX, y * PX, 0);
    const mesh = skinnedBox(4, 12, 4, boxRegions(u, v, 4, 12, 4), material);
    mesh.position.y = drop * PX;
    pivot.add(mesh);
    body.add(pivot);
    return pivot;
  };
  // Character's right is -x when facing +z.
  return {
    root, body,
    armR: limb(40, 16, -6, 22, -5), armL: limb(32, 48, 6, 22, -5),
    legR: limb(0, 16, -2, 12, -6), legL: limb(16, 48, 2, 12, -6),
  };
}

// The skin PNG once it is fetched, pre-decoded, or passed as an ImageBitmap.
// Until then the texture is blank and `ready` is false so the character never
// flashes the default green-hoodie skin mid-fall. If loading fails or dimensions
// are not 64x64, paintSkin() runs once as a fallback.
function skinTexture(skinUrl, { skinBitmap = null, onSkin } = {}) {
  const canvas = makeCanvas(64, 64);
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;

  const skin = { tex, ready: false, readyPromise: null, applyBitmap: null };
  const finish = img => {
    if (img) {
      ctx.clearRect(0, 0, 64, 64);
      ctx.drawImage(img, 0, 0);
      img.close?.();
    } else if (!skin.ready) {
      paintSkin(ctx);
    }
    tex.needsUpdate = true;
    skin.ready = true;
    onSkin?.();
  };
  const applyBitmap = img => {
    if (!img || img.width !== 64 || img.height !== 64) return false;
    finish(img);
    return true;
  };
  skin.applyBitmap = applyBitmap;

  if (applyBitmap(skinBitmap)) {
    skin.readyPromise = Promise.resolve(true);
  } else if (skinUrl) {
    skin.readyPromise = fetch(skinUrl)
      .then(res => (res.ok ? res.blob() : null))
      .then(blob => (blob ? createImageBitmap(blob) : null))
      .then(img => {
        if (img && img.width === 64 && img.height === 64) {
          finish(img);
          return true;
        }
        img?.close?.();
        console.warn(img ? 'Not a 64×64 skin:' : 'Skin not found:', skinUrl);
        finish(null);
        return false;
      })
      .catch(() => {
        console.warn('Skin not found:', skinUrl);
        finish(null);
        return false;
      });
  } else {
    skin.readyPromise = Promise.resolve().then(() => {
      finish(null);
      return false;
    });
  }
  return skin;
}

export function createMinecraftCharacter(skinUrl = 'assets/me.png', { clipPlane = null, skinBitmap = null, onSkin } = {}) {
  // The group stays visible until the first update() so that the shader
  // warm-up in EndWorld.js, which skips hidden objects, compiles it. The blank
  // texture is fully transparent and alphaTest discards it, so nothing shows.
  const group = new THREE.Group();

  // MeshStandardMaterial for crisp directional + purple under-lighting.
  const skin = skinTexture(skinUrl, { skinBitmap, onSkin });
  const skinTex = skin.tex;
  const ready = skin.readyPromise;
  const applyBitmap = skin.applyBitmap;
  const litMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    alphaTest: 0.5,
    roughness: 0.72,
    metalness: 0.06,
    emissive: new THREE.Color(0x1f0a38),
    emissiveIntensity: 0.25,
    clippingPlanes: clipPlane ? [clipPlane] : [],
  });
  const av = buildPlayer(litMat);

  // Base avatar height scaled to match mascot.js crater handoff over the 3x3 End Portal.
  av.root.scale.setScalar(1.52);
  group.add(av.root);

  // Flailing plunge pose matching mascot.js's transition as character drops into the portal.
  const applyFallPose = (time, fallT) => {
    const flailSpeed = 13.5;
    av.body.position.y = 0;
    av.body.rotation.x = -0.22 + fallT * 0.28 + Math.sin(time * 3.1) * 0.05;
    av.body.rotation.z = Math.sin(time * 4.2) * 0.06;

    // Arms flung upward & waving rapidly while plummeting into the portal well.
    av.armL.rotation.set(-0.2 + Math.sin(time * flailSpeed) * 0.42, 0, 2.52 + Math.cos(time * 9.0) * 0.22);
    av.armR.rotation.set(-0.2 + Math.cos(time * flailSpeed) * 0.42, 0, -2.52 - Math.sin(time * 9.0) * 0.22);

    // Kicking legs in freefall before slipping beneath the cosmic portal plane.
    av.legR.rotation.set(-0.72 + Math.sin(time * 12.0) * 0.34, 0, -0.08);
    av.legL.rotation.set(0.32 - Math.sin(time * 12.0) * 0.34, 0, 0.08);
  };

  applyFallPose(0, 0);

  return {
    group,
    avatar: av,
    ready,
    setSkinBitmap: applyBitmap,
    update(time, progress = 0) {
      // Handoff window: hidden while mascot.js handles #contact -> #void (progress <= 0.04),
      // then falls cleanly from mid-air directly DOWN through the portal vortex (0.04 -> 0.44),
      // hiding cleanly once submerged before "See you inside PeakHacks" emerges.
      if (!skin.ready || progress <= 0.04 || progress >= 0.45) {
        group.visible = false;
        return;
      }
      group.visible = true;

      const fallT = Math.max(0, Math.min(1, (progress - 0.04) / 0.40));
      const eased = fallT * fallT * 0.45 + fallT * 0.55; // accelerating gravity pull into vortex
      applyFallPose(time, fallT);

      // Descend from y = 2.15 (matching mascot.js crater handoff) straight through portal surface (y = 0.73) down to -1.75.
      group.position.set(0, 2.15 - eased * 3.9, 0.12 * (1 - fallT));
      group.rotation.y = Math.sin(time * 1.4) * 0.14 + fallT * 0.55;
      const pullScale = 1.52 * (1 - eased * 0.42);
      av.root.scale.setScalar(pullScale);
      litMat.emissiveIntensity = 0.22 + fallT * 0.55 + 0.1 * Math.sin(time * 4.0);
    },
    dispose() {
      av.root.traverse(obj => obj.geometry?.dispose());
      litMat.dispose();
      skinTex.dispose();
    },
  };
}
