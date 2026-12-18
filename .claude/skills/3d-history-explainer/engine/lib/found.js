// Found 3D models (Poly Haven, Sketchfab... fetched by scripts/find_models.py) dropped into a scene and adapted:
// scaled to real size, stood on the ground, recoloured, parts hidden. The comic look cel-shades them like
// everything else (texture maps are kept).
//   const car = await found.model('/abs/path/videos/x/assets/models/limo/scene.gltf', { length: 5.4, paint: { body: 0x434a57 } });
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = {};
const url = (src) => (src.startsWith('/') && !src.startsWith('/fs/') ? '/fs' + src : src);

/**
 * model(src, opts) -> THREE.Group (async)
 *   height | length | width | size : target size in metres (height = y, length = longest of x/z, size = longest side)
 *   yaw: radians, so the model faces +x (the engine's convention for vehicles) — check with a still
 *   paint: { '<mesh or material name regex>': 0xrrggbb }  repaint parts (drops their texture: flat comic colour)
 *   tint: 0xrrggbb   multiply every material (keeps textures)
 *   hide: '<regex>'  hide parts by mesh/material name (e.g. modern number plates, logos, extra props)
 *   flatColours: true  replace every texture by its average colour (clean comic fills, faster)
 *   anim: true | '<clip name regex>'  play the model's own animation via group.userData.update(t)
 *   names: true  console.warn the mesh/material names (to find what to paint/hide)
 */
export async function model(src, { height, length, width, size, yaw = 0, paint, tint, hide, flatColours = false, anim, names = false } = {}) {
  const gltf = await (cache[src] ??= loader.loadAsync(url(src)));
  const inner = gltf.scene.clone(true);
  const g = new THREE.Group();
  inner.rotation.y = yaw;
  g.add(inner);
  const list = [];
  inner.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => m.clone());
    o.material = Array.isArray(o.material) ? mats : mats[0];
    const id = `${o.name} ${mats.map((m) => m.name).join(' ')}`;
    list.push(id);
    if (hide && new RegExp(hide, 'i').test(id)) { o.visible = false; return; }
    for (const m of mats) {
      if (flatColours && m.map && m.map.image) {
        const c = document.createElement('canvas'); c.width = c.height = 1;
        c.getContext('2d').drawImage(m.map.image, 0, 0, 1, 1);
        const [r, gg, b] = c.getContext('2d').getImageData(0, 0, 1, 1).data;
        m.color.multiply(new THREE.Color().setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace)); m.map = null;
      }
      if (paint) for (const [re, col] of Object.entries(paint)) if (new RegExp(re, 'i').test(`${o.name} ${m.name}`)) { m.color.set(typeof col === 'string' && col.startsWith('0x') ? parseInt(col, 16) : col); m.map = null; }
      if (tint !== undefined) m.color.multiply(new THREE.Color(tint));
      m.needsUpdate = true;
    }
  });
  if (names) console.warn('MODEL_PARTS', JSON.stringify(list));
  // scale to the requested real-world size, then stand it on y=0 centred on x/z
  g.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(g), s = box.getSize(new THREE.Vector3());
  const k = height ? height / s.y : length ? length / Math.max(s.x, s.z) : width ? width / Math.min(s.x, s.z) : size ? size / Math.max(s.x, s.y, s.z) : 1;
  inner.scale.multiplyScalar(k);
  g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -box.min.y, -c.z);
  if (anim && gltf.animations.length) {
    const mixer = new THREE.AnimationMixer(inner);
    const clip = typeof anim === 'string' ? gltf.animations.find((a) => new RegExp(anim, 'i').test(a.name)) : gltf.animations[0];
    const act = mixer.clipAction(clip || gltf.animations[0]); act.play();
    g.userData.update = (t) => { act.time = t % act.getClip().duration; mixer.update(0); };
  }
  g.userData.parts = list;
  return g;
}
