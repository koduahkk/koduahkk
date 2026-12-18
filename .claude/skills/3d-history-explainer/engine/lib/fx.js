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
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 color; uniform float strength, base; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.0); gl_FragColor = vec4(color * (base + f * 0.7) * strength, base + f * 0.5); }`,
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
