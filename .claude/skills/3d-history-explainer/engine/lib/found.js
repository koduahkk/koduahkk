// Found 3D models (Poly Haven, Sketchfab... fetched by scripts/find_models.py) dropped into a scene and adapted:
// scaled to real size, stood on the ground, recoloured, parts hidden. The comic look cel-shades them like
// everything else (texture maps are kept).
//   const car = await found.model('/abs/path/videos/x/assets/models/limo/scene.gltf', { length: 5.4, paint: { body: 0x434a57 } });
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
// Older Sketchfab exports use KHR_materials_pbrSpecularGlossiness, which three.js dropped: without this their
// diffuse texture (and its alpha, e.g. leaf cards on trees) never loads and the model renders blank.
loader.register((parser) => ({
  name: 'KHR_materials_pbrSpecularGlossiness',
  extendMaterialParams(i, params) {
    const ext = parser.json.materials[i].extensions?.KHR_materials_pbrSpecularGlossiness;
    if (!ext) return Promise.resolve();
    const f = ext.diffuseFactor || [1, 1, 1, 1];
    params.color = new THREE.Color().setRGB(f[0], f[1], f[2], THREE.LinearSRGBColorSpace); params.opacity = f[3];
    params.metalness = 0; params.roughness = 1 - (ext.glossinessFactor ?? 0.5);
    return ext.diffuseTexture ? parser.assignTexture(params, 'map', ext.diffuseTexture, THREE.SRGBColorSpace) : Promise.resolve();
  },
}));
const cache = {};
const url = (src) => (src.startsWith('/') && !src.startsWith('/fs/') && !src.startsWith('/engine/') ? '/fs' + src : src);

/**
 * model(src, opts) -> THREE.Group (async)
 *   height | length | width | size : target size in metres (height = y, length = longest of x/z, size = longest side)
 *   yaw: radians, so the model faces +x (the engine's convention for vehicles) — check with a still
 *   paint: { '<mesh or material name regex>': 0xrrggbb }  repaint parts (drops their texture: flat comic colour)
 *   tint: 0xrrggbb   multiply every material (keeps textures)
 *   hide: '<regex>'  hide parts by mesh/material name (e.g. modern number plates, logos, extra props)
 *   flatColours: true  replace every texture by its average colour (clean comic fills, faster)
 *   anim: true | '<clip name regex>'  play the model's own animation via group.userData.update(t)
 *   skinned: true  a model with bones (an animal): its own copy of the bones, so that it can be scaled, placed and used more than once
 *   names: true  console.warn the mesh/material names (to find what to paint/hide)
 */
export async function model(src, { height, length, width, size, yaw = 0, paint, tint, hide, flatColours = false, anim, skinned = false, names = false } = {}) {
  const gltf = await (cache[src] ??= loader.loadAsync(url(src)));
  const inner = skinned ? (await import('three/addons/utils/SkeletonUtils.js')).clone(gltf.scene) : gltf.scene.clone(true);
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

const texLoader = new THREE.TextureLoader();

/**
 * sky(world, path, { yaw, fog }) — a found panorama (equirectangular JPG from find_models.py --type hdris) as the
 * scene's sky and far landscape. Replaces the gradient dome; the fog takes the panorama's horizon colour so
 * near terrain melts into the photo. yaw (radians) turns the panorama to put the right mountains behind the action.
 *
 * grounded: { height = 1.7, radius = 40 } projects the photo onto a dome with a flat floor instead (three's
 * GroundedSkybox): the photo's own street/floor becomes the ground at the right scale, so there is no seam between
 * a 3D ground and the photo, and buildings sit at a believable distance. height = how high the photographer's
 * camera was (≈1.5–2 m; larger = the floor reads bigger). Keep the scene camera within a few metres of the origin
 * (the photo position) and don't add your own ground plane; a shadow catcher at y = 0 keeps people's shadows.
 */
/**
 * forest(path, { count, area: [[x0,x1],[z0,z1]], h: [min,max], seed, avoid(x,z), ground(x,z), tint }) — a wood
 * from a found tree model (Sketchfab pines etc.): each mesh of the model is one tree variant, scattered `count`
 * times with random variant, height and turn. Leaf cards get a hard alpha cut (alphaTest 0.5, not blended) so
 * they sort and ink cleanly. tint darkens/colours the leaves for the light (night ≈ 0x5a8098, day ≈ 0x8a9a80).
 */
export async function forest(path, { count = 80, area = [[-20, 20], [-30, -4]], h = [8, 14], seed = 5, avoid = null, ground = () => 0, tint = null } = {}) {
  const src = await model(path, { height: 1 });
  src.updateMatrixWorld(true);
  const variants = [];
  src.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    for (const m of [].concat(o.material)) { m.transparent = false; m.alphaTest = 0.5; m.depthWrite = true; m.side = THREE.DoubleSide; m.metalness = 0; if (tint && m.color) m.color.multiply(new THREE.Color(tint)); }
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.computeBoundingBox();
    const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()); g.translate(-c.x, -bb.min.y, -c.z);
    variants.push({ g, m: o.material, hh: bb.max.y - bb.min.y });
  });
  const out = new THREE.Group(); let k = seed * 7919 + 1; const R = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  for (let i = 0, tries = 0; i < count && tries < count * 20; tries++) {
    const x = area[0][0] + R() * (area[0][1] - area[0][0]), z = area[1][0] + R() * (area[1][1] - area[1][0]);
    if (avoid && avoid(x, z)) continue;
    const v = variants[Math.floor(R() * variants.length)], H = h[0] + R() * (h[1] - h[0]);
    const t = new THREE.Mesh(v.g, v.m); t.scale.setScalar(H / v.hh); t.position.set(x, ground(x, z), z); t.rotation.y = R() * 6.28; t.castShadow = true; out.add(t); i++;
  }
  return out;
}

