// Studio hero shot: a Black Hawk on a dark turntable, measured; params.xray turns it into a blueprint.
export const meta = { dur: 4, style: 'interior', fov: 30, look: 'flat', shadowSize: 30,
  override: { sky: ['#07080b', '#17191f'], fog: 0.004, hemi: [0xc2c6d0, 0x18181c, 1.1], key: [0xfff2e0, 1.6, [-8, 14, 10]],
    grade: { tint: [1, 1, 1.02], sat: 0.85, lift: 0.01, gamma: 1.0, gain: 1.1, vig: 1.25, grain: 0.04 },
    flat: { hemi: 2.2, point: 0.5, exposure: 1.1 } } };

export function build({ THREE, world, props, fx, params }) {
  const { scene, camera } = world;
  const st = props.studio({ radius: 11, intensity: 2200, height: 20 }); scene.add(st);
  const hk = props.blackhawk({ doorOpen: false }); hk.position.y = 0.05; st.userData.platform.add(hk);
  const bb = new THREE.Box3().setFromObject(hk);
  if (params.xray) {
    fx.xray(hk, { color: 0x2f7dff, wire: 0.08 });
    world.key.intensity = 0.3;
  }
  // length along the floor, height up the tail: red callouts like the reference
  const len = fx.measure([bb.min.x, 0.36, bb.max.z + 1.2], [bb.max.x, 0.36, bb.max.z + 1.2],
    { label: params.xray ? '' : '65 FEET', up: [0, 0, 1], textH: 1.7, tick: 0.9, width: 0.07, offset: 0.4 });
  len.rotation.x = 0; st.userData.platform.add(len);
  const hi = fx.measure([bb.min.x - 0.8, 0.3, 0], [bb.min.x - 0.8, bb.max.y, 0],
    { label: params.xray ? '' : '17 FT', up: [-1, 0, 0], textH: 1.3, tick: 0.8, width: 0.07, offset: 0.3, flip: false });
  st.userData.platform.add(hi);
  return (t, u) => {
    st.userData.turntable.rotation.y = -0.15 + t * 0.07 + (params.xray ? 0.35 : 0);
    len.setProgress(params.xray ? 0 : (t - 0.6) / 1.2); hi.setProgress(params.xray ? 0 : (t - 1.4) / 1.0);
    const a = 1.25 + u * 0.1, r = 34 - u * 4;
    camera.position.set(Math.cos(a) * r, 8 - u * 1.5, Math.sin(a) * r);
    camera.lookAt(0, 3, 0);
    return r;
  };
}
