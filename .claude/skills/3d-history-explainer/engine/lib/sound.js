// What can be heard, noted while the scene is built: render.mjs --cues writes it down, scripts/foley.py turns it into sound.
//   sound.cue({ at: 2.4, what: 'door', pos: [x, y, z], gain: 0 })     one sound at one place. pos: point, object or () => point
//   sound.bed('rain', { gain: -6, from: 0, to: 9 })                   a sound that goes on: rain, city, office, wind, desert …
//   sound.room('street', { floor: 'wet' })                             street | room | hall | cell | open; floor: concrete wood gravel sand carpet metal wet grass
// Footsteps need nothing: they are found in the movement. Names of sounds: python3 scripts/foley.py names
export const S = { cues: [], beds: [], room: 'room', floor: 'concrete' };
export const cue = (o, at, more = {}) => { S.cues.push(typeof o === 'string' ? { what: o, at, ...more } : o); };   // also cue('door', 2.4)
export const bed = (what, o = {}) => { S.beds.push({ what, gain: 0, ...o }); };
export const at = (t, what, o = {}) => { S.cues.push({ at: t, what, near: 1, ...o }); };                            // sound.at(2.4, 'paper', { gain: -2 }): close to the camera
export const room = (name, { floor } = {}) => { S.room = name; if (floor) S.floor = floor; };