export async function sky(world, path, { yaw = 0, fog, fogRow = 17, grounded = null } = {}) {
  const tex = await texLoader.loadAsync(url(path));
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const { scene } = world;
  scene.background = tex;
  scene.backgroundRotation = new THREE.Euler(0, yaw, 0);
  scene.children.filter((o) => o.isMesh && o.renderOrder === -1000).forEach((o) => (o.visible = false));
  // fog colour: a thin band of the panorama (row 17 of 32 = the ground just below the horizon, so far terrain melts into it)
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const g = c.getContext('2d'); g.drawImage(tex.image, 0, 0, 64, 32);
  const d = g.getImageData(0, fogRow, 64, 2).data; let r = 0, gg = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4, col = new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
  if (grounded) {
    const { GroundedSkybox } = await import('three/addons/objects/GroundedSkybox.js');
    const h = grounded.height ?? 1.7, r = grounded.radius ?? 40;
    const map = tex.clone(); map.mapping = THREE.UVMapping; map.needsUpdate = true;
    const dome = new GroundedSkybox(map, h, r, 96);
    dome.position.y = h; dome.rotation.y = yaw; dome.userData.keepMaterial = true; dome.renderOrder = -900;
    dome.material.fog = false; dome.material.toneMapped = false;
    scene.add(dome);
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r), new THREE.ShadowMaterial({ opacity: grounded.shadow ?? 0.35 }));
    catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.002; catcher.receiveShadow = true; catcher.userData.keepMaterial = true;
    scene.add(catcher);
    scene.fog = null;
    return tex;
  }
  if (fog === 0) scene.fog = null;
  else { scene.fog = new THREE.FogExp2(col, fog ?? (scene.fog?.density || 0.002)); }
  return tex;
}

/** surface(dir|file, { repeat }) — a found texture (Poly Haven *_diff_1k.jpg) as a tiling colour map. */
export async function surface(path, { repeat = 1 } = {}) {
  let p = path;
  if (!/\.(jpe?g|png)$/i.test(p)) {
    const name = p.replace(/\/$/, '').split('/').pop();
    p = `${p.replace(/\/$/, '')}/${name}_diff_1k.jpg`;
  }
  const t = await texLoader.loadAsync(url(p));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...(Array.isArray(repeat) ? repeat : [repeat, repeat]));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * cards(pngs, { count, area:[[x0,x1],[z0,z1]], h:[min,max], seed, avoid(x,z), ground(x,z) }) — many found/baked
 * cut-outs (trees, bushes) as crossed vertical cards in ONE mesh: thousands of photoreal-looking trees for the
 * cost of a few hundred triangles. Unlit (the sprite carries its own shading and ink), fogged.
 */
