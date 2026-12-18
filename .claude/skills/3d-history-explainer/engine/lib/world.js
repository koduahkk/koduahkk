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
  },
  interior: { // dim room, cool fill + warm practical
    bg: 0x090a10, fog: 0.03, exposure: 1.05,
    hemi: [0x8a94d6, 0x1a1a22, 1.5], key: [0xaab4ff, 1.2, [-6, 10, 6]],
    grade: { tint: [0.94, 0.97, 1.07], sat: 0.65, lift: 0.015, gamma: 1.0, gain: 1.12, vig: 1.15, grain: 0.05 },
  },
};

// "flat" look: cel shading + ink outlines + posterised colour, so the same scenes read as 2D illustration.
const InkShader = {
  uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1920, 1080) },
    ink: { value: 0.9 }, width: { value: 1.0 }, levels: { value: 6 }, ink_col: { value: new THREE.Vector3(0.04, 0.045, 0.07) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 res; uniform float ink, width, levels; uniform vec3 ink_col; varying vec2 vUv;
    float L(vec2 o){ vec3 c = texture2D(tDiffuse, vUv + o * width / res).rgb; return pow(dot(c, vec3(0.299,0.587,0.114)), 0.5); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float gx = -L(vec2(-1,-1)) - 2.0*L(vec2(-1,0)) - L(vec2(-1,1)) + L(vec2(1,-1)) + 2.0*L(vec2(1,0)) + L(vec2(1,1));
      float gy = -L(vec2(-1,-1)) - 2.0*L(vec2(0,-1)) - L(vec2(1,-1)) + L(vec2(-1,1)) + 2.0*L(vec2(0,1)) + L(vec2(1,1));
      float e = smoothstep(0.10, 0.30, length(vec2(gx, gy)));
      // posterise in a perceptual-ish space so shading falls into flat bands
      vec3 p = pow(c, vec3(0.5)); p = floor(p * levels + 0.5) / levels; p = p * p;
      c = mix(c, p, 0.75);
      c = mix(c, ink_col, e * ink);
      gl_FragColor = vec4(c, 1.0);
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
const isNoise = (t) => t && t.isCanvasTexture && t.wrapS === THREE.RepeatWrapping;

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
    style.exposure *= 0.95;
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
  if (style.sky) { // vertical gradient sky; fog takes the horizon colour so distance fades into it
    const c = document.createElement('canvas'); c.width = 2; c.height = 256;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, style.sky[0]); gr.addColorStop(0.55, style.sky[1]); gr.addColorStop(1, style.sky[1]);
    g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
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
  let ink = null;
  if (flat) { ink = new ShaderPass(InkShader); ink.uniforms.res.value.set(w, h); ink.uniforms.width.value = w / 1920 * 1.3; composer.addPass(ink); }
  const grad = flat ? toonGradient(3) : null;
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
    render(t) { if (flat) flatten(scene, grad); grade.uniforms.time.value = t; composer.render(); },
  };
}
