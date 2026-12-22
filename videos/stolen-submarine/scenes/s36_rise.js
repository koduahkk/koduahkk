// The submarine comes up from below, straight into the ship, and the floor closes under it.
import * as T from './s35_pool.js';
export const meta = { ...T.meta, dur: 7 };
export const build = (a) => T.build({ ...a, params: { ...a.params, rise: true } });