export async function cards(pngs, { count = 300, area = [[-100, 100], [-100, 100]], h = [6, 14], seed = 3, avoid = null, ground = () => 0, cross = true } = {}) {
  const list = Array.isArray(pngs) ? pngs : [pngs];
  const texs = await Promise.all(list.map((p) => texLoader.loadAsync(url(p))));
  let s = seed >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const g = new THREE.Group();
  texs.forEach((tex, ti) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    const aspect = tex.image.width / tex.image.height;
    const pos = [], uv = [], idx = [];
    const quad = (x, y, z, w, hh, ang) => {
      const dx = Math.cos(ang) * w / 2, dz = Math.sin(ang) * w / 2, b = pos.length / 3;
      pos.push(x - dx, y, z - dz, x + dx, y, z + dz, x + dx, y + hh, z + dz, x - dx, y + hh, z - dz);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    let placed = 0, tries = 0;
    while (placed < Math.round(count / texs.length) && tries++ < count * 20) {
      const x = area[0][0] + rnd() * (area[0][1] - area[0][0]), z = area[1][0] + rnd() * (area[1][1] - area[1][0]);
      if (avoid && avoid(x, z)) continue;
      const hh = h[0] + rnd() * (h[1] - h[0]), y = ground(x, z) - 0.03 * hh, a = rnd() * Math.PI;  // sink 3 %: hides root discs
      quad(x, y, z, hh * aspect, hh, a);
      if (cross) quad(x, y, z, hh * aspect, hh, a + Math.PI / 2);
      placed++;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, fog: true }));
    m.frustumCulled = false;
    g.add(m);
  });
  return g;
}


/**
 * flipbook: a flat cut-out that plays a PNG sequence (e.g. remotion/render.mjs output) as its texture.
 *   dir      folder of frames named 00.png, 01.png … (zero-padded to the digits of frames-1, Remotion's naming)
 *   frames   how many frames there are
 *   height   metres; width follows the image aspect
 *   ground   where the ground line is, as a fraction of the image height from the top (1 = bottom edge);
 *            the mesh's origin sits on it, horizontally centred (anchor: 'top' hangs it from its top edge)
 *   fps / rate / start / loop   playback: frame = floor((t - start) * fps * rate), wrapped or held
 *   flip     mirror left-right;  blend: soft alpha (light cones) instead of a hard cut-out
 * The plane faces +z. Seen from behind it shows mirrored, which is right for a side-view vehicle.
 * userData.frame holds the frame on screen, so a scene can sync lights to it.
 */
const FLIP = new Map();
export async function flipbook(dir, { frames, height = 2, ground = 1, anchor = 'ground', fps = 30, rate = 1, start = 0,
  loop = true, flip = false, blend = false, gain = 1.0 } = {}) {
  const pad = String(frames - 1).length;
  if (!FLIP.has(dir)) {  // frames are shared by every flipbook of the same folder (18 banners = one set)
    FLIP.set(dir, Promise.all(Array.from({ length: frames }, (_, i) =>
      texLoader.loadAsync(url(`${dir}/${String(i).padStart(pad, '0')}.png`)))).then((ts) => {
      ts.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; }); return ts; }));
  }
  const texs = await FLIP.get(dir);
  const { width: w0, height: h0 } = texs[0].image, w = height * w0 / h0;
  const geo = new THREE.PlaneGeometry(w, height);
  geo.translate(0, anchor === 'top' ? -height / 2 : height / 2 - height * (1 - ground), 0);
  const mat = new THREE.MeshBasicMaterial({ map: texs[0], side: THREE.DoubleSide, fog: true,
    ...(blend ? { transparent: true, depthWrite: false } : { alphaTest: 0.5 }) });
  mat.color.setScalar(gain);
  const m = new THREE.Mesh(geo, mat);
  if (flip) m.scale.x = -1;
  m.userData.keepMaterial = true; m.frustumCulled = false; m.userData.frame = 0;
  m.userData.update = (t) => {
    let f = Math.floor((t - start) * fps * rate);
    f = loop ? ((f % frames) + frames) % frames : Math.max(0, Math.min(frames - 1, f));
    m.userData.frame = f; mat.map = texs[f];
  };
  return m;
}

