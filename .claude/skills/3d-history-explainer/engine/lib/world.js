// World: renderer + scene + style lighting + post (depth of field, grade, vignette, grain).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Each style = background/fog, hemisphere + key light, exposure and grade.
export const STYLES = {
  night: {
    bg: 0x171c2c, sky: ['#0a0d18', '#2a3150'], fog: 0.0055, exposure: 1.25,
    hemi: [0x8f9ad6, 0x20242c, 2.2], key: [0xc4caff, 3.2, [-30, 45, 25]],
    grade: { tint: [0.95, 0.97, 1.06], sat: 0.62, lift: 0.015, gamma: 1.0, gain: 1.12, vig: 1.1, grain: 0.045 },
    flat: { hemi: 2.4 },
  },
  dusk: { // warm hazy "memory" daylight
    bg: 0xc9a27e, sky: ['#8aa0c0', '#f0c9a0'], fog: 0.010, exposure: 1.1,
    hemi: [0xffd9b0, 0x4a3a30, 1.2], key: [0xffc58a, 2.6, [40, 25, -20]],
    grade: { tint: [1.08, 0.98, 0.88], sat: 0.85, lift: 0.04, gamma: 1.0, gain: 1.0, vig: 0.9, grain: 0.04 },
  },
  hologram: { // dark planning room, blue glow
    bg: 0x04060c, fog: 0.02, exposure: 1.0,
    hemi: [0x5060a0, 0x050608, 0.9], key: [0xffd2a0, 2.2, [6, 20, 8]],
    grade: { tint: [0.95, 1.0, 1.1], sat: 1.05, lift: 0.0, gamma: 0.95, gain: 1.08, vig: 1.2, grain: 0.05 },
    bloom: [0.45, 0.4, 0.35],
    flat: { hemi: 2.5, exposure: 0.75 },
  },
  day: { // overcast alpine/forest daylight: cool sky, soft sun, muted greens (2nd reference's exteriors)
    bg: 0xc9d3dc, sky: ['#7f98b8', '#dfe4e8'], fog: 0.0016, exposure: 1.0,
    hemi: [0xe2eaf5, 0x58603f, 1.6], key: [0xfff0d8, 2.6, [-40, 45, 25]],
    grade: { tint: [0.99, 1.0, 1.02], sat: 0.9, lift: 0.02, gamma: 1.0, gain: 1.02, vig: 1.0, grain: 0.035 },
    flat: { hemi: 1.5, point: 0.5, exposure: 1.0 },
  },
  sea: { // open ocean under low overcast, fog to the horizon (lib/sea.js)
    inkFog: true,
    bg: 0x8d9ca2, sky: ['#5c6d78', '#a3b0b4'], fog: 0.0062, exposure: 1.0,
    hemi: [0xd4e0e6, 0x33444a, 1.7], key: [0xf2f4ee, 2.0, [-45, 50, 30]],
    grade: { tint: [0.95, 1.0, 1.04], sat: 0.72, lift: 0.0, gamma: 0.94, gain: 0.98, vig: 1.2, grain: 0.04 },
    flat: { hemi: 1.35, point: 0.6, exposure: 0.92 },
  },
  seanight: { // the same sea by night: moon through cloud, ships' lamps
    inkFog: true,
    bg: 0x0d1622, sky: ['#070c16', '#1c2c3e'], fog: 0.0045, exposure: 1.15,
    hemi: [0x7f98c4, 0x121a24, 1.7], key: [0xc0d2ff, 2.4, [-40, 45, -30]],
    grade: { tint: [0.93, 0.98, 1.07], sat: 0.7, lift: 0.0, gamma: 1.0, gain: 1.1, vig: 1.15, grain: 0.045 },
    flat: { hemi: 2.0, point: 0.8, exposure: 1.0 },
  },
  deep: { // the abyss: no daylight at all, only lamps (sea.lamp) and a trace of blue so silhouettes read
    inkFog: true,
    bg: 0x03101a, fog: 0.016, exposure: 1.15,
    hemi: [0x4f86a0, 0x0a1a22, 1.0], key: [0x7fb4d0, 0.7, [-20, 50, 15]],
    grade: { tint: [0.9, 1.0, 1.06], sat: 0.85, lift: 0.0, gamma: 1.0, gain: 1.12, vig: 1.2, grain: 0.045 },
    bloom: [0.25, 0.5, 0.75],
    flat: { hemi: 1.5, point: 1.0, exposure: 1.0 },
  },
  indoor: { // daytime interior (museum, office, house, stairwell): soft warm window light, neutral colour.
    // Use this for any interior seen by day; 'interior' is the cool, dim night/ops-room look.
    bg: 0x2a2520, fog: 0.012, exposure: 1.05,
    hemi: [0xfff2e2, 0x3a3430, 2.4], key: [0xfff0dc, 1.2, [-5, 9, 6]],
    grade: { tint: [0.99, 0.99, 1.02], sat: 0.72, lift: 0.02, gamma: 1.0, gain: 1.06, vig: 1.05, grain: 0.035 },
    flat: { hemi: 4.0, point: 0.3, exposure: 1.1 },   // practicals dimmed: the cel shader turns light pools into hard discs
  },
  interior: { // dim room at night / ops room: cool fill + warm practical
    bg: 0x090a10, fog: 0.03, exposure: 1.05,
    hemi: [0x8a94d6, 0x1a1a22, 1.5], key: [0xaab4ff, 1.2, [-6, 10, 6]],
    grade: { tint: [0.94, 0.97, 1.07], sat: 0.65, lift: 0.015, gamma: 1.0, gain: 1.12, vig: 1.15, grain: 0.05 },
    flat: { hemi: 4.2, point: 0.4, exposure: 1.15 },
  },
};

