// The calm answer into the microphone.
import * as T from './s59_radio.js';
export const meta = { ...T.meta, dur: 4.5 };
export const build = (a) => T.build({ ...a, params: { ...a.params, reply: true } });
