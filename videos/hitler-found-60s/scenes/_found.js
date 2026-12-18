// Shared found-asset dressing for this film (everything here comes from Poly Haven, CC0; see assets/*/credits.json).
export const A = (p) => decodeURIComponent(new URL('../assets/' + p, import.meta.url).pathname);
export const FIRS = ['fir_tree_01_00', 'fir_tree_01_01', 'fir_tree_01_02', 'fir_sapling_medium_00', 'fir_sapling_medium_01',
  'fir_sapling_medium_02'].map((n) => A(`2d/${n}.png`));
export const SHRUBS = ['shrub_04_00', 'shrub_04_01', 'shrub_04_02', 'shrub_04_03', 'shrub_03_00', 'shrub_03_01'].map((n) => A(`2d/${n}.png`));

/** real grass and asphalt on the engine's valley terrain; real Alpine panorama as sky */
export async function dressValley({ THREE, world, found }, val, { sky = 'alps_field', yaw = 0, fog = 0.0016, grass = 'alps_meadow', grassRepeat = 600, road = 'asphalt_02', roadWidth = 7 } = {}) {
  await found.sky(world, A(`sky/${sky}/sky.jpg`), { yaw, fog });
  const terrain = val.children.find((m) => m.isMesh && m.material.vertexColors);
  const roadM = val.children.find((m) => m.isMesh && m.material.polygonOffset);
  terrain.material.map = await found.surface(A(`tex/${grass}`), { repeat: grassRepeat });
  terrain.material.vertexColors = false; terrain.material.color.setRGB(1.1, 1.1, 1.0);  // the photo carries the colour
  terrain.material.flatShading = false; terrain.material.needsUpdate = true;
  // photo ground: keep its own lit material and keep it out of the ink pass (no line where it meets the photo sky)
  terrain.userData.keepMaterial = true;
  terrain.geometry.computeVertexNormals();
  if (roadM) {
    const n = roadM.geometry.attributes.position.count, uv = [];
    for (let i = 0; i < n; i++) uv.push(i % 2, (i >> 1) * 4 / roadWidth);
    roadM.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    roadM.material.map = await found.surface(A(`tex/${road}`), { repeat: 1 });
    roadM.userData.keepMaterial = true;
    roadM.material.color.set(0xb8b8b8); roadM.material.metalness = 0; roadM.material.roughness = 0.8; roadM.material.needsUpdate = true;
  }
}

/** found cut-out cards, brightened: unlit sprites otherwise read darker than the lit, cel-shaded world */
export async function cards(found, pngs, opts, gain = 1.45) {
  const g = await found.cards(pngs, opts);
  g.traverse((m) => { if (m.isMesh) m.material.color.setScalar(gain); });
  return g;
}

// Remotion drawings (../../.claude/skills/3d-history-explainer/remotion, rendered into assets/remotion):
// frames, height in metres and where the ground line sits in each image (fraction from the top).
const SPR = {
  limo: { frames: 30, height: 2.5, ground: 498 / 520 },
  touring: { frames: 30, height: 2.26, ground: 452 / 470 },
  truck: { frames: 30, height: 3.3, ground: 540 / 560 },
  pram: { frames: 46, height: 1.25, ground: 628 / 640 },
  mine: { frames: 36, height: 3.15, ground: 196 / 700 },      // origin on the road surface
  banner: { frames: 70, height: 11.5, ground: 1194 / 1200 },
  lamp: { frames: 40, height: 2.3, anchor: 'top', blend: true, loop: false },
};
export const sprite = (found, id, opts = {}) => found.flipbook(A('remotion/' + id), { ...SPR[id], ...opts });