// "flat" look: a comic-book illustration of the same 3D scene.
// Ink lines come from depth + surface-normal discontinuities (silhouettes, creases) plus strong colour edges;
// shading is posterised on brightness only (hue kept), with halftone dots in the shadows and a paper texture.
const InkShader = {
  uniforms: { tDiffuse: { value: null }, tNormal: { value: null }, tDepth: { value: null },
    res: { value: new THREE.Vector2(1920, 1080) }, near: { value: 0.05 }, far: { value: 2000 },
    width: { value: 1.0 }, levels: { value: 5 }, halftone: { value: 0.35 }, paper: { value: 1 }, debug: { value: 0 },
    fogInk: { value: 0 },   // fog density: ink fades with distance into the fog, and flat water seen edge-on draws no band (styles with inkFog)
    inkCol: { value: new THREE.Vector3(0.035, 0.04, 0.06) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse, tNormal, tDepth; uniform vec2 res; uniform float near, far, width, levels, halftone, paper, debug, fogInk; uniform vec3 inkCol;
    varying vec2 vUv;
    float lin(vec2 uv){ float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
    float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 px = width / res;
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float dc = lin(vUv); vec3 nc = texture2D(tNormal, vUv).xyz * 2.0 - 1.0;
      float dn = dc, de = 0.0, ne = 0.0, ce = 0.0, lc = sqrt(lum(c));
      vec2 o[8]; o[0] = vec2(1,0); o[1] = vec2(-1,0); o[2] = vec2(0,1); o[3] = vec2(0,-1);
      o[4] = vec2(0.7,0.7); o[5] = vec2(-0.7,0.7); o[6] = vec2(0.7,-0.7); o[7] = vec2(-0.7,-0.7);
      for (int i = 0; i < 8; i++) {
        vec2 uv = (vUv + o[i] * px);
        vec4 nn = texture2D(tNormal, uv);
        dn = min(dn, lin(uv)); de = max(de, (lin(uv) - dc) / dc);            // far side of a depth jump draws the silhouette line
        if (nn.a > 0.5) ne = max(ne, 1.0 - dot(nc, nn.xyz * 2.0 - 1.0));
        float dl = sqrt(lum(texture2D(tDiffuse, uv).rgb)) - lc;
        // on sky / glow pixels (rain, wires, lamps drawn as lines or basic glows) only the darker side of a colour
        // edge is inked, so thin bright streaks stay bright instead of turning into black hairlines
        ce = max(ce, texture2D(tNormal, vUv).a < 0.5 ? max(dl, 0.0) : abs(dl));
      }
      float bg = 1.0 - texture2D(tNormal, vUv).a;     // nothing drawn here (sky / glows): no crease lines
      if (fogInk > 0.0) de *= mix(1.0, clamp(nc.z * 5.0, 0.0, 1.0), 1.0 - bg);
      float e = max(smoothstep(0.03, 0.08, de), (1.0 - bg) * smoothstep(0.2, 0.45, ne));
      e = max(e, smoothstep(0.16, 0.30, ce) * 0.6);
      // brightness posterise, hue preserved
      float l = lum(c), q = pow(floor(pow(l, 0.5) * levels + 0.6) / levels, 2.0);
      // full banding up close, none on the sky or in distant haze (else fogged hills and sky band apart)
      float pw = 0.8 * (1.0 - bg) * (1.0 - smoothstep(60.0, 450.0, dc));
      c = mix(c, c * (q / max(l, 1e-4)), pw);
      // halftone dots in the shadows (45 degree screen, ~7 px cells at 1080p)
      vec2 g = mat2(0.7071, -0.7071, 0.7071, 0.7071) * (vUv * res / (7.0 * width));
      float dark = clamp(1.0 - lum(c) * 3.2, 0.0, 1.0);
      float dot_ = 1.0 - smoothstep(dark * 0.55 - 0.08, dark * 0.55 + 0.08, length(fract(g) - 0.5));
      c *= 1.0 - dot_ * halftone * dark;
      // paper: soft fibres + tooth
      float pn = vnoise(vUv * res / 3.0) * 0.6 + vnoise(vUv * res / 40.0) * 0.4;
      c *= mix(1.0, 0.94 + 0.1 * pn, paper);
      if (fogInk > 0.0) e *= exp(-pow(fogInk * dn, 2.0));
      c = mix(c, inkCol, e);
      gl_FragColor = vec4(c, 1.0);
      if (debug > 0.5) gl_FragColor = vec4(debug > 1.5 ? vec3(fract(dc * 0.1)) : nc * 0.5 + 0.5, 1.0);
    }`,
};

function toonGradient(steps) {
  const d = new Uint8Array(steps); for (let i = 0; i < steps; i++) d[i] = Math.round(95 + (160 * i) / (steps - 1));
  const t = new THREE.DataTexture(d, steps, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

// procedural tiling noise textures (concrete, dirt) turn into blotches when posterised:
// drop them and fold their average colour into the material colour. Model textures (skin, hair, labels) stay.
const avgCache = new Map();
function avgColour(t) {
  if (avgCache.has(t)) return avgCache.get(t);
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const g = c.getContext('2d'); g.drawImage(t.image, 0, 0, 1, 1);
  const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
  const col = new THREE.Color().setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace);
  avgCache.set(t, col); return col;
}
const isNoise = (t) => t && t.isCanvasTexture && t.wrapS === THREE.RepeatWrapping && !t.userData.keep;   // (keep: a real texture drawn on a canvas, e.g. a recoloured garment)

/** swap lit materials for cel-shaded ones (once per material); emissive/basic (screens, holograms) are kept */
function flatten(scene, grad) {
  const cache = new Map();
  const conv = (m) => {
    if (!m || m.userData.flat || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return m;
    if (cache.has(m)) return cache.get(m);
    const t = new THREE.MeshToonMaterial({
      color: isNoise(m.map) ? m.color.clone().multiply(avgColour(m.map)) : m.color, map: isNoise(m.map) ? null : m.map, gradientMap: grad, transparent: m.transparent, opacity: m.opacity, side: m.side,
      emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, alphaTest: m.alphaTest,
      vertexColors: m.vertexColors, fog: m.fog,
    });
    t.userData.flat = true; cache.set(m, t); return t;
  };
  scene.traverse((o) => { if (o.isMesh && !o.userData.keepMaterial) o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material); });
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1920, 1080) },
    tint: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1 }, lift: { value: 0 },
    gamma: { value: 1 }, gain: { value: 1 }, vig: { value: 1 }, grain: { value: 0.05 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, sat, lift, gamma, gain, vig, grain; uniform vec3 tint; uniform vec2 res;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = c * gain + lift * (1.0 - c);
      c = pow(max(c, 0.0), vec3(1.0 / gamma));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, sat) * tint;
      // crush blacks a touch, roll highlights
      c = smoothstep(0.015, 1.02, c);
      vec2 d = (vUv - 0.5) * vec2(1.0, 0.82);
      c *= mix(1.0, smoothstep(0.78, 0.18, length(d) * vig), 0.85);
      c += (hash(vUv * res + fract(time * 7.13) * 100.0) - 0.5) * grain;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/**
 * createWorld({ w, h, style, dof:{focus, aperture, maxblur}, fov, shadows })
 * returns { THREE, scene, camera, renderer, style, key, hemi, setFocus(d), render(t) }
 */
export function createWorld(opts = {}) {
  const w = opts.w || 1920, h = opts.h || 1080;
  const flat = opts.look === 'flat';
  const style = { ...STYLES[opts.style || 'night'], ...(opts.override || {}) };
  if (flat) { // brighter, cleaner, no film grain: an illustrated look
    style.exposure *= style.flat?.exposure ?? 0.95;
    style.grade = { ...style.grade, sat: Math.min(1.1, style.grade.sat + 0.3), grain: 0.012, vig: style.grade.vig * 0.7, lift: 0.0 };
    style.env = 0;
  }
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = opts.shadows !== false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = style.exposure;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(style.bg);
  // sky: a world-space dome (gradient by elevation) that follows the camera, so the horizon always meets the
  // fog colour (a screen-space backdrop left a hard line wherever the horizon wasn't at the gradient stop)
  let dome = null;
  if (style.sky) {
    const geo = new THREE.SphereGeometry(1, 48, 32), pos = geo.attributes.position, cols = [];
    const top = new THREE.Color(style.sky[0]), hor = new THREE.Color(style.sky[1]), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), k = THREE.MathUtils.smoothstep(y, 0.04, 0.55);
      c.copy(hor).lerp(top, k); cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false }));
    dome.renderOrder = -1000; dome.frustumCulled = false; dome.scale.setScalar(1000);
    scene.add(dome);
  }
  if (style.fog) scene.fog = new THREE.FogExp2(style.sky ? style.sky[1] : style.bg, style.fog);

  // soft studio reflections so metal/plastic props read (kept low so the night mood holds)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = style.env ?? 0.25;

  const camera = new THREE.PerspectiveCamera(opts.fov || 35, w / h, 0.05, 2000);

  const hemi = new THREE.HemisphereLight(...style.hemi);
  scene.add(hemi);
  const [kc, ki, kp] = style.key;
  const key = new THREE.DirectionalLight(kc, ki);
  key.position.set(...kp);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = opts.shadowSize || 40;
  Object.assign(key.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 0.5, far: 300 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);

  const composer = new EffectComposer(renderer);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  let bokeh = null;
  if (opts.dof !== false && !flat) {
    const d = opts.dof || {};
    bokeh = new BokehPass(scene, camera, { focus: d.focus ?? 20, aperture: d.aperture ?? 0.0025, maxblur: d.maxblur ?? 0.008 });
    composer.addPass(bokeh);
  }
  if (style.bloom || opts.bloom) {
    const [s, r, t] = opts.bloom || style.bloom;
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), s, r, t));
  }
  composer.addPass(new OutputPass());
  let ink = null, inkRT = null, normalMat = null;
  if (flat) {
    inkRT = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h) });
    normalMat = new THREE.MeshNormalMaterial();
    ink = new ShaderPass(InkShader);
    Object.assign(ink.uniforms, { tNormal: { value: inkRT.texture }, tDepth: { value: inkRT.depthTexture } });
    ink.uniforms.res.value.set(w, h); ink.uniforms.width.value = Math.max(1, w / 1920 * 1.6);
    ink.uniforms.debug.value = +(new URLSearchParams(location.search).get('inkdebug') || 0);
    ink.uniforms.near.value = camera.near; ink.uniforms.far.value = camera.far;
    composer.addPass(ink);
    // labels marked userData.overlay go on after the ink, so no line from the things behind is drawn across the letters
    composer.addPass({ enabled: true, needsSwap: false, clear: false, renderToScreen: false, setSize() {}, dispose() {}, render(r, write, read) {
      const labels = []; scene.traverse((o) => { if (o.userData.overlay && o.isMesh) { o.layers.set(5); labels.push(o); const m = o.material; if (m.map && m.map.colorSpace !== THREE.NoColorSpace) { m.map.colorSpace = THREE.NoColorSpace; m.map.needsUpdate = true; m.needsUpdate = true; } } });
      if (!labels.length) return;
      const bg = scene.background, ac = r.autoClear, mask = camera.layers.mask, su = r.shadowMap.autoUpdate; scene.background = null; r.autoClear = false; r.shadowMap.autoUpdate = false; camera.layers.set(5);
      r.setRenderTarget(read); r.render(scene, camera); scene.background = bg; r.autoClear = ac; r.shadowMap.autoUpdate = su; camera.layers.mask = mask;
    } });
  }
  const grad = flat ? toonGradient(3) : null;
  let flatLit = false;
  // geometry-only pass for the ink lines: normals into colour, depth into the depth texture.
  // Glows (basic materials, points, lines: holograms, screens, rotor blur, city lights) are left out.
  const inkPass = () => {
    if (!flatLit) { // point lamps make hard rings on cel-shaded walls: soften them, lift the ambient
      scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && !o.userData.raw) o.intensity *= style.flat?.point ?? 0.45; });
      if (!hemi.userData.raw) hemi.intensity *= style.flat?.hemi ?? 1.5; flatLit = true;
    }
    const hidden = [];
    scene.traverse((o) => {
      if (!o.visible) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (o.isPoints || o.isLine || o.isSprite || (o.isMesh && !(m && m.isMeshToonMaterial))) { o.visible = false; hidden.push(o); }
    });
    const bgSave = scene.background, fogSave = scene.fog;
    scene.background = null; scene.fog = null; scene.overrideMaterial = normalMat;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(inkRT); renderer.setClearColor(0x8080ff, 0); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true;
    scene.background = bgSave; scene.fog = fogSave; scene.overrideMaterial = null;
    hidden.forEach((o) => (o.visible = true));
  };
  const grade = new ShaderPass(GradeShader);
  const g = style.grade;
  grade.uniforms.tint.value.set(...g.tint);
  Object.entries({ sat: g.sat, lift: g.lift, gamma: g.gamma, gain: g.gain, vig: g.vig, grain: g.grain })
    .forEach(([k, v]) => (grade.uniforms[k].value = v));
  grade.uniforms.res.value.set(w, h);
  composer.addPass(grade);

  return {
    THREE, scene, camera, renderer, style, key, hemi, grade, w, h,
    /** focus distance in world units (camera → subject). Call each frame for racks. */
    setFocus(dist, aperture) {
      if (!bokeh) return;
      bokeh.uniforms.focus.value = dist;
      if (aperture !== undefined) bokeh.uniforms.aperture.value = aperture;
    },
    /** point the key light's shadow box at a target */
    aimKey(x, y, z) { key.target.position.set(x, y, z); key.position.set(x + kp[0], y + kp[1], z + kp[2]); },
    render(t) { if (dome) dome.position.copy(camera.position); if (flat) { flatten(scene, grad); ink.uniforms.near.value = camera.near; if (style.inkFog) ink.uniforms.fogInk.value = scene.fog ? scene.fog.density : 0; inkPass(); } grade.uniforms.time.value = t; composer.render(); },
  };
}
