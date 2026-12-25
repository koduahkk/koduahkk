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
    soft: { value: 0 }, band: { value: 1 }, fogInk: { value: 0 }, inkFar: { value: 0 }, plants: { value: 0 }, crowd: { value: 0 },   // fog density: ink fades with distance into the fog, and flat water seen edge-on draws no band (styles with inkFog)
    inkCol: { value: new THREE.Vector3(0.035, 0.04, 0.06) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse, tNormal, tDepth; uniform vec2 res; uniform float near, far, width, levels, halftone, paper, debug, fogInk, soft, band, inkFar, plants, crowd; uniform vec3 inkCol;
    varying vec2 vUv;
    float lin(vec2 uv){ float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
    float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    #ifdef CRISP
    // geometry lines looked up at four places inside the pixel, on a depth and normal picture twice as fine: smooth, unbroken lines
    float lineAt(vec2 uv0, float skin, float bg0){
      vec2 px = width * 0.85 / res; float dc = lin(uv0), de = 0.0, ne = 0.0; vec4 n0 = texture2D(tNormal, uv0); vec3 nc = n0.xyz * 2.0 - 1.0;
      for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; vec2 uv = uv0 + vec2(cos(a), sin(a)) * px; vec4 nn = texture2D(tNormal, uv); float d = lin(uv); de = max(de, (d - dc) / dc);
        if (nn.a > 0.5 && n0.a > 0.5) ne = max(ne, 1.0 - dot(nc, nn.xyz * 2.0 - 1.0)); }
      float graze = clamp(1.0 - abs(nc.z) * 5.0, 0.0, 1.0) * n0.a;   // a floor seen edge-on is no silhouette
      return max(smoothstep(mix(0.03, 0.05, skin) + 0.08 * graze, mix(0.07, 0.1, skin) + 0.12 * graze, de), n0.a * smoothstep(mix(0.22, 0.55, skin), mix(0.5, 1.1, skin), ne) * (1.0 - 0.45 * skin));
    }
    // edges between colours, the same way: averaged over four places, so a slanting edge gives a line and not a row of dashes
    float colourAt(vec2 uv0, float bg){ vec2 px = width / res; float lc = sqrt(lum(texture2D(tDiffuse, uv0).rgb)), ce = 0.0;
      for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; float dl = sqrt(lum(texture2D(tDiffuse, uv0 + vec2(cos(a), sin(a)) * px).rgb)) - lc; ce = max(ce, bg > 0.5 ? max(dl, 0.0) : abs(dl)); } return ce; }
    #endif
    void main(){
      vec2 px = width / res;
      vec4 c4 = texture2D(tDiffuse, vUv); vec3 c = c4.rgb; float person = soft * step(c4.a, 0.9), skin = soft * step(c4.a, 0.7);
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
      float e = max(smoothstep(mix(0.03, 0.05, skin), mix(0.08, 0.1, skin), de), (1.0 - bg) * smoothstep(mix(0.2, 0.55, skin), mix(0.45, 1.1, skin), ne) * (1.0 - 0.45 * skin));
      #ifdef CRISP
      #ifdef FLYOVER   // a map (lib/atlas.js): nothing with an outline near this point, so the careful look is not needed
      float near_ = texture2D(tNormal, vUv).a; for (int i = 0; i < 8; i++) near_ = max(near_, texture2D(tNormal, vUv + o[i] * px * 1.6).a);
      if (near_ > 0.0)
      #endif
      { vec2 q = 0.25 / res; e = 0.25 * (lineAt(vUv + q, skin, bg) + lineAt(vUv - q, skin, bg) + lineAt(vUv + vec2(q.x, -q.y), skin, bg) + lineAt(vUv + vec2(-q.x, q.y), skin, bg)); vec2 q2 = 0.5 / res; ce = 0.25 * (colourAt(vUv + q2, bg) + colourAt(vUv - q2, bg) + colourAt(vUv + vec2(q2.x, -q2.y), bg) + colourAt(vUv + vec2(-q2.x, q2.y), bg)); ce *= 1.0 - 0.75 * smoothstep(5.0, 16.0, dc); }   // far brick and paper: no black specks
      #endif
      e = max(e, smoothstep(mix(0.16, 0.24, person), mix(0.30, 0.42, person), ce) * mix(0.6, 0.45, skin));
      if (plants > 0.5) { // lib/outdoors.js: grass has no lines and gives none to what is next to it, a tree has only its outline
        float pl = texture2D(tNormal, vUv).a, gr = 0.0, lf = step(0.4, pl) * step(pl, 0.9); for (int i = 0; i < 8; i++) { float q = texture2D(tNormal, vUv + o[i] * px * 1.3).a, q2 = texture2D(tNormal, vUv + o[i] * px * 2.9).a; gr = max(gr, max(step(0.1, q) * step(q, 0.4), step(0.1, q2) * step(q2, 0.4))); lf = max(lf, 0.7 * step(0.4, q) * step(q, 0.9)); }
        if (gr > 0.5 || (pl > 0.1 && pl < 0.4)) e = 0.0; else if (pl > 0.4 && pl < 0.9) e = 0.55 * smoothstep(0.35, 0.9, de); else e *= 1.0 - max(gr, lf); }
      e *= 1.0 - soft * step(c4.a, 0.5);   // no ink inside a mouth
      // brightness posterise, hue preserved
      float l = lum(c), q = pow(floor(pow(l, 0.5) * levels + 0.6) / levels, 2.0);
      // full banding up close, none on the sky or in distant haze (else fogged hills and sky band apart)
      float pw = 0.8 * (1.0 - bg) * (1.0 - smoothstep(60.0, 450.0, dc));
      c = mix(c, c * (q / max(l, 1e-4)), pw * (1.0 - person * 0.8 - skin * 0.12) * mix(1.0, 0.7, soft) * band);
      c = mix(c, vec3(lum(c)), 0.16 * skin);
      if (soft > 0.5) c *= mix(vec3(0.93, 0.98, 1.1), vec3(1.035, 1.0, 0.955), smoothstep(0.03, 0.45, l));   // cool shade, warm light
      // halftone dots in the shadows (45 degree screen, ~7 px cells at 1080p)
      vec2 g = mat2(0.7071, -0.7071, 0.7071, 0.7071) * (vUv * res / (7.0 * width));
      float dark = clamp(1.0 - lum(c) * 3.2, 0.0, 1.0);
      float dot_ = 1.0 - smoothstep(dark * 0.55 - 0.08, dark * 0.55 + 0.08, length(fract(g) - 0.5));
      c *= 1.0 - dot_ * halftone * dark * (1.0 - 0.8 * person);
      // paper: soft fibres + tooth
      float pn = vnoise(vUv * res / 3.0) * 0.6 + vnoise(vUv * res / 40.0) * 0.4;
      c *= mix(1.0, 0.94 + 0.1 * pn, paper);
      if (crowd > 0.5) { float a1 = texture2D(tNormal, vUv).a, h = 0.0; vec2 q1 = width * 0.85 / res; for (int i = 0; i < 8; i++) { float w = float(i) * 0.7854, q = i == 0 ? a1 : texture2D(tNormal, vUv + vec2(cos(w), sin(w)) * q1 * 1.4).a; h = max(h, q > 0.9 && q < 0.945 ? 0.45 : q > 0.945 && q < 0.98 ? 1.0 : 0.0); } e *= 1.0 - 0.8 * h; }   // lib/crowd.js: small far people keep their faces
      if (fogInk > 0.0) e *= exp(-pow(fogInk * dn, 2.0));
      if (inkFar > 0.0) e *= mix(1.0, 0.16, smoothstep(inkFar * 0.25, inkFar, dn));   // streets: thin lines go grey with distance, else every glazing bar is a black stroke
      c = mix(c, inkCol, e);
      gl_FragColor = vec4(c, 1.0);
      if (debug > 0.5) gl_FragColor = vec4(debug > 1.5 ? vec3(fract(dc * 0.1)) : nc * 0.5 + 0.5, 1.0);
    }`,
};

// ---- soft people (createWorld({ look: 'flat', soft: true })): faces and clothes shaded like a painted film frame. A clean
// edge between light and shade instead of hard steps, a light along the far edge of the body (the "rim"), dark cloth that
// keeps its folds, and the background gently out of focus. How much is shaded softly travels in the alpha channel:
// 0.6 = skin, 0.8 = hair and clothes, 1 = everything else
const rimU = { rimDir: { value: new THREE.Vector3(0.7, 0.5, -0.5) }, rimCol: { value: new THREE.Color(0xfff2e0) }, rimK: { value: 1 } };
function softGradient() {
  const N = 256, d = new Uint8Array(N), s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < N; i++) { const x = i / (N - 1); d[i] = Math.round(88 + 50 * s(0.2, 0.55, x) + 82 * s(0.54, 0.67, x) + 35 * s(0.68, 1, x)); }
  const t = new THREE.DataTexture(d, N, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const SKIN = /^(head|body|arm_|hand_|fist_|wrist_)/;
// inner: a cast head (lib/cast.js): mouth, teeth and eyes sit in the bottom left of its picture and get their own light, or they go black
const skinHue = { value: 0 }, surfMax = { value: 0 }, tone = { skinMax: null, skinHue, surfMax, rim: null };   // lib/light.js (createWorld({ lit: true })): how much of a coloured light is taken off a face, how bright paper and walls may get
const skinMax = { value: 0 };   // > 0: how bright a face may get before it rolls off instead of burning out (createWorld({ crisp: true }))
function softMaterial(t, skin, rim = true, inner = false) {
  t.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, rimU, { skinMax, skinHue, skinGain: t.userData.skinGain ??= { value: 1 } });
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 rimDir, rimCol; uniform float rimK, skinMax, skinHue, skinGain;\nvoid main() {')
      .replace('#include <lights_toon_fragment>', skin ? `
        { float sl = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); float dk = 1.0 - smoothstep(0.08, 0.4, sl); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(sl) * vec3(1.42, 0.93, 0.7), 0.62 * dk) * (1.0 + 0.35 * dk); }
        #include <lights_toon_fragment>` : `
        { float sl = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb += (vec3(0.011, 0.013, 0.018) + diffuseColor.rgb * 0.5) * (1.0 - smoothstep(0.0, 0.09, sl)); }
        #include <lights_toon_fragment>`)
      .replace('#include <opaque_fragment>', `
        { vec3 vd = normalize(vViewPosition); float fr = 1.0 - clamp(dot(normal, vd), 0.0, 1.0); float r = smoothstep(${skin ? '0.52, 0.8' : '0.56, 0.84'}, fr) * smoothstep(0.05, 0.5, dot(normal, rimDir)); outgoingLight += rimCol * r * rimK * ${rim ? '1.0' : '0.2'} * (diffuseColor.rgb * 1.5 + ${skin ? '0.05' : '0.07'}); }
        ${skin ? 'if (skinGain != 1.0) outgoingLight *= skinGain; if (skinHue > 0.0) { vec3 hu = outgoingLight / max(diffuseColor.rgb, vec3(0.02)); float hl = dot(hu, vec3(0.3, 0.55, 0.15)); outgoingLight = mix(outgoingLight, diffuseColor.rgb * hl, skinHue); }' : ''}
        ${skin ? 'if (skinMax > 0.0) { float sl = dot(outgoingLight, vec3(0.3, 0.55, 0.15)), kn = skinMax * 0.55; if (sl > kn) { float to = kn + (skinMax - kn) * (1.0 - exp(-(sl - kn) / (skinMax - kn))); outgoingLight = mix(outgoingLight, diffuseColor.rgb * sl / max(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)), 0.02), 0.35 * smoothstep(kn, skinMax * 2.0, sl)) * (to / sl); } }' : ''}
        ${inner ? `vec2 mq = vec2(vMapUv.x, 1.0 - vMapUv.y); bool mou = (mq.x < 0.125 && mq.y > 0.65) || (mq.x < 0.196 && mq.y > 0.8), eyeb = !mou && mq.x < 0.36 && mq.y > 0.835;
        if (mou) { float tl = dot(texture2D(map, vMapUv).rgb, vec3(0.2, 0.5, 0.3)), th = smoothstep(0.09, 0.3, tl); outgoingLight = mix(diffuseColor.rgb * 1.5 + vec3(0.035, 0.006, 0.006), vec3(0.62, 0.58, 0.52) * (0.55 + tl), th); }
        if (eyeb) outgoingLight = max(outgoingLight, texture2D(map, vMapUv).rgb * 0.85);` : ''}
        #include <opaque_fragment>
        gl_FragColor.a = ${inner ? 'mou ? 0.4 : ' : ''}${skin ? '0.6' : '0.8'};`);
  };
  t.customProgramCacheKey = () => 'soft' + (inner ? 'i' : '') + (skin ? 's' : 'c') + (rim ? 'r' : ''); return t;
}
// walls, paper, ground under lib/light.js: what gets too bright rolls off and keeps its drawing and colour
function rollMaterial(t) {
  t.onBeforeCompile = (sh) => { sh.uniforms.surfMax = surfMax; sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float surfMax;\nvoid main() {').replace('#include <lights_toon_fragment>', `{ float sl = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb += (vec3(0.006, 0.006, 0.007) + diffuseColor.rgb * 0.7) * (1.0 - smoothstep(0.0, 0.12, sl)); }   // dark wood and dark cloth keep their drawing
    #include <lights_toon_fragment>`).replace('#include <opaque_fragment>', `
    if (surfMax > 0.0) { float wl = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)), sl = dot(outgoingLight, vec3(0.3, 0.55, 0.15)), top = surfMax * (0.25 + 0.75 * smoothstep(0.0, 0.75, wl)), kn = top * 0.55; if (sl > kn) outgoingLight *= (kn + (top - kn) * (1.0 - exp(-(sl - kn) / (top - kn)))) / sl; }
    #include <opaque_fragment>`); };
  t.customProgramCacheKey = () => 'roll'; return t;
}
const BlurShader = {
  defines: { TAPS: 40 },
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, res: { value: new THREE.Vector2(1920, 1080) }, near: { value: 0.05 }, far: { value: 2000 }, focus: { value: 1e6 }, amount: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse, tDepth; uniform vec2 res; uniform float near, far, focus, amount; varying vec2 vUv;
    float lin(vec2 uv){ float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
    float coc(float d){ return d > focus ? clamp((d - focus * 1.18 - 0.25) / d, 0.0, 1.0) : clamp((focus * 0.62 - d) / focus, 0.0, 0.5) * 1.5; }
    void main(){
      float d0 = lin(vUv), c0 = coc(d0); vec4 a = texture2D(tDiffuse, vUv); float w = 1.0; vec3 s = a.rgb; float R = res.y * 0.011 * amount;
      for (int i = 0; i < TAPS; i++) { float k = float(i) + 0.5, r = sqrt(k / float(TAPS)), th = k * 2.39996; vec2 o = vec2(cos(th), sin(th)) * r * R; vec2 uv = vUv + o / res; float d = lin(uv), c = coc(d);
        float reach = d < d0 ? c : min(c, c0); float g = smoothstep(r - 0.12, r + 0.12, reach); s += texture2D(tDiffuse, uv).rgb * g; w += g; }
      gl_FragColor = vec4(s / w, 1.0);
    }`,
};

// places (createWorld({ place: true }), lib/place.js): light falls off softly over walls and floors instead of in three steps, so lamps can glow
export function placeGradient() {
  const N = 256, d = new Uint8Array(N); for (let i = 0; i < N; i++) { const x = i / (N - 1); d[i] = Math.round(255 * (x < 0.5 ? 0.04 : 0.04 + 0.96 * Math.pow((x - 0.5) * 2, 0.7))); }
  const t = new THREE.DataTexture(d, N, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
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
function flatten(scene, grad, softG = null, lit = false) {
  const cache = new Map();
  const conv = (m, o) => {
    if (!m || m.userData.flat || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return m;
    if (cache.has(m)) return cache.get(m);
    const t = new THREE.MeshToonMaterial({
      color: isNoise(m.map) ? m.color.clone().multiply(avgColour(m.map)) : m.color, map: isNoise(m.map) ? null : m.map, gradientMap: softG && (o.isSkinnedMesh || o.userData.crowd) ? softG : grad, transparent: m.transparent, opacity: m.opacity, side: m.side,
      emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, alphaTest: m.alphaTest,
      vertexColors: m.vertexColors, fog: m.fog,
    });
    t.userData.flat = true; if (m.shadowSide != null) t.shadowSide = m.shadowSide; cache.set(m, t); if (softG && (o.isSkinnedMesh || o.userData.crowd) && !m.transparent) softMaterial(t, SKIN.test(o.name), !/^(hand|fist|wrist)_/.test(o.name), !!m.userData.inner); else if (lit && !m.transparent) rollMaterial(t); o.userData.onToon?.(t); return t;
  };
  scene.traverse((o) => { if (o.isMesh && !o.userData.keepMaterial) o.material = Array.isArray(o.material) ? o.material.map((m) => conv(m, o)) : conv(o.material, o); });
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

// the grade of lib/light.js: strong colours are held back one by one (soft ones stay), shade and light get a tint of their own
const LitGrade = { ...GradeShader, uniforms: { ...GradeShader.uniforms, satCap: { value: 0.62 }, shade: { value: new THREE.Vector3(1, 1, 1) }, high: { value: new THREE.Vector3(1, 1, 1) }, toe: { value: 0 } },
  fragmentShader: GradeShader.fragmentShader.replace('uniform vec3 tint;', 'uniform vec3 tint, shade, high; uniform float satCap, toe;').replace('// crush blacks', `
      { float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), s0 = (hi - lo) / max(hi, 1e-3), kn = satCap * 0.6; if (s0 > kn) { float s1 = kn + (satCap - kn) * (1.0 - exp(-(s0 - kn) / (satCap - kn))); float g0 = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(g0), c, s1 / s0); } }
      { float g1 = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(shade, high, smoothstep(0.08, 0.6, g1)); c += toe * (1.0 - smoothstep(0.0, 0.25, g1)) * shade; }
      // crush blacks`) };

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

  // crisp: smooth edges (4 samples a pixel), ink lines from a picture twice as fine, faces that never burn out. For new videos
  const crisp = flat && !!opts.crisp; skinMax.value = crisp ? opts.skinMax ?? 0.3 : 0; tone.skinMax = skinMax;
  const composer = new EffectComposer(renderer, crisp ? new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }) : undefined);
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
  let blur = null, ink = null, inkRT = null, normalMat = null;
  if (flat) {
    const ik = crisp ? 2 : 1; inkRT = new THREE.WebGLRenderTarget(w * ik, h * ik, { depthTexture: new THREE.DepthTexture(w * ik, h * ik) });
    normalMat = new THREE.MeshNormalMaterial();
    ink = new ShaderPass(crisp ? { ...InkShader, defines: opts.atlas ? { CRISP: 1, FLYOVER: 1 } : { CRISP: 1 } } : InkShader);
    Object.assign(ink.uniforms, { tNormal: { value: inkRT.texture }, tDepth: { value: inkRT.depthTexture } });
    ink.uniforms.res.value.set(w, h); ink.uniforms.width.value = Math.max(1, w / 1920 * 1.6);
    ink.uniforms.debug.value = +(new URLSearchParams(location.search).get('inkdebug') || 0);
    ink.uniforms.near.value = camera.near; ink.uniforms.far.value = camera.far;
    composer.addPass(ink);
    if (opts.soft) {
      ink.uniforms.soft.value = 1; ink.uniforms.inkFar.value = opts.inkFar ?? 0; ink.uniforms.paper.value = opts.paper ?? 1; if (opts.place) { ink.uniforms.band.value = 0.35; ink.uniforms.halftone.value = 0.12; } if (opts.lit) ink.uniforms.band.value = 0.05; blur = new ShaderPass(opts.atlas ? { ...BlurShader, defines: { TAPS: 14 } } : BlurShader); blur.uniforms.tDepth = { value: inkRT.depthTexture }; blur.uniforms.res.value.set(w, h); blur.uniforms.amount.value = opts.blur ?? 1; blur.uniforms.far.value = camera.far; if (opts.blur !== 0) composer.addPass(blur);
    }
    // labels marked userData.overlay go on after the ink, so no line from the things behind is drawn across the letters
    composer.addPass({ enabled: true, needsSwap: false, clear: false, renderToScreen: false, setSize() {}, dispose() {}, render(r, write, read) {
      const labels = []; scene.traverse((o) => { if (o.userData.overlay && o.isMesh) { o.layers.set(5); labels.push(o); const m = o.material; if (m.map && m.map.colorSpace !== THREE.NoColorSpace) { m.map.colorSpace = THREE.NoColorSpace; m.map.needsUpdate = true; m.needsUpdate = true; } } });
      if (!labels.length) return;
      const bg = scene.background, ac = r.autoClear, mask = camera.layers.mask, su = r.shadowMap.autoUpdate; scene.background = null; r.autoClear = false; r.shadowMap.autoUpdate = false; camera.layers.set(5);
      r.setRenderTarget(read); r.render(scene, camera); scene.background = bg; r.autoClear = ac; r.shadowMap.autoUpdate = su; camera.layers.mask = mask;
    } });
  }
  const grad = flat ? (opts.place ? placeGradient() : toonGradient(3)) : null, softG = flat && opts.soft ? softGradient() : null;
  let flatLit = false;
  // geometry-only pass for the ink lines: normals into colour, depth into the depth texture.
  // Glows (basic materials, points, lines: holograms, screens, rotor blur, city lights) are left out.
  const inkPass = () => {
    if (!flatLit) { // point lamps make hard rings on cel-shaded walls: soften them, lift the ambient
      scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && !o.userData.raw) o.intensity *= style.flat?.point ?? 0.45; });
      if (!hemi.userData.raw) hemi.intensity *= style.flat?.hemi ?? 1.5; flatLit = true;
    }
    const hidden = [], plants = [];
    scene.traverse((o) => {
      if (!o.visible) return;
      if (o.userData.inkMaterial) { plants.push(o); o.visible = false; hidden.push(o); return; }
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (o.isPoints || o.isLine || o.isSprite || o.userData.noInk || (o.isMesh && !(m && m.isMeshToonMaterial))) { o.visible = false; hidden.push(o); }
    });
    const bgSave = scene.background, fogSave = scene.fog;
    scene.background = null; scene.fog = null; scene.overrideMaterial = normalMat;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(inkRT); renderer.setClearColor(0x8080ff, 0); renderer.clear(); renderer.render(scene, camera);
    ink.uniforms.plants.value = plants.length ? 1 : 0; ink.uniforms.crowd.value = plants.some((o) => o.userData.crowd) ? 1 : 0; if (plants.length) { // cut-out leaves that move in the wind bring their own material for this picture
      const mask = camera.layers.mask, ac = renderer.autoClear; scene.overrideMaterial = null; renderer.autoClear = false; camera.layers.set(6);
      const keep = plants.map((o) => { const k = [o, o.material, o.layers.mask]; let v = true; for (let q = o.parent; q; q = q.parent) v = v && q.visible; o.visible = v; o.material = o.userData.inkMaterial; o.layers.set(6); return k; });
      renderer.render(scene, camera); keep.forEach(([o, m, l]) => { o.material = m; o.layers.mask = l; }); camera.layers.mask = mask; renderer.autoClear = ac;
    }
    renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true;
    scene.background = bgSave; scene.fog = fogSave; scene.overrideMaterial = null;
    hidden.forEach((o) => (o.visible = true));
  };
  const grade = new ShaderPass(opts.lit ? LitGrade : GradeShader);
  const g = style.grade;
  grade.uniforms.tint.value.set(...g.tint);
  Object.entries({ sat: g.sat, lift: g.lift, gamma: g.gamma, gain: g.gain, vig: g.vig, grain: g.grain })
    .forEach(([k, v]) => (grade.uniforms[k].value = v));
  grade.uniforms.res.value.set(w, h);
  composer.addPass(grade);

  return {
    THREE, scene, camera, renderer, style, key, hemi, grade, w, h, lit: !!opts.lit, tone,
    /** focus distance in world units (camera → subject). Call each frame for racks. */
    setFocus(dist, aperture) {
      if (blur) { blur.uniforms.focus.value = dist; if (aperture !== undefined) blur.uniforms.amount.value = aperture; }
      if (!bokeh) return;
      bokeh.uniforms.focus.value = dist;
      if (aperture !== undefined) bokeh.uniforms.aperture.value = aperture;
    },
    /** point the key light's shadow box at a target */
    aimKey(x, y, z) { key.target.position.set(x, y, z); key.position.set(x + kp[0], y + kp[1], z + kp[2]); },
    render(t) { if (dome) dome.position.copy(camera.position); if (flat) { flatten(scene, grad, softG, !!opts.lit); ink.uniforms.near.value = camera.near; if (softG) ink.uniforms.far.value = camera.far;
      if (softG) { blur.uniforms.near.value = camera.near; blur.uniforms.far.value = camera.far; camera.updateMatrixWorld(); const k = key.position.clone().sub(key.target.position).transformDirection(camera.matrixWorldInverse); rimU.rimDir.value.set(k.x > 0 ? -0.8 : 0.8, 0.42, -0.35).normalize(); rimU.rimK.value = tone.rim ?? opts.rim ?? 1; if (opts.rimColor) rimU.rimCol.value.set(opts.rimColor); } if (style.inkFog) ink.uniforms.fogInk.value = scene.fog ? scene.fog.density : 0; inkPass(); } grade.uniforms.time.value = t; composer.render(); },
  };
}
