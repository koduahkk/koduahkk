// The idea that won: a claw comes down on a steel pipe, closes round the hull, and pulls.
import * as C from './_common.js';
export const meta = { dur: 9.5, style: 'hologram', fov: 36, look: 'flat' };
export async function build({ THREE, world, fx }) {
  const { scene, camera } = world, { V, smooth, lerp } = C; scene.fog = null; const grid = fx.holoGrid(260, 52); scene.add(grid);
  const sub = await C.target(); fx.xray(sub, { wire: 0.004, strength: 0.13 }); const S = new THREE.Group(); S.add(sub); scene.add(S);
  const c = C.claw(); const G = new THREE.Group(); G.add(c); scene.add(G); c.traverse((o) => { if (o.isMesh) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), new THREE.LineBasicMaterial({ color: 0xffd27a })); e.userData.keepMaterial = true; o.userData.edge = e; } }); const ms = []; c.traverse((o) => o.isMesh && ms.push(o)); ms.forEach((o) => { o.material = new THREE.MeshBasicMaterial({ color: 0xc9781c, transparent: true, opacity: o.isInstancedMesh ? 0.8 : 0.42 }); o.userData.keepMaterial = true; if (!o.isInstancedMesh) o.add(o.userData.edge); });
  const pipe = new THREE.Group(); for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 17.6, 16), new THREE.MeshBasicMaterial({ color: 0xe9f1ff })); p.userData.keepMaterial = true; const j = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.6, 16), new THREE.MeshBasicMaterial({ color: 0x8fb4ff })); j.userData.keepMaterial = true; p.position.y = 23 + i * 18; j.position.y = 14.4 + i * 18; pipe.add(p, j); } G.add(pipe);
  return (t) => { const dn = smooth(t, -0.6, 3.9), k = smooth(t, 4.5, 6.0), up = Math.pow(smooth(t, 6.4, 9.8), 1.2) * 46, y = lerp(52, 8.9, dn) + up; G.position.y = y; S.position.y = up; c.userData.close([...Array(8)].map((_, i) => smooth(t, 4.4 + i * 0.09, 5.6 + i * 0.09)));
    const a = 1.12 + t * 0.03; camera.position.set(Math.cos(a) * 96, 27 + up * 0.55, Math.sin(a) * 96); camera.lookAt(0, lerp(26, 13, dn) + up * 0.75, 0); return 96; };
}
