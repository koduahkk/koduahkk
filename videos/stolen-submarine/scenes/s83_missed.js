// The Soviets have missed their own submarine, coming up beneath them.
import * as T from './s81_below.js';
export const meta = { ...T.meta, dur: 7 };
export const build = (a) => T.build({ ...a, params: { ...a.params, leave: true } });
