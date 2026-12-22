// So, did they get it?
import * as T from './s86_hulk.js';
export const meta = { ...T.meta, dur: 4 };
export const build = (a) => T.build({ ...a, params: { ...a.params, ask: true } });
