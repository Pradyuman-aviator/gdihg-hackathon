// Atmospheric deep-space backdrop texture (nebula sky plane) and exponential End void fog.
import * as THREE from './three.js';

export function createAtmosphere(scene, nebulaUrl = 'assets/end-nebula-bg.jpg') {
  scene.background = new THREE.Color(0x04020a);
  scene.fog = new THREE.FogExp2(0x060310, 0.0115);

  // ImageBitmapLoader loads with fetch, so it also works in the worker that
  // draws the scene. A bitmap ignores Texture.flipY, so the bitmap is flipped.
  const tex = new THREE.Texture();
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  let disposed = false;
  new THREE.ImageBitmapLoader()
    .setOptions({ imageOrientation: 'flipY' })
    .load(nebulaUrl, bitmap => {
      if (disposed) return;
      tex.image = bitmap;
      tex.needsUpdate = true;
    }, undefined, () => console.warn('End Dimension backdrop not found:', nebulaUrl));

  const skyGeo = new THREE.PlaneGeometry(178, 104);
  const skyMat = new THREE.MeshBasicMaterial({
    map: tex,
    depthWrite: false,
    depthTest: true,
    fog: false,
    color: new THREE.Color().setRGB(2.05, 1.65, 2.55),
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.position.set(0, 4.2, -52);
  skyMesh.renderOrder = -10;
  scene.add(skyMesh);

  return {
    skyMesh,
    update(time, camX, camY) {
      skyMesh.position.x = camX * 0.35 + Math.sin(time * 0.08) * 0.6;
      skyMesh.position.y = 4.2 + camY * 0.2 + Math.cos(time * 0.06) * 0.4;
    },
    dispose() {
      disposed = true;
      skyGeo.dispose();
      skyMat.dispose();
      tex.dispose();
    },
  };
}
