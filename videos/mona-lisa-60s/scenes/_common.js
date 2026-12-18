// Shared dressing for the Mona Lisa film: found textures (Poly Haven, CC0) and public-domain paintings (Commons).
export const A = (p) => decodeURIComponent(new URL('../assets/' + p, import.meta.url).pathname);
export const PAINTINGS = ['p_titian_monk', 'p_titian_bacchus', 'p_veronese_magi'];

const texCache = new Map();
export async function tex(THREE, found, path, repeat = 1) {
  return found.surface(A(path), { repeat });
}
export async function image(THREE, path, found) {
  if (!texCache.has(path)) texCache.set(path, found.surface(A(path), { repeat: 1 }).then((t) => {
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }));
  return texCache.get(path);
}

/** a painting in a gilt frame; origin at the bottom centre of the frame, facing +z. height = picture height (m) */
export async function framed(THREE, found, name, height = 1.2, { frame = 0.12, gilt = 0x5e4214 } = {}) {
  const t = await image(THREE, `2d/${name}.png`, found);
  const w = height * t.image.width / t.image.height;
  const g = new THREE.Group();
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, height), new THREE.MeshBasicMaterial({ map: t }));
  pic.position.set(0, frame + height / 2, 0.03); pic.userData.keepMaterial = true; g.add(pic);
  const m = new THREE.MeshStandardMaterial({ color: gilt, roughness: 0.6, metalness: 0.0 });
  const bar = (bw, bh, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.07), m); b.position.set(x, y, 0.035); g.add(b); };
  bar(w + 2 * frame, frame, 0, frame / 2); bar(w + 2 * frame, frame, 0, height + frame * 1.5);
  bar(frame, height + 2 * frame, -w / 2 - frame / 2, height / 2 + frame); bar(frame, height + 2 * frame, w / 2 + frame / 2, height / 2 + frame);
  g.userData.size = [w + 2 * frame, height + 2 * frame];
  g.userData.pic = pic;
  return g;
}
