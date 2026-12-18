// Flashback (graded as newsreel): helicopters on a night desert strip, one burning, a transport plane behind.
export const meta = { dur: 4, style: 'dusk', fov: 34, look: 'flat', shadowSize: 120,
  override: { sky: ['#2a2622', '#6d6152'], fog: 0.004 } };

export function build({ THREE, world, props, fx }) {
  const { scene, camera } = world;
  scene.add(props.terrain({ size: 2000, height: 18, seed: 5, scale: 160, color: '#7a6a55', flatRadius: 150, flatCentre: [0, 0] }));
  const hs = [];
  for (const [x, z, ry] of [[-14, 4, 0.3], [4, -10, -0.2], [20, 8, 0.6]]) {
    const h = props.helicopter({ color: 0x5b5a52 }); h.position.set(x, 0, z); h.rotation.y = ry; scene.add(h); hs.push(h);
  }
  hs.forEach((h) => { h.userData.update = null; });
  // the transport plane: a long fuselage + wings, dark, behind
  const pl = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x4a4a46, roughness: 0.8 });
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 30, 14), m); fus.rotation.z = Math.PI / 2; fus.position.y = 3; pl.add(fus);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 40), m); wing.position.set(2, 5, 0); pl.add(wing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(5, 8, 0.5), m); fin.position.set(-13, 8, 0); pl.add(fin);
  pl.position.set(10, 0, -40); pl.rotation.y = 0.25; scene.add(pl);
  // fire on the far helicopter
  const fire = new THREE.PointLight(0xff8a3a, 900, 70, 2); fire.position.set(22, 4, 9); scene.add(fire);
  const flames = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(1.2 - i * 0.08, 4 + i * 0.6, 7), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb050 : 0xff6a20, toneMapped: false }));
    f.position.set(20 + (i % 3) * 1.4, 2.5, 7 + Math.floor(i / 3) * 1.2); scene.add(f); flames.push(f);
  }
  return (t, u) => {
    flames.forEach((f, i) => { const k = 1 + 0.25 * Math.sin(t * 11 + i * 2.1); f.scale.set(1, k, 1); });
    fire.intensity = 800 + 250 * Math.sin(t * 13);
    camera.position.set(-40 + u * 6, 7, 38);
    camera.lookAt(6, 3, -2);
    return 50;
  };
}
