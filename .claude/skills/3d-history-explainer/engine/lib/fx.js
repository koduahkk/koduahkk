// Camera moves, easing, hologram conversion, glowing markers.
import * as THREE from 'three';

export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const V = (a) => (a.isVector3 ? a : new THREE.Vector3(...a));

/**
 * Camera move helpers. Each returns a function (u) => sets camera; u = 0..1 shot progress.
 * All moves are slow and eased by default (house style).
 */
export const moves = {
  /** orbit around target from angle a0→a1 (degrees), radius r, height y */
  orbit(camera, { target = [0, 0, 0], radius = 40, height = 20, from = 20, to = 50, e = ease.sine, rise = 0 }) {
    const T = V(target);
    return (u) => {
      const k = e(clamp01(u)), a = THREE.MathUtils.degToRad(from + (to - from) * k);
      camera.position.set(T.x + Math.cos(a) * radius, T.y + height + rise * k, T.z + Math.sin(a) * radius);
      camera.lookAt(T);
      return camera.position.distanceTo(T);
    };
  },
  /** straight dolly from p0→p1 looking at l0→l1 */
  dolly(camera, { from, to, lookFrom, lookTo, e = ease.sine }) {
    const p0 = V(from), p1 = V(to), l0 = V(lookFrom), l1 = V(lookTo ?? lookFrom);
    const p = new THREE.Vector3(), l = new THREE.Vector3();
    return (u) => {
      const k = e(clamp01(u)); p.lerpVectors(p0, p1, k); l.lerpVectors(l0, l1, k);
      camera.position.copy(p); camera.lookAt(l); return p.distanceTo(l);
    };
  },
  /** push-in toward target by `amount` (0.1 = 10% closer) */
  push(camera, { pos, target, amount = 0.12, e = ease.sine }) {
    const P = V(pos), T = V(target);
    return moves.dolly(camera, { from: P, to: P.clone().lerp(T, amount), lookFrom: T, e });
  },
  /** smooth path through keyframes [{pos:[..], look:[..]}] */
  path(camera, keys, { e = ease.sine } = {}) {
    const cp = new THREE.CatmullRomCurve3(keys.map((k) => V(k.pos))), cl = new THREE.CatmullRomCurve3(keys.map((k) => V(k.look)));
    return (u) => {
      const k = e(clamp01(u)); camera.position.copy(cp.getPoint(k)); const l = cl.getPoint(k); camera.lookAt(l);
      return camera.position.distanceTo(l);
    };
  },
  /** follow an object from an offset in its local frame (chase cam) */
  follow(camera, obj, { offset = [-14, 5, 6], look = [8, 0, 0] } = {}) {
    const o = V(offset), l = V(look), tmp = new THREE.Vector3(), lt = new THREE.Vector3();
    return () => {
      obj.updateMatrixWorld();
      tmp.copy(o).applyMatrix4(obj.matrixWorld); lt.copy(l).applyMatrix4(obj.matrixWorld);
      camera.position.copy(tmp); camera.lookAt(lt); return tmp.distanceTo(lt);
    };
  },
};

/** subtle handheld shake to add on top of any move (ground action only) */
export function handheld(camera, t, amt = 1) {
  camera.rotation.x += Math.sin(t * 1.7) * 0.004 * amt + Math.sin(t * 4.1) * 0.0015 * amt;
  camera.rotation.y += Math.sin(t * 1.3 + 1) * 0.005 * amt;
  camera.rotation.z += Math.sin(t * 0.9 + 2) * 0.003 * amt;
}

/** progress of t inside [a,b] eased — handy for timing actions inside a shot */
export function seg(t, a, b, e = ease.inOut) { return e(clamp01((t - a) / (b - a))); }

/** Fresnel-glow hologram material */
export function holoMaterial(color = 0x3c64ff, strength = 1.0, base = 0.05) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, strength: { value: strength }, base: { value: base } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalMatrix*normal; vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 color; uniform float strength, base; varying vec3 vN; varying vec3 vV;
      void main(){ float l = length(vN); // zero-length normals and dot products a hair over 1 must not make a NaN: bloom spreads one bad pixel into a white flash
      float d = l > 1e-5 ? clamp(abs(dot(vN / l, normalize(vV))), 0.0, 1.0) : 1.0; float f = (1.0 - d) * (1.0 - d); gl_FragColor = vec4(color * (base + f * 0.7) * strength, base + f * 0.5); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

/** turn any group into a hologram: glowing translucent faces + bright edges */
export function hologram(obj, { color = 0x3c64ff, edge = 0x9db4ff, strength = 1 } = {}) {
  const m = holoMaterial(color, strength);
  const lineM = new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const add = [];
  obj.traverse((o) => {
    if (o.isMesh && o.material.transparent && o.material.isMeshBasicMaterial) { o.visible = false; return; } // e.g. rotor blur disc
    if (o.isMesh) {
      o.material = m; o.castShadow = false; o.receiveShadow = false;
      add.push([o, new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 25), lineM)]);
    }
    if (o.isLight) o.visible = false;
  });
  add.forEach(([o, l]) => o.add(l));
  return obj;
}

