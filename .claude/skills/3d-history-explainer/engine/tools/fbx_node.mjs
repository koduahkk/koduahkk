// FBXLoader without a browser (geometry, bones, movement; textures are left as names)
import fs from 'node:fs'; globalThis.self = globalThis; globalThis.window = globalThis;
const el = () => ({ style: {}, addEventListener() {}, removeEventListener() {}, set src(v) {}, get src() { return ''; } }); globalThis.document = { createElementNS: el, createElement: el };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); this.onload?.({ target: this }); }); } readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = `data:${b.type};base64,${Buffer.from(r).toString('base64')}`; this.onloadend?.(); }); } };
export const THREE = await import('three'); const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
export function readFbx(f) { const w = console.warn; console.warn = () => {}; const b = fs.readFileSync(f), g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); console.warn = w; return g; }
