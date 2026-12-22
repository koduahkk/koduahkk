// One by one, the pipes come off.
import * as T from './s65_pipe.js';
export const meta = { ...T.meta, dur: 6 };
export const build = (a) => T.build({ ...a, params: { ...a.params, up: true } });
