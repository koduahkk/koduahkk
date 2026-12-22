// Summer 1974: the same ten submarines, and now nine of them are lit.
import * as T from './s31_ten.js';
export const meta = { ...T.meta, dur: 6 };
export const build = (a) => T.build({ ...a, params: { ...a.params, n: 9 } });