/** blueprint grid plane (for hologram tables) */
export function holoGrid(size = 20, div = 40, color = 0x4f78ff) {
  const g = new THREE.GridHelper(size, div, color, color);
  g.material.transparent = true; g.material.opacity = 0.35; g.material.blending = THREE.AdditiveBlending; g.material.depthWrite = false;
  return g;
}

/** pulsing red ring marker on the ground (signal red) */
export function marker(radius = 3, color = 0xff2a3a) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.88, radius, 64), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; g.add(ring);
  g.userData.update = (t) => { const k = 1 + 0.06 * Math.sin(t * 4); ring.scale.setScalar(k); ring.material.opacity = 0.7 + 0.3 * Math.sin(t * 4); };
  return g;
}

/** volumetric-looking light cone (fake) e.g. for torches, spotlights, heli searchlight */
export function lightCone({ length = 8, radius = 2, color = 0xbfd0ff, opacity = 0.12 } = {}) {
  const geo = new THREE.ConeGeometry(radius, length, 32, 1, true); geo.translate(0, -length / 2, 0);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
}

// ---------------------------------------------------------------- explainer callouts (2nd reference)
const Vn = (a) => new THREE.Vector3(...(a.isVector3 ? a.toArray() : a));

/** flat text plane (bundled Oswald 700). Height in world units; returns a Mesh, origin at centre. */
export function textPlane(text, { color = '#ff2a2a', height = 0.5, weight = 700, stroke = 0, strokeColor = '#000', opacity = 1 } = {}) {
  const px = 160, c = document.createElement('canvas'), g = c.getContext('2d');
  const font = `${weight} ${px}px Oswald, Impact, "Arial Narrow", sans-serif`;
  g.font = font; const w = Math.ceil(g.measureText(text).width) + px * 0.3;
  c.width = w; c.height = px * 1.35;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (stroke) { g.lineWidth = stroke * px; g.strokeStyle = strokeColor; g.lineJoin = 'round'; g.strokeText(text, w / 2, c.height / 2); }
  g.fillStyle = color; g.fillText(text, w / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(height * w / c.height, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  m.renderOrder = 10; return m;
}

/**
 * Measurement callout: a red line from a to b with end ticks and a label lying along it ("19.6 feet").
 * up = direction the ticks and label sit toward (world). g.setProgress(k) draws it on (0..1).
 * onTop: ignore depth so the callout is never hidden by the object it measures.
 */
export function measure(a, b, { label = '', color = 0xff2424, up = [0, 1, 0], tick = 0.35, width = 0.035, textH = 0.42,
  offset = 0.08, onTop = false, flip = false } = {}) {
  const A = Vn(a), B = Vn(b), dir = B.clone().sub(A), L = dir.length(); dir.normalize();
  let U = Vn(up); U.sub(dir.clone().multiplyScalar(U.dot(dir))).normalize();
  const Z = new THREE.Vector3().crossVectors(dir, U);
  if (flip) { dir.negate(); Z.negate(); }
  const g = new THREE.Group(); g.position.copy(A);
  const basis = new THREE.Matrix4().makeBasis(dir, U, Z), q = new THREE.Quaternion().setFromRotationMatrix(basis);
  const inner = new THREE.Group(); inner.quaternion.copy(q); g.add(inner);
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, depthTest: !onTop, transparent: true });
  const line = new THREE.Mesh(new THREE.BoxGeometry(1, width, width), mat); line.geometry.translate(0.5, 0, 0);
  const sgn = flip ? -1 : 1;
  line.scale.x = L * sgn; inner.add(line);
  const ticks = [0, L].map((x) => { const t = new THREE.Mesh(new THREE.BoxGeometry(width, tick, width), mat); t.position.set(x * sgn, tick / 2 - width, 0); inner.add(t); return t; });
  let text = null;
  if (label) {
    text = textPlane(label, { color: '#' + new THREE.Color(color).getHexString(), height: textH });
    text.material.depthTest = !onTop; text.position.set(L / 2 * sgn, offset + textH / 2, 0); inner.add(text);
    // never show mirrored text: turn the label to whichever side of its plane faces the camera
    // and keep it upright on screen (rotate 180 deg in its own plane if its top points down)
    const n = new THREE.Vector3(), wp = new THREE.Vector3(), up = new THREE.Vector3();
    text.onBeforeRender = (r, s, cam) => {
      text.rotation.set(0, 0, 0); text.updateMatrixWorld();
      n.set(0, 0, 1).transformDirection(text.matrixWorld); text.getWorldPosition(wp);
      const ry = n.dot(cam.position.clone().sub(wp)) < 0 ? Math.PI : 0;
      text.rotation.set(0, ry, 0); text.updateMatrixWorld();
      up.set(0, 1, 0).transformDirection(text.matrixWorld).transformDirection(cam.matrixWorldInverse);
      if (up.y < 0) { text.rotation.set(0, ry, Math.PI); text.updateMatrixWorld(); }
      text.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, text.matrixWorld);
      text.normalMatrix.getNormalMatrix(text.modelViewMatrix);
    };
  }
  if (onTop) g.traverse((o) => { o.renderOrder = 20; });
  g.setProgress = (k) => {
    k = clamp01(k); line.scale.x = Math.max(1e-4, L * k) * sgn;
    ticks[0].scale.y = clamp01(k * 4); ticks[1].scale.y = clamp01(k * 4 - 3);
    if (text) text.material.opacity = clamp01(k * 2 - 1);
  };
  g.length = L;
  return g;
}

