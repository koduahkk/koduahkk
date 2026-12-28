// telephones that are held properly: fixed in the hand, fingers round them, brought to the ear by the arm
/** kind: satellite (thick, with a long aerial) | mobile. The clip should be m_phone_talk or m_phone_listen */
export function earphone({ THREE, place, touch }, m, { kind = 'mobile', side = 'r', ref = -1.6 } = {}) {
  const { box } = place, h = new THREE.Group(); if (kind === 'satellite') { h.add(box(0.05, 0.15, 0.028, 0x2b2e33), box(0.036, 0.034, 0.004, 0x9fb09a, 0, 0.034, 0.0155), box(0.02, 0.1, 0.02, 0x1b1d20, 0.018, 0.12, -0.004)); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.13, 14), new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.6 })); a.position.set(0.018, 0.215, -0.004); h.add(a); for (let i = 0; i < 12; i++) h.add(box(0.009, 0.007, 0.003, 0xb9bdb6, -0.013 + (i % 3) * 0.013, 0.004 - Math.floor(i / 3) * 0.013, 0.0155)); }
  else h.add(box(0.044, 0.115, 0.018, 0x24272c), box(0.034, 0.034, 0.004, 0x8fa89a, 0, 0.026, 0.0095)); m.userData.hands.hold(side, h, { r: 0.016, shape: 'phone' }); touch.atEar(m, { side, until: 99, ref, blend: 0.1 }); return h;
}
