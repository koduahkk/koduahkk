// E2 (~4 s): "a pass, and a box in the vault". Top-down on the desk: a tenant's access card (generic, a grey
// silhouette where the photo goes) and a safe-deposit key with a numbered tag; slow push and turn.
export const meta = { dur: 4.5, style: 'indoor', fov: 30, look: 'flat', shadowSize: 1, override: { fog: 0.0, flat: { hemi: 1.3, point: 0.3, exposure: 0.9 } } };
export async function build({ THREE, world }) {
  const { scene, camera } = world;
  const M = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2, 0.05, 1.2), M(0x7a5638, 0.6)); desk.position.y = -0.025; scene.add(desk);
  // card face drawn on a canvas
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 324; const x = cv.getContext('2d');
  x.fillStyle = '#f2f0ea'; x.fillRect(0, 0, 512, 324); x.fillStyle = '#2b4f7e'; x.fillRect(0, 0, 512, 70);
  x.fillStyle = '#ffffff'; x.font = 'bold 40px sans-serif'; x.fillText('ACCESS', 24, 50);
  x.fillStyle = '#9aa0a6'; x.fillRect(28, 96, 140, 180); x.fillStyle = '#6e747a'; x.beginPath(); x.arc(98, 160, 36, 0, 7); x.fill(); x.fillRect(48, 210, 100, 66);
  x.fillStyle = '#3a3f46'; for (let i = 0; i < 4; i++) x.fillRect(196, 110 + i * 34, 220 - i * 40, 14);
  for (let i = 0; i < 40; i++) x.fillRect(196 + i * 7, 260, (i * 7) % 3 + 2, 40);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.0856, 0.001, 0.054), [M(0xf2f0ea), M(0xf2f0ea), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), M(0xf2f0ea), M(0xf2f0ea), M(0xf2f0ea)]);
  card.position.set(-0.03, 0.001, 0.005); card.rotation.y = 0.18; scene.add(card);
  // key: brass bow, shank and bit, on a ring with a numbered paper tag
  const brass = M(0xc9a24e, 0.3, 0.8), key = new THREE.Group();
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.004, 8, 20), brass); bow.rotation.x = Math.PI / 2; key.add(bow);
  const shank = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.003, 0.006), brass); shank.position.x = 0.035; key.add(shank);
  for (const [px, w] of [[0.05, 0.006], [0.056, 0.004], [0.062, 0.007]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.003, w), brass); b.position.set(px, 0, 0.005 + w / 2); key.add(b); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0012, 6, 24), M(0xb8bcc2, 0.3, 0.9)); ring.rotation.x = Math.PI / 2; ring.position.x = -0.018; key.add(ring);
  const tg = document.createElement('canvas'); tg.width = 128; tg.height = 72; const y = tg.getContext('2d'); y.fillStyle = '#efe6cf'; y.fillRect(0, 0, 128, 72); y.fillStyle = '#222'; y.font = 'bold 40px sans-serif'; y.fillText('No.', 8, 50);
  const tt = new THREE.CanvasTexture(tg); tt.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.0008, 0.017), [M(0xefe6cf), M(0xefe6cf), new THREE.MeshStandardMaterial({ map: tt }), M(0xefe6cf), M(0xefe6cf), M(0xefe6cf)]);
  tag.position.set(-0.042, 0, 0.004); tag.rotation.y = 0.5; key.add(tag);
  key.position.set(0.055, 0.003, 0.025); key.rotation.y = -0.6; scene.add(key);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 12), M(0x1c1c20, 0.4, 0.3)); pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.9; pen.position.set(-0.1, 0.0045, -0.075); scene.add(pen);
  const lamp = new THREE.PointLight(0xffe2b0, 0.6, 2, 2); lamp.position.set(0.3, 0.5, -0.2); scene.add(lamp);
  return (t, u) => {
    const e = THREE.MathUtils.smoothstep(u, 0, 1);
    camera.position.set(0.02 + e * 0.02, 0.34 - e * 0.1, 0.16 - e * 0.05); camera.lookAt(0.02, 0, 0.0);
    world.aimKey(0, 0, 0);
    return 0.3;
  };
}