/** X-ray / blueprint: translucent blue fresnel body + bright edges + faint full wireframe grid. */
export function xray(obj, { color = 0x2f7dff, edge = 0xcfe6ff, wire = 0.1, strength = 1 } = {}) {
  hologram(obj, { color, edge, strength });
  if (wire > 0) {
    const wm = new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity: wire, blending: THREE.AdditiveBlending, depthWrite: false });
    const add = [];
    obj.traverse((o) => { if (o.isMesh && o.visible && !o.isSkinnedMesh) add.push(o); });
    add.forEach((o) => o.add(new THREE.LineSegments(new THREE.WireframeGeometry(o.geometry), wm)));
  }
  return obj;
}

/** outline a part's hard edges in a signal colour (the reference's green armour edges) */
export function highlight(obj, { color = 0x39ff4f, angle = 30, opacity = 1 } = {}) {
  const m = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false });
  const add = [];
  obj.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) add.push(o); });
  add.forEach((o) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, angle), m); l.renderOrder = 5; o.add(l); });
  return obj;
}

/** paint a whole object one flat colour: isolate a part in red, or "white clay" crowds / scale figures */
export function clay(obj, color = 0xe9e6e0, { roughness = 0.85, emissive = 0x000000 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, emissive });
  obj.traverse((o) => { if (o.isMesh && !o.userData.keepMaterial && !(o.material && o.material.transparent && o.material.isMeshBasicMaterial)) o.material = m; });
  return obj;
}

/**
 * Falling rain: thin slanted streaks in a box round `centre`. Deterministic in t, so any frame renders the same.
 * Returns a THREE.LineSegments; call rain.update(t, centre?) every frame (centre can follow the camera).
 * size [x, y, z] metres, speed m/s, wind [x, z] m/s of slant, len = streak length in metres.
 */
export function rain({ count = 5000, size = [30, 16, 30], centre = [0, 0, 0], speed = 9, wind = [1.5, 0], len = 0.45,
  color = 0xc8d4e8, opacity = 0.45, seed = 3 } = {}) {
  let s = seed * 9301 + 49297; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const base = new Float32Array(count * 3); for (let i = 0; i < base.length; i++) base[i] = r();
  const pos = new Float32Array(count * 6);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false });
  const lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.renderOrder = 10;
  lines.userData.keepMaterial = true;
  const dir = new THREE.Vector3(wind[0], -speed, wind[1]).normalize().multiplyScalar(len);
  let c = centre;
  lines.update = (t, cen) => {
    if (cen) c = cen.isVector3 ? cen.toArray() : cen;
    const [sx, sy, sz] = size;
    for (let i = 0; i < count; i++) {
      const fall = base[i * 3 + 1] * sy - t * speed * (0.85 + 0.3 * base[(i * 3 + 4) % base.length]);
      const yy = ((fall % sy) + sy) % sy;                     // wraps inside the box
      const x = c[0] + (((base[i * 3] * sx + wind[0] * t) % sx) + sx) % sx - sx / 2;
      const z = c[2] + (((base[i * 3 + 2] * sz + wind[1] * t) % sz) + sz) % sz - sz / 2;
      const y = c[1] + yy - sy / 2;
      pos.set([x, y, z, x - dir.x, y - dir.y, z - dir.z], i * 6);
    }
    g.attributes.position.needsUpdate = true;
  };
  lines.update(0);
  return lines;
}
