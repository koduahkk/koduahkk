// Before sunrise, back in Afghanistan (home_set 'dawn' under a dawn sky)
import * as C from './_common.js';
import { build as b } from './home_set.js';
export const meta = { dur: 5, style: 'dusk', fov: 40, look: 'flat', shadowSize: 34, override: C.DAWN };
export const build = (o) => b({ ...o, params: { mode: 'dawn' } });
