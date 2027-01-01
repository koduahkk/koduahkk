/* The board, the panels and the turn loop. Rules live in engine.js, celebrities in stars.js. */
{
  const $ = id => document.getElementById(id), L = Ludo, NAME = { red: 'Red', yellow: 'Yellow', green: 'Green', blue: 'Blue' };
  const HEX = { red: '#cf2a1c', yellow: '#ffd31a', green: '#157a34', blue: '#1c6db8' };
  const DARK = { red: '#7d130a', yellow: '#a87a00', green: '#08451b', blue: '#0c3f70' };
  const CORNER = { green: [0, 0], blue: [9, 0], red: [9, 9], yellow: [0, 9] };
  const TWI = ['', 'Baako', 'Mmienu', 'Mmiɛnsa', 'Ɛnan', 'Enum', 'Nsia'];
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const wait = ms => new Promise(r => setTimeout(r, calm.matches ? Math.min(ms, 350) : S.fast && S.g && !human() ? ms * .3 : ms));
  const KEY = 'ghana-ludo-home-1';
  const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

  /* ---------- saved state ---------- */
  const fresh = () => ({
    n: 2, first: 'red', sound: true, fast: false, fierce: false, assist: false, off: [], own: [], spots: {},
    seats: { red: { name: 'Kofi', cpu: false }, yellow: { name: 'Ama', cpu: true }, green: { name: 'Akosua', cpu: true }, blue: { name: 'Kwame', cpu: true } },
    pics: Object.assign({}, DEFAULT_PICS), g: null, log: []
  });
  let view = 'home', S = fresh(), epoch = 0, busy = false, picked = null, slot = 'green', filter = 'All';
  const save = () => { if (S.online) return true; try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } };
  const people = () => S.own.concat(STARS);
  const star = id => people().find(s => s.id === id) || STARS[0];
  const line = () => { const i = L.COLOURS.indexOf(S.first); return S.n === 2 ? [i, i + 2].map(x => L.COLOURS[x % 4]) : Array.from({ length: S.n }, (_, k) => L.COLOURS[(i + k) % 4]); };
  const who = c => S.seats[c].name.trim() || NAME[c];

  const auto = c => !!(S.seats[c].cpu || S.seats[c].auto);  // the computer decides, for good or for a while
  const human = () => !auto(L.mover(S.g));
  /* Who decides for a colour: me, cpu (played by this device) or wait (another phone, see online.js). */
  let net = null, offline = null;                          // offline: the game on this device, kept while playing online
  const role = c => (S.online ? net.role(c) : auto(c) ? 'cpu' : 'me');
  const tell = e => { if (S.online) net.did(e, S.g); };

  /* ---------- sound: made here, except the die on glass (dice-sound.js) ---------- */
  /* Phones keep sound asleep until a finger lifts off the screen, and put it back to sleep after a call, a lock
     or another app. So every touch wakes it if it has to, and nothing is played into a sleeping one. */
  let ac = null, out = null, glass = [], ready = null;
  function wake() {
    if (!S.sound) return null;
    try {
      if (!ac || ac.state === 'closed') {
        if (navigator.audioSession && navigator.audioSession.type !== 'play-and-record') navigator.audioSession.type = 'playback';   // iPhone: also with the silent switch on
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const soft = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = 2.2;      // loud enough for a small speaker, without crackling
        const level = ac.createGain(); level.gain.value = .5;      // the volume of the whole game: 1 is full, .5 is half
        out.connect(soft).connect(level).connect(ac.destination);
        glass = []; ready = Promise.all((window.DICE_SOUNDS || []).map(s => new Promise(done => { const p = ac.decodeAudioData(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, b => { glass.push(b); done(); }, done); if (p) p.catch(done); })));
      }
      return ac.state === 'running' ? Promise.resolve() : ac.resume();
    } catch (e) { return null; }                           // no sound here
  }
  let touched = false;
  for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, () => {
    touched = true; if (ac && ac.state === 'running') return;
    const up = wake(); if (!up) return; up.catch(() => {});
    try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); } catch (e) { /* older phones want a first, silent sound */ }
  }, { capture: true, passive: true });
  function sound(make) {
    if (!S.sound || !touched || document.hidden) return;
    const asked = Date.now(), up = wake(); if (!up) return;
    const go = () => { if (ac.state === 'running' && Date.now() - asked <= 400) make(ac.currentTime + .005); };      // too late: better silent than out of step
    if (ac.state === 'running') go(); else up.then(go).catch(() => {});
  }
  function hit(freq, len, vol, at = 0, type = 'triangle') {
    sound(now => {
      const t = now + at, o = ac.createOscillator(), v = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t); if (type === 'triangle') o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + len);
      v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(v).connect(out); o.start(t); o.stop(t + len);
    });
  }
  /* One of the three real rolls, never the same twice running, and never at quite the same pitch. */
  let lastRoll = -1;
  function dieOnGlass() {
    if (!touched || !wake()) return;
    ready.then(() => sound(t => {
      if (!glass.length) return [0, .09, .2, .28, .4, .47].forEach((d, i) => hit(700 + i % 3 * 220, .05, .22, d));      // this browser cannot read the recording
      let k = Math.floor(Math.random() * glass.length); if (k === lastRoll) k = (k + 1) % glass.length; lastRoll = k;
      const s = ac.createBufferSource(), x = glass[k].getChannelData(0); let a = 0; while (a < x.length && Math.abs(x[a]) < .02) a++;      // some browsers put a short silence in front
      s.buffer = glass[k]; s.playbackRate.value = .96 + Math.random() * .08; s.connect(out); s.start(t, a / glass[k].sampleRate);
    }));
  }
  const snd = {
    roll: dieOnGlass,
    step: () => { hit(420, .06, .2); hit(1050, .03, .1); }, slam: () => { hit(150, .28, .7); hit(330, .2, .4); hit(620, .08, .4); },
    home: () => [523, 659, 784].forEach((f, i) => hit(f, .22, .2, i * .1, 'sine')),
    win: () => [523, 659, 784, 659, 784, 1047, 784, 1047].forEach((f, i) => hit(f, .3, .22, i * .15, 'sine'))
  };

  /* ---------- board ---------- */
  function drawBoard() {
    const cell = (c, r, f) => `<rect x="${c}" y="${r}" width="1" height="1" fill="${f}"/>`;
    const own = {};
    for (const c of L.COLOURS) { L.LANE[c].forEach(s => { own[s] = HEX[c]; }); own[L.cellKey(c, 0)] = HEX[c]; }
    let s = '<defs><marker id="ar" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L6 3L0 6L1.5 3z"/></marker></defs>';
    // painted yellow frame, light from the top left
    s += '<path d="M-1.25-1.25h17.5l-1 1h-15.5z" fill="#ffe04a"/><path d="M-1.25-1.25v17.5l1-1v-15.5z" fill="#fbd000"/>'
      + '<path d="M16.25-1.25v17.5l-1-1v-15.5z" fill="#dca900"/><path d="M-1.25 16.25h17.5l-1-1h-15.5z" fill="#c99700"/>'
      + '<path d="M-1.25-1.25l1 1M16.25-1.25l-1 1M-1.25 16.25l1-1M16.25 16.25l-1-1" stroke="#7a5a00" stroke-width=".05"/>'
      + `<path d="M-.25-.25h15.5v15.5h-15.5z" fill="${HEX.red}"/><path d="M-.25-.25h15.5v.25h-15.5z" fill="${HEX.blue}"/><path d="M0 15h15.25v.25h-15.25z" fill="${HEX.green}"/><path d="M15 0h.25v15h-.25z" fill="${HEX.yellow}"/>`
      + '<path d="M0 0h15v15h-15z" fill="#fffdf6"/>';
    s += Object.keys(own).map(k => cell(...k.split(','), own[k])).join('');
    let grid = '';
    for (let i = 6; i <= 9; i++) grid += `M${i} 0V6M${i} 9V15M0 ${i}H6M9 ${i}H15`;
    for (let i = 0; i <= 15; i++) if (i <= 6 || i >= 9) grid += `M${i} 6V9M6 ${i}H9`;
    s += `<path d="${grid}" stroke="#1a1a1a" stroke-width=".045" fill="none"/>`;
    for (let q = 0; q < 4; q++) s += `<g transform="rotate(${q * 90} 7.5 7.5)" stroke="#111" stroke-width=".07"><path marker-end="url(#ar)" d="M.15 7.5H.8"/><path marker-end="url(#ar)" d="M2.25 6.5H3.7"/><path marker-end="url(#ar)" d="M5.55 6.45L6.45 5.55"/></g>`;
    const edit = view === 'setup';
    const act = (id, label) => edit ? ` class="house edit" data-slot="${id}" tabindex="0" role="button" aria-label="Change ${esc(label)}"` : ' class="house"';
    for (const c of L.COLOURS) {
      const [x, y] = CORNER[c], p = star(S.pics[c]), top = y === 0, py = y + (top ? .9 : .75);   // the name sits against the frame
      s += `<g${act(c, p.name)}><rect x="${x}" y="${y}" width="6" height="6" fill="${HEX[c]}" stroke="#1a1a1a" stroke-width=".06"/>`
        + `<svg x="${x + .75}" y="${py}" width="4.5" height="4.35"><image href="${esc(p.src)}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"/></svg>`
        + `<rect x="${x + .75}" y="${py}" width="4.5" height="4.35" fill="none" stroke="#fff" stroke-width=".09"/>`
        + `<text x="${x + 3}" y="${y + (top ? .64 : 5.68)}" text-anchor="middle" font-size=".46" fill="${c === 'yellow' ? '#231510' : '#fff'}"${p.name.length > 15 ? ' textLength="4.1" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(p.name)}</text>`
        + `<rect class="foc" x="${x + .15}" y="${y + .15}" width="5.7" height="5.7" fill="none" stroke="#111" stroke-width=".3"/></g>`;
    }
    const ctr = star(S.pics.centre);
    s += `<g${act('centre', ctr.name)}><path d="M6 6h3l-1.5 1.5z" fill="${HEX.blue}"/><path d="M9 6v3l-1.5-1.5z" fill="${HEX.red}"/><path d="M6 9h3l-1.5-1.5z" fill="${HEX.yellow}"/><path d="M6 6v3l1.5-1.5z" fill="${HEX.green}"/>`
      + `<svg x="6.55" y="6.55" width="1.9" height="1.9"><image href="${esc(ctr.src)}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"/></svg><path d="M6 6h3v3h-3zM6.55 6.55h1.9v1.9h-1.9z" fill="none" stroke="#1a1a1a" stroke-width=".06"/>`
      + [['#fff', 7.5, 6.4, 0], ['#fff', 8.6, 7.5, 90], ['#231510', 7.5, 8.87, 0], ['#fff', 6.4, 7.5, -90]].map(([f, x, y, a]) => `<text x="${x}" y="${y}" transform="rotate(${a} ${x} ${y})" text-anchor="middle" font-size=".36" fill="${f}">HOME</text>`).join('')
      + '<rect class="foc" x="6.1" y="6.1" width="2.8" height="2.8" fill="none" stroke="#111" stroke-width=".25"/></g><g id="pcs"' + (edit ? ' pointer-events="none"' : '') + '></g><g id="dests"></g>';
    $('board').innerHTML = s;
    drawPieces();
  }
  // on the home page: your own game if there is one, otherwise a board in the middle of a good fight
  const DEMO = { order: L.COLOURS, pieces: { red: [9, 9, 24, 56], yellow: [0, 17, 52, 56], green: [4, 30, null, 56], blue: [2, 44, 53, null] } };
  const shown = () => S.g || (view === 'home' ? DEMO : S.online ? { order: net.colours(), pieces: {} } : { order: line(), pieces: {} });
  function drawPieces() {
    $('pcs').innerHTML = shown().order.map(c => [0, 1, 2, 3].map(i =>
      `<g class="pc" id="p-${c}-${i}" data-c="${c}" data-i="${i}"><g class="halo"><circle r=".6" fill="#111"/><circle r=".53" fill="#fff"/></g>`
      + `<circle cy=".09" r=".42" fill="#0007"/><circle r=".42" fill="${DARK[c]}"/><circle cy="-.05" r=".38" fill="${HEX[c]}" stroke="#fff" stroke-width=".05"/><path d="M-.25-.2A.32.32 0 0 1 .1-.35" stroke="#fffb" stroke-width=".07" fill="none" stroke-linecap="round"/>`
      + `<text y=".13" text-anchor="middle" font-size=".46" fill="${c === 'yellow' ? '#231510' : '#fff'}">${i + 1}</text></g>`).join('')).join('');
    layout();
  }
  /* Where a waiting piece lies in its house: anywhere on the picture, except the corners and the face. */
  function seat(c, i) {
    const mine = S.spots[c] = S.spots[c] || [];
    if (!mine[i]) {
      let x, y, tries = 0, bad;
      do {
        x = 1.15 + Math.random() * 3.7; y = 1.5 + Math.random() * 3.2; tries++;
        const corner = Math.min(x - .75, 5.25 - x) + Math.min(y - .75, 5.25 - y) < 1.5;
        const face = ((x - 3) / 1.15) ** 2 + ((y - 2.8) / 1.5) ** 2 < 1;
        const touching = mine.some((s, j) => s && j !== i && Math.hypot(s[0] - x, s[1] - y) < .92);
        bad = corner || face || touching;
      } while (bad && tries < 400);
      mine[i] = [x, y];
    }
    return [CORNER[c][0] + mine[i][0], CORNER[c][1] + mine[i][1]];
  }
  const forget = (c, i) => { if (S.spots[c]) S.spots[c][i] = null; };       // a kicked piece lands somewhere new
  function centreOf(c, p, i) {
    if (p === null) return seat(c, i);
    if (p >= L.HOME) {                                       // finished: off the field, on the wooden frame by its own house
      const near = 1.35 + i * 1.1, far = 9 + near;
      return { green: [-.75, near], blue: [far, -.75], red: [15.75, far], yellow: [near, 15.75] }[c];
    }
    return L.cellKey(c, p).split(',').map(n => +n + .5);
  }
  const put = (c, i, x, y, k = 1) => { const e = $(`p-${c}-${i}`); if (e) e.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
  function layout() {
    const g = shown(), pile = {}, els = [];
    for (const c of g.order) (g.pieces[c] || [null, null, null, null]).forEach((p, i) => {
      let [x, y] = centreOf(c, p, i), up = 0;
      if (p !== null && p < L.HOME) { const k = L.cellKey(c, p); up = pile[k] = (pile[k] || 0) + 1; y += .12 - (up - 1) * .24; x += (up - 1) * .05; }
      put(c, i, x, y, 1);
      els.push([y - up * .001 + up * .3, $(`p-${c}-${i}`)]);
    });
    // nearer pieces, and higher ones in a tower, are painted last
    els.sort((a, b) => a[0] - b[0]);
    if (els.some(([, e], n) => $('pcs').children[n] !== e) && !$('pcs').contains(document.activeElement)) els.forEach(([, e]) => $('pcs').append(e));
  }

  /* ---------- setup ---------- */
  const humans = () => line().filter(c => !S.seats[c].cpu).length;
  function drawSetup() {
    const sg = (list, on, lab) => list.map(v => `<button type="button" data-v="${v}" aria-pressed="${v === on}">${lab(v)}</button>`).join(''), pals = humans() > 1;
    $('mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'pals') === pals));
    $('count').innerHTML = sg([2, 3, 4], S.n, v => v);
    $('lab-col').textContent = pals ? 'First player’s colour' : 'Your colour';
    $('colour').innerHTML = Settings.colours(L.COLOURS, S.first);
    $('seats').innerHTML = line().map((c, i) => `<div class="pl" data-c="${c}">${Settings.photo(star(S.pics[c]), `data-slot="${c}"`, `Change the picture for ${NAME[c]}`)}<div><input id="name-${c}" aria-label="Player ${i + 1} name, ${c}" maxlength="14" autocomplete="off" value="${esc(S.seats[c].name)}"><div class="who" role="group" aria-label="${NAME[c]} is played by">${['Person', 'Computer'].map((t, k) => `<button type="button" data-cpu="${c}" data-v="${k}" aria-pressed="${S.seats[c].cpu === !!k}">${t}</button>`).join('')}</div></div></div>`).join('');
    $('frames').dataset.n = S.n; $('frames').innerHTML = `<div class="pl mid">${Settings.photo(star(S.pics.centre), 'data-slot="centre"', 'Change the picture in the middle')}<div><b>Middle of the board</b><span>${esc(star(S.pics.centre).name)}</span></div></div><button id="b-shuffle" type="button" class="plain">Shuffle all the pictures</button>`;
    Settings.rules($('set-rules'), S.off);
    $('set-rules').previousElementSibling.textContent = S.off.length ? `You are playing without the ${Settings.names(S.off)}.` : 'Every rule is on. Tap one to play without it.';
    $('cpu-box').hidden = !line().some(c => S.seats[c].cpu);
    $('style').innerHTML = sg(['friendly', 'fierce'], S.fierce ? 'fierce' : 'friendly', v => v === 'fierce' ? 'Fierce, always kicking' : 'Friendly, quicker games');
    $('assist').setAttribute('aria-checked', S.assist);
    $('set-sum').innerHTML = `<b>${S.n} players</b><span>${Settings.sum(S.off)}</span>`;
    frame();
  }
  /* The painted side of a setup screen: the board as it will be, on a wall in your own colour. */
  function frame() {
    const room = view === 'online' && net.on, on = view === 'setup' || room, t = $('table');
    document.body.classList.toggle('at-set', on); document.body.classList.toggle('at-door', view === 'online' && !room);
    $('ground').hidden = !on; if (!on) { delete t.dataset.c; return; }
    if ($('boardwrap').parentNode !== $('ground')) $('set-h').after($('boardwrap'));
    t.dataset.c = room ? net.mySeat() : S.first; const host = room && net.host();
    $('set-h').textContent = !room ? 'Set up your game' : host.mine ? 'Your room' : `${host.name}’s room`;
    $('set-p').textContent = room ? 'People appear here as they join.' : 'Tap any house to change its picture.';
  }
  function show() {
    const home = view === 'home', on = view === 'play', far = view === 'online';
    document.body.classList.toggle('at-home', home); document.body.classList.toggle('at-play', on); steady(); awake(); if (!home) onScroll();
    $('home').hidden = !home; $('table').hidden = home;
    if (home) $('stage').prepend($('boardwrap')); else if (on) $('table').prepend($('boardwrap'));    // one board, three places; frame() has the third
    frame();
    $('setup').hidden = on || far; $('online').hidden = !far; $('play').hidden = !on; $('b-new').hidden = !on; $('b-new').textContent = newLab();
    $('b-sound').textContent = S.sound ? 'Sound on' : 'Sound off'; $('b-sound').setAttribute('aria-pressed', S.sound);
    drawBoard();
    if (home) { drawHome(); chase(); } else if (on) drawPlay(); else if (far) { net.draw(); net.resume(); } else drawSetup();
  }
  const newLab = () => (S.online ? 'Leave game' : 'New game');
  /* The address decides the view: #home, #setup, #online or #play. Leaving a game pauses it. */
  function go(v) { if (location.hash === '#' + v) route(); else location.hash = v; }
  function route() {
    const inv = /^#join-([a-z]{4})$/i.exec(location.hash); if (inv) { net.invited(inv[1].toUpperCase()); history.replaceState(null, '', '#online'); }
    const want = location.hash.slice(1), table = want === 'setup' || want === 'play', away = want === 'online' || (table && !S.online && net.here());
    const v = away || (table && S.online) ? (S.online && S.g ? 'play' : 'online') : table ? (S.g ? 'play' : 'setup') : 'home';
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    epoch++; busy = false; clearMoves(); $('die').classList.remove('roll');
    view = v; show(); scrollTo(0, 0);
    if (v === 'play') next();
  }
  addEventListener('hashchange', route);

  /* ---------- home page ---------- */
  const SLOTS = ['red', 'yellow', 'green', 'blue', 'centre'];
  const live = () => !!S.g && S.g.phase !== 'over';
  const inView = e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  let board3 = null, racks = null, cast = 'red', armed = null;
  /* The 3D board. Without WebGL the page keeps the flat board instead. */
  function start3D() {
    if (board3 || document.readyState === 'loading' || $('home').classList.contains('flat')) return;
    try {
      const SEAT = [[1.25, 3.95], [4.8, 3.7], [1.2, 2.45], [4.75, 2.3]];
      board3 = Board3D($('c3d'), {
        calm: calm.matches, svg: () => $('board'), seatOf: (c, i) => [CORNER[c][0] + SEAT[i][0], CORNER[c][1] + SEAT[i][1]],
        photos: () => L.COLOURS.map(c => ({ src: star(S.pics[c]).src, x: CORNER[c][0] + .75, y: CORNER[c][1] + (CORNER[c][1] ? .75 : .9), w: 4.5, h: 4.35 })).concat({ src: star(S.pics.centre).src, x: 6.55, y: 6.55, w: 1.9, h: 1.9 })
      });
      $('c3d').addEventListener('webglcontextlost', flat);
      board3.paint().then(() => $('home').classList.add('ready'));
    } catch (e) { flat(); }
  }
  function startRack() {                                    // the star board, once they are nearly in view
    if (racks || !board3 || $('home').classList.contains('norack') || $('rack').getBoundingClientRect().top > innerHeight * 1.8) return;
    try {
      $('home').classList.add('solid'); racks = Houses3D($('h3d'), $('rack'), { calm: calm.matches }); racks.ready();
      $('h3d').addEventListener('webglcontextlost', noRack);
    } catch (e) { noRack(); }
  }
  function noRack() { racks = null; $('home').classList.remove('solid'); $('home').classList.add('norack'); }
  function flat() { board3 = null; $('home').classList.remove('ready'); $('home').classList.add('flat'); }
  function onScroll() {
    const on = view === 'home', y = scrollY;
    if (board3) board3.run(on && !document.hidden && inView($('story')));
    if (!on) return;
    startRack(); if (racks) racks.look(inView($('rack')));
    const acts = [...document.querySelectorAll('.act')], mid = y + innerHeight / 2, c = acts.map(a => a.offsetTop + a.offsetHeight / 2);
    let p = 0; for (let i = 0; i < c.length - 1; i++) if (mid > c[i]) p = i + Math.min(1, (mid - c[i]) / (c[i + 1] - c[i]));
    if (board3) board3.scroll(p);
    document.querySelector('.view').style.setProperty('--dim', Math.max(0, 1 - p * 1.6));
    $('float').hidden = p < .6 || inView($('begin'));
  }
  function drawHome() {
    const on = live() || !!S.online;
    $('h-pals').dataset.lab = S.online || net.remembered() ? 'Back to your room' : 'Join a Game';
    document.querySelectorAll('[data-lab]').forEach(b => { b.textContent = b.dataset.lab; }); armed = null;
    $('h-go').hidden = !live(); $('h-cpu').classList.toggle('gold', !live());
    $('float').textContent = live() ? 'Continue your game' : 'Play Now';
    $('cast-p').textContent = on ? 'Your stars stay put until this game is over.' : `Tap a house, then tap a face. There are ${STARS.length} Ghanaian musicians, footballers, actors, online stars and leaders here, or you can add your own picture.`;
    $('houses').innerHTML = SLOTS.map(c => { const s = star(S.pics[c]), mid = c === 'centre'; return `<button type="button" data-slot="${c}" data-c="${c}"${mid ? ' style="--c:#231510;--on:#fff"' : ''} aria-pressed="${!on && cast === c}"${on ? ' disabled' : ''} aria-label="${mid ? 'Middle of the board' : NAME[c] + ' house'}: ${esc(s.name)}"><img alt="" src="${esc(s.src)}"><span style="--l:${Math.max(...s.name.split(/\s+/).map(w => w.length), 5)}">${esc(s.name)}</span></button>`; }).join('');
    $('faces').innerHTML = people().map(s => { const c = SLOTS.find(k => S.pics[k] === s.id); return `<button type="button" data-id="${esc(s.id)}"${c ? ` data-in data-c="${c}"${c === 'centre' ? ' style="--c:#231510"' : ''}` : ''}${on ? ' disabled' : ''} aria-label="${esc(s.name)}" title="${esc(s.name)}"><img alt="" loading="lazy" src="${esc(s.src)}"></button>`; }).join('')
      + (on ? '' : '<button type="button" class="add" data-add>Add your own</button>');
  }
  const measure = () => { if (racks && view === 'home') racks.update(); };
  function chase() {                                       // the home page is on screen
    start3D();
    if (board3) { board3.game(live() ? S.g : null); board3.paint(); }
    onScroll(); measure();
  }
  function fromHome(btn, cpu) {                            // a second tap is needed to give up an unfinished game
    if ((live() || S.online) && armed !== btn) { drawHome(); armed = btn; btn.textContent = 'End the old game?'; return; }
    if (S.online) { net.leave(); if (live()) return drawHome(); }      // the game on this device is still there
    S.g = null; S.log = [];
    for (const c of L.COLOURS) S.seats[c].cpu = cpu && c !== S.first;
    save(); go('setup');
  }
  $('houses').onclick = e => { const b = e.target.closest('[data-slot]'); if (b) { cast = b.dataset.slot; drawHome(); measure(); $('houses').querySelector(`[data-slot=${cast}]`).focus({ preventScroll: true }); } };
  $('faces').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('add' in b.dataset) return openPick(cast);
    slot = cast; const id = b.dataset.id; choose(id); $('faces').querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    $('houses').querySelector(`[data-slot=${cast}] img`).animate([{ scale: .8, rotate: '-4deg' }, { scale: 1.06 }, { scale: 1 }], calm.matches ? 0 : 320);
  };
  $('h-go').onclick = () => go('play');
  for (const k of ['h', 'g']) $(k + '-cpu').onclick = e => fromHome(e.currentTarget, true);
  $('g-pals').onclick = e => fromHome(e.currentTarget, false); $('h-pals').onclick = () => go('online');
  $('h-rules').onclick = openRules;
  const glide = e => e.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
  $('h-down').onclick = e => { e.preventDefault(); glide($('moves')); };
  $('float').onclick = () => { if (live()) go('play'); else glide($('begin')); };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', () => { onScroll(); measure(); }); document.addEventListener('visibilitychange', onScroll);
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; if (board3) board3.point(x, y); if (racks) racks.point(x, y); }, { passive: true });
  addEventListener('DOMContentLoaded', () => { if (view === 'home') chase(); });
  $('count').onclick = e => { const v = +e.target.dataset.v; if (v) { S.n = v; save(); drawSetup(); drawPieces(); $('count').querySelector(`[data-v="${v}"]`).focus(); } };
  $('colour').onclick = e => {
    const v = e.target.closest('button')?.dataset.v; if (!v || v === S.first) return;
    [S.seats[v], S.seats[S.first]] = [S.seats[S.first], S.seats[v]];    // player 1 keeps their name
    S.first = v; save(); drawSetup(); drawPieces(); $('colour').querySelector(`[data-v=${v}]`).focus();
  };
  $('seats').oninput = e => { S.seats[e.target.id.slice(5)].name = e.target.value; save(); };
  $('seats').onclick = e => {
    const p = e.target.closest('[data-slot]'); if (p) return openPick(p.dataset.slot);
    const { cpu: c, v } = e.target.dataset; if (c) { S.seats[c].cpu = v === '1'; save(); drawSetup(); document.querySelector(`[data-cpu=${c}][data-v="${v}"]`).focus(); }
  };
  $('mode').onclick = e => { const b = e.target.closest('button'); if (!b) return; for (const c of L.COLOURS) S.seats[c].cpu = b.dataset.v === 'cpu' && c !== S.first; save(); drawSetup(); };
  $('set-rules').onclick = e => { const b = e.target.closest('[data-rule]'); if (!b) return; const k = b.dataset.rule; S.off = L.offList(S.off.includes(k) ? S.off.filter(x => x !== k) : S.off.concat(k)); save(); snd.step(); drawSetup(); };
  $('style').onclick = e => { const v = e.target.dataset.v; if (v) { S.fierce = v === 'fierce'; save(); drawSetup(); } };
  $('assist').onclick = () => { S.assist = !S.assist; save(); drawSetup(); };
  function shuffle() {
    const ids = people().map(s => s.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    Object.keys(S.pics).forEach((k, i) => { S.pics[k] = ids[i]; }); save(); show(); $('b-shuffle').focus({ preventScroll: true });
  }

  /* ---------- choosing a star ---------- */
  function openPick(id) {
    document.querySelector('.own').hidden = !!S.online;
    slot = id; $('pick-h').textContent = id === 'centre' ? 'Star for the middle' : `Star for the ${id} house`;
    $('own-msg').textContent = 'The picture stays in this browser. It is not uploaded.';
    drawGallery(); $('d-pick').showModal();
  }
  function drawGallery() {
    $('filters').innerHTML = ['All', 'Music', 'Sport', 'Screen', 'Online', 'Leaders'].concat(S.own.length ? 'Mine' : []).map(f => `<button type="button" data-f="${f}" aria-pressed="${f === filter}">${f}</button>`).join('');
    const taken = S.online ? Object.keys(S.pics).filter(k => k !== slot && (k === 'centre' || net.seats()[k])).map(k => S.pics[k]) : [];
    $('gallery').innerHTML = people().filter(s => !taken.includes(s.id)).filter(s => filter === 'All' || s.kind === filter).map(s => `<button type="button" data-id="${esc(s.id)}" aria-pressed="${S.pics[slot] === s.id}"><img alt="" loading="lazy" src="${esc(s.src)}"><span>${esc(s.name)}</span></button>`).join('');
  }
  function choose(id) {
    if (S.online) { $('d-pick').close(); net.star(id); return true; }
    const other = Object.keys(S.pics).find(k => k !== slot && S.pics[k] === id);
    if (other) S.pics[other] = S.pics[slot];                             // already on the board: swap places
    S.pics[slot] = id; const ok = save(); $('d-pick').close(); show(); return ok;
  }
  $('filters').onclick = e => { if (e.target.dataset.f) { filter = e.target.dataset.f; drawGallery(); } };
  $('gallery').onclick = e => { const b = e.target.closest('[data-id]'); if (b) choose(b.dataset.id); };
  $('frames').onclick = e => { if (e.target.id === 'b-shuffle') return shuffle(); const b = e.target.closest('[data-slot]'); if (b) openPick(b.dataset.slot); };
  $('own-file').onchange = e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const name = $('own-name').value.trim() || 'My star', url = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'), n = Math.min(im.width, im.height), k = 420;
      c.width = c.height = k;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, k, k);
      ctx.drawImage(im, (im.width - n) / 2, (im.height - n) * .2, n, n, 0, 0, k, k);   // keep the top, where faces are
      URL.revokeObjectURL(url);
      const s = { id: 'own-' + Date.now(), name, kind: 'Mine', src: c.toDataURL('image/jpeg', .85) };
      const used = Object.values(S.pics);                                   // keep it small: drop old unused ones
      S.own = [s].concat(S.own.filter((o, i) => i < 9 || used.includes(o.id)));
      $('own-name').value = ''; choose(s.id);
    };
    im.onerror = () => { URL.revokeObjectURL(url); $('own-msg').textContent = 'That file did not open as a picture. Try a JPG or PNG.'; };
    im.src = url;
  };

  /* ---------- play ---------- */
  const face = n => { $('die').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n || 6].includes(i) ? 'on' : ''}"></i>`).join(''); };
  const mini = n => `<i class="mini">${Array.from({ length: 9 }, (_, i) => `<b class="${PIPS[n].includes(i) ? 'on' : ''}"></b>`).join('')}</i>`;
  const throwDie = () => { const b = new Uint8Array(1); do crypto.getRandomValues(b); while (b[0] >= 252); return b[0] % 6 + 1; };
  const say = t => { $('msg').textContent = t; };
  /* The record: who threw what, this turn and the one before. Sixes come first: "double 6 and 1". */
  const threw = d => { const n = d.filter(x => x === 6).length, rest = d.filter(x => x !== 6); return (n ? [['', '6', 'double 6', 'triple 6'][n] || `${n} times 6`] : []).concat(rest).join(' and '); };
  const drawLog = () => { $('log').innerHTML = S.log.filter(x => x && x.d).slice(0, 2).map(x => `<li>${esc(who(x.c))} rolls ${threw(x.d)}</li>`).join(''); };
  const rolled = (c, d) => { const old = S.log[0], more = d.length > 1 && old && old.c === c; S.log = [{ c, d }].concat(S.log.slice(more ? 1 : 0, more ? 2 : 1)); drawLog(); };      // more: still the same turn
  let clock = 0, dieOpen = false;

  /* On a phone the browser's bars come and go. The board and the square take all the height there is when the game opens, and keep that size
     until the phone is turned. Only if the bars come back over the square does it make room, once. */
  let held = 0, tall = 0;
  const PC = '<svg class="pc-sign" viewBox="0 0 24 22" role="img" aria-label="computer"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" d="M3 2.5h18v12.5H3zM12 15v4.5M7 19.8h10"/></svg>';
  function steady() {
    const hold = view === 'play' && matchMedia('(pointer:coarse)').matches, same = held === innerWidth; if (hold && same && innerHeight >= tall) return;
    held = hold ? innerWidth : 0; tall = innerHeight; if (hold) document.body.style.setProperty('--h', tall + 'px'); else document.body.style.removeProperty('--h');
  }
  addEventListener('resize', steady);
  /* While a game is open the phone must not go dark between turns. */
  let light = null;
  async function awake() {
    const want = view === 'play' && !document.hidden; if (!want) { const l = light; light = null; if (l) l.release().catch(() => {}); return; }
    if (light) return; try { const l = await navigator.wakeLock.request('screen'); if (view !== 'play') return void l.release(); light = l; l.onrelease = () => { if (light === l) light = null; }; } catch (e) { /* this browser, or a flat battery, says no */ }
  }
  document.addEventListener('visibilitychange', awake);

  function drawPlay() {
    const g = S.g, c = L.mover(g);
    $('turn').dataset.c = c; $('who').innerHTML = `<span>${esc(who(c) + (g.phase === 'count' ? ' counts' : g.owner[c] ? ', Laborer' : !auto(c) && S.online && c === net.mySeat() ? ' (you)' : ''))}</span>${auto(c) && g.phase !== 'count' && !g.owner[c] ? PC : ''}`;
    $('scores').innerHTML = g.order.map(k => {
      const home = g.pieces[k].filter(p => p === L.HOME).length, out = g.pieces[k].filter(L.inPlay).length;
      return `<div class="score${k === c ? ' now' : ''}" data-c="${k}"><b>${esc(who(k))}</b><span>${g.done && g.done.includes(k) ? place(g, k) + ', all home' : g.out && g.out.includes(k) ? 'Gave up' : g.phase === 'over' && g.order.length > 2 ? place(g, k) : `${home} of 4 home, ${g.owner[k] ? 'Laborer of ' + esc(who(g.owner[k])) : out + ' out'}`}</span></div>`;
    }).join('');
    drawLog();
    const ready = role(c) === 'me' && !busy && (g.phase === 'roll' || g.phase === 'six');
    $('die').disabled = !ready; $('die').classList.toggle('ready', ready);
    face(g.phase === 'count' || g.phase === 'move' ? g.dice[g.dice.length - 1] : g.die); drawSpeed(); drawHand();
    drawPool();
  }
  const drawSpeed = () => { $('speed-box').hidden = S.online || !S.g.order.some(auto); $('b-fast').textContent = S.fast ? 'Computer turns: fast' : 'Computer turns: normal speed'; $('b-fast').setAttribute('aria-pressed', S.fast); };
  /* Letting the computer play for you for a while, and giving up. Round one phone this is asked for each person. */
  const mineNow = () => (!S.g || S.g.phase === 'over' ? [] : L.playing(S.g).filter(c => (S.online ? c === net.mySeat() : !S.seats[c].cpu)));
  let quitting = null, waiting = false;                    // quitting: who has tapped Forfeit once
  function drawHand() {
    const all = mineNow(), one = all.length === 1, lent = all.filter(c => S.seats[c].auto && !S.seats[c].cpu);
    const btn = (what, c, t, cls) => `<button type="button" class="${cls}" data-do="${what}-${c}"${waiting ? ' disabled' : ''}>${t}</button>`;
    const quit = (c, t) => btn('quit', c, quitting === c ? 'Tap again to forfeit' : t, quitting === c ? 'plain sure' : 'plain');
    const put = (id, html) => { const e = $(id); if (e.dataset.was === html) return; const at = e.contains(document.activeElement) && document.activeElement.dataset.do; e.innerHTML = e.dataset.was = html; if (at) (e.querySelector(`[data-do="${at}"]`) || e.querySelector('button'))?.focus({ preventScroll: true }); };
    put('lent', lent.map(c => `<div data-c="${c}"><span>The computer is playing for ${one ? 'you' : esc(who(c))}.</span>${btn('back', c, 'Take back control', 'back')}</div>`).join(''));
    put('hand', !all.length ? '' : one ? (lent.length ? '' : btn('lend', all[0], 'Let the computer play for me', 'plain')) + quit(all[0], 'Forfeit the game') : '<button type="button" class="plain" data-do="open">Hand over to the computer, or forfeit</button>');
    put('hand-list', one ? '' : all.map(c => `<div class="pl" data-c="${c}">${Settings.photo(star(S.pics[c]))}<div><b>${esc(who(c))}</b>${S.seats[c].auto ? btn('back', c, 'Take back control', 'plain') : btn('lend', c, 'Let the computer play', 'plain')}${quit(c, 'Forfeit')}</div></div>`).join(''));
    if (all.length < 2 && $('d-hand').open) $('d-hand').close();
  }
  async function hand(e) {
    const b = e.target.closest('[data-do]'); if (!b || waiting) return; const [what, c] = b.dataset.do.split('-');
    if (what === 'open') return $('d-hand').showModal();
    if (!mineNow().includes(c)) return;
    if (what === 'quit' && quitting !== c) { quitting = c; drawHand(); setTimeout(() => { if (quitting === c) { quitting = null; if (view === 'play' && S.g) drawHand(); } }, 4000); return; }
    quitting = null; if ($('d-hand').open) $('d-hand').close();
    if (S.online) { waiting = true; drawHand(); await (what === 'quit' ? net.giveUp() : net.auto(what === 'lend')); waiting = false; if (view === 'play' && S.g) drawHand(); return; }
    if (what === 'quit') return quit(c);
    S.seats[c].auto = what === 'lend'; save();
    if (busy) drawHand(); else { epoch++; next(); }        // in the middle of a move it counts from the next one
  }
  function quit(c) {                                       // their pieces leave the field, whoever's turn it is
    epoch++; busy = false; clearMoves(); $('die').classList.remove('roll');
    L.giveUp(S.g, c); S.seats[c].auto = false; S.spots[c] = []; if (S.online) net.took(S.g);
    save(); snd.slam(); drawBoard(); next();
  }
  const list = d => (d.length > 1 ? d.slice(0, -1).join(', ') + ' and ' : '') + d[d.length - 1];
  function drawPool() {
    const g = S.g;
    $('pool').innerHTML = g.dice.length > 1 || (g.dice.length && g.phase === 'six') ? 'To count: ' + g.dice.map(mini).join('') : '';
    $('pool').setAttribute('aria-label', g.dice.length ? 'To count: ' + g.dice.join(', ') : '');
  }
  function clearMoves() {
    clearInterval(clock); $('timer').hidden = true; dieOpen = false;
    picked = null; $('choices').innerHTML = ''; if ($('dests')) $('dests').innerHTML = '';
    document.querySelectorAll('.pc.can').forEach(e => { e.classList.remove('can'); e.onclick = null; e.removeAttribute('tabindex'); e.removeAttribute('role'); e.removeAttribute('aria-label'); });
  }
  const victim = (c, m) => { const k = L.cellKey(c, m.to), o = L.occupancy(S.g)[k]; return o ? who(o.colour) : ''; };
  const sum = m => (m.dice.length > 1 ? `${m.die} (${m.dice.join(' + ')})` : m.die);
  /* Every number must be counted: why a kick the player can see on the board is not in the list. */
  function whyNot(g, c) {
    const lines = L.blockedKicks(g).map(m => `You can't kick ${victim(c, m)} with your ${sum(m)}: your ${list(L.left(g, m))} could not be counted after it.`);
    return [...new Set(lines)].slice(0, 2).map(x => `<p>${esc(x)}</p>`).join('');
  }
  function label(c, m) {
    const p = `Piece ${m.piece + 1}: `;
    if (m.kind === 'enter' && m.cut) return p + `heaven way, come out and kick ${victim(c, m)}`;
    if (m.kind === 'enter') return p + (m.kicks ? `come out and kick ${victim(c, m)}` : 'come out');
    const lap = m.kind === 'forward' && m.to < m.from ? ' (then one more lap)' : '';
    const way = m.kind === 'back' ? `back ${sum(m)}` : `forward ${sum(m)}${m.past ? ' past your lane' : ''}`;
    if (m.raid) return p + `${way}, home kick on ${victim(c, m)}`;
    if (m.cut) return p + `${way}, cut across, kick ${victim(c, m)}` + lap;
    return p + way + (m.kicks ? `, kick ${victim(c, m)}${lap}` : m.to === L.HOME ? ', home!' : '');
  }

  /* The moves are chosen on the board. The same moves are also buttons (.sr) that only a screen reader and the keyboard find. */
  function offer(moves) {
    const g = S.g, c = L.mover(g), six = g.phase === 'six', skip = L.canSkip(g, moves), count = g.phase === 'count';
    const mine = () => moves.filter(m => picked === null || same(m.piece, picked));
    const same = (a, b) => a === b || g.pieces[c][a] === g.pieces[c][b] && (g.pieces[c][a] !== null);
    const ask = some => $('choices').querySelectorAll('[data-m]').forEach(b => { if (moves[b.dataset.m]) b.classList.toggle('sr', !some.includes(moves[b.dataset.m])); });
    const pick = m => {
      clearMoves(); busy = true;
      if (six) { L.countNow(g); tell({ t: 'stop' }); }
      play(m, epoch);
    };
    const rings = () => {
      ask([]);
      $('dests').innerHTML = mine().map(m => {
        const [x, y] = centreOf(c, m.to, m.piece);
        return `<circle class="dest" data-m="${moves.indexOf(m)}" cx="${x}" cy="${y}" r=".47" fill="${m.kicks ? '#fff3' : HEX[c] + '55'}"${m.kicks || picked !== null ? '' : ' pointer-events="none"'} stroke="${m.kicks ? '#e00000' : '#111'}" stroke-width=".11" stroke-dasharray=".22 .14"/>`;
      }).join('');
    };
    const ready = () => say(count ? `${who(L.current(g))}, your Laborer, rolled ${g.die}. Count it!` : g.dice.length > 1 ? `Count your ${list(g.dice)}, in any order. Tap a piece.` : skip ? `${TWI[g.dice[0]]}! Kick with your ${g.dice[0]}, or leave it?` : `${TWI[g.dice[0]]}! Count your ${g.dice[0]}. Tap a piece.`); ready();
    $('choices').innerHTML = moves.map((m, i) => `<button type="button" data-m="${i}" class="sr${m.kicks ? ' kick' : ''}">${esc(label(c, m))}</button>`).join('')
      + (skip ? '<button type="button" data-m="skip">Leave it</button>' : '') + (count ? '' : whyNot(g, c));
    const born = performance.now(); $('play').scrollTop = 0;
    const near = b => { const m = moves[b.dataset.m]; if (m && b.classList.contains('sr')) { picked = m.piece; rings(); } };
    $('choices').querySelectorAll('button').forEach(b => { b.onpointerenter = b.onfocus = () => near(b); });
    $('choices').onclick = e => {
      const v = e.target.dataset.m; if (v === undefined || busy || (e.isTrusted && e.timeStamp - born < 250)) return;      // the buttons come up where the die was: not under a finger still tapping it
      if (v !== 'skip') return pick(moves[v]);
      clearMoves(); L.skipMove(g); tell({ t: 'skip' }); save(); next();
    };
    rings();
    g.pieces[c].forEach((p, i) => {
      const at = moves.filter(m => m.piece === i || same(m.piece, i) || (p === null && m.kind === 'enter'));
      if (!at.length) return;
      const e = $(`p-${c}-${i}`); e.classList.add('can'); e.tabIndex = 0; e.setAttribute('role', 'button');
      e.setAttribute('aria-label', at.map(m => label(c, m)).join(' or '));
      e.onclick = () => {
        if (busy || !e.classList.contains('can')) return;
        if (at.length === 1) return pick(at[0].kind === 'enter' ? Object.assign({}, at[0]) : at[0]);
        if (picked !== null && same(picked, at[0].piece)) { picked = null; rings(); return ready(); }      // tapped again: another piece after all
        picked = at[0].piece; rings(); say('Now tap the square you want.');
      };
    });
    $('dests').onclick = e => {
      if (busy) return;
      const d = moves[e.target.dataset.m]; if (!d) return;
      const fit = mine().filter(m => L.cellKey(c, m.to) === L.cellKey(c, d.to));
      if (fit.every(m => same(m.piece, fit[0].piece) && m.to === fit[0].to && m.dice.join() === fit[0].dice.join())) return pick(fit[0]);
      if (fit.some(m => !same(m.piece, fit[0].piece))) return say('More than one of your pieces can go there. Tap the piece first.');
      say('There are two ways to do that. Which one?'); ask(fit);          // the board cannot show the difference
    };
    if (count) hold();
  }

  /* Rule 11: the next player's roll is held for 10 seconds so the Owner can count.
     After that the Owner may still count, but only until the next player rolls. */
  const HOLD = 10000;
  function hold() {
    const g = S.g, ep = epoch, nxt = g.order[L.nextSeat(g)], bar = $('timer').firstElementChild;
    let left = HOLD, last = Date.now();
    bar.style.width = '100%'; $('timer').hidden = false;
    clock = setInterval(() => {
      const now = Date.now(), gone = now - last; last = now;
      if (ep !== epoch) return clearInterval(clock);
      if (!S.online && (document.hidden || document.querySelector('dialog[open]'))) return;     // the clock waits, but not for one phone of four
      left -= S.online ? gone : Math.min(gone, 400); bar.style.width = Math.max(0, left / HOLD * 100) + '%';
      if (left > 0) return;
      clearInterval(clock); $('timer').hidden = true;
      if (role(nxt) === 'cpu') return forgot();            // the computer rolls as soon as it may
      if (role(nxt) === 'wait') return;
      dieOpen = true; $('die').disabled = false; $('die').classList.add('ready');
      const own = nxt === L.mover(g);
      say(auto(L.mover(g)) ? `${who(L.mover(g))} has not counted. ${who(nxt)}, roll now to catch them!`
        : own ? `Count ${who(L.current(g))}'s ${g.die} before you roll!` : `${who(nxt)} may roll now. Count the ${g.die} first!`);
    }, 100);
  }

  /* Rule 11: the Owner forgot. The Laborer picks one of the Owner's pieces to kick, or lets it go. */
  function forgot(far) {
    const g = S.g; if (g.phase !== 'count') return; clearMoves();
    L.forget(g); far === true ? net.took(g) : tell({ t: 'forget' }); save(); snd.slam(); next();
  }
  async function sentence(i, ep, far) {
      const g = S.g, c = L.current(g), o = g.owner[c];
      if (ep !== epoch || busy) return; busy = true; clearMoves();
      L.punish(g, i); far ? net.took(g) : tell({ t: 'punish', i }); if (i !== null) forget(o, i); save();
      if (i !== null) { save(); snd.slam(); $(`p-${o}-${i}`).classList.add('fly'); layout(); await save(); await wait(560); $(`p-${o}-${i}`)?.classList.remove('fly'); if (ep !== epoch) return; }
      next();
  }
  async function penalty(ep) {
    const g = S.g, c = L.current(g), o = g.owner[c], can = L.penaltyPieces(g), done = i => sentence(i, ep);
    if (role(c) === 'wait') { say(`${who(o)} forgot to count. ${who(c)} may kick one of their pieces home.`); return; }
    say(`${who(o)} forgot to count your roll. Tap one of their pieces to kick it home!`);
    if (role(c) === 'cpu') { await wait(900); if (ep !== epoch) return; if (role(c) !== 'cpu') return next(); done(can.reduce((a, b) => (g.pieces[o][b] > g.pieces[o][a] ? b : a))); return; }
    $('choices').innerHTML = can.map(i => `<button type="button" class="sr kick" data-i="${i}">Kick piece ${i + 1}</button>`).join('') + '<button type="button" data-i="none">Let it go</button>';
    $('choices').onclick = e => { const v = e.target.dataset.i; if (v !== undefined) done(v === 'none' ? null : +v); };
    can.forEach(i => { const e = $(`p-${o}-${i}`); e.classList.add('can'); e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', `Kick piece ${i + 1}`); e.onclick = () => done(i); });
  }

  async function play(m, ep, far) {
    const g = S.g, c = L.mover(g);
    const res = L.applyMove(g, m); far ? net.took(g) : tell({ t: 'move', m: [m.piece, m.die, m.to, m.kind, +m.cut, +m.raid, +m.past] }); save();
    $('die').disabled = true;
    const word = { green: [6.27, 7.5], blue: [7.5, 6.27], red: [8.73, 7.5], yellow: [7.5, 8.73] }[c];
    const at = p => { const [x, y] = p === L.HOME ? word : centreOf(c, p, m.piece); put(c, m.piece, x, y, 1.12); };
    const el = $(`p-${c}-${m.piece}`); $('pcs').append(el);
    const walk = async () => { for (const p of m.path) { at(p); snd.step(); await wait(150); if (ep !== epoch) return; } };
    if (m.kind === 'enter') { el.classList.add('fly'); at(0); await wait(420); }
    else await walk();
    if (ep !== epoch) return;
    if (m.cut) { el.classList.add('fly'); at(m.to); await wait(480); if (ep !== epoch) return; }
    if (res.kicked) { forget(res.kicked.colour, res.kicked.piece); snd.slam(); $(`p-${res.kicked.colour}-${res.kicked.piece}`).classList.add('fly'); }
    else if (res.home) { snd.home(); await wait(250); if (ep !== epoch) return; el.classList.add('fly'); }   // touch HOME, then out to the frame
    else snd.step();
    layout(); await wait(res.kicked || res.home ? 560 : 160);
    if (ep !== epoch) return;
    document.querySelectorAll('.fly').forEach(e => e.classList.remove('fly'));
    if (res.won) {
      busy = false; save(); drawPlay(); if (g.phase === 'over') return win();
      const seen = cheer(c);
      if (!S.online) { await seen; if (ep !== epoch) return; }                     // round one phone everybody looks first
    }
    save(); next();
  }

  async function rollNow(ep, far) {
    const g = S.g, c = L.current(g); if (busy || (g.phase !== 'roll' && g.phase !== 'six')) return;
    if (S.online && !far) {                                // the server throws the die, and everybody sees the same one tumble
      if (net.rolling()) return;
      clearMoves(); $('die').disabled = true; $('die').classList.remove('ready'); $('die').classList.add('roll'); return net.roll();
    }
    busy = true; clearMoves(); $('die').disabled = true; $('die').classList.remove('ready'); $('die').classList.add('roll'); snd.roll();
    // the roll is settled, and sent to the other phones, before the die tumbles: everybody sees it tumble together
    const boss = g.owner[c], n = far ? far.d : throwDie(), had = g.dice.concat(n), moves = L.roll(g, n); far ? net.took(g) : tell({ t: 'roll', d: n }); save();
    for (let i = 0; i < 6; i++) { face(1 + (i * 5 + 2) % 6); await wait(85); if (ep !== epoch) { if (S.g === g) rolled(c, had); return $('die').classList.remove('roll'); } }
    $('die').classList.remove('roll'); face(n); rolled(c, had);
    if (g.phase === 'six') {
      await wait(auto(c) ? 500 : 250); if (ep !== epoch) return;
      busy = false; save(); return next();
    }
    if (!moves.length) {
      if (had.length > 1) {                                // more than can be moved: all of it is forfeited
        $('pool').innerHTML = '';
        say(`${list(had)} is more than you can move. You forfeit all of it.`);
        await wait(auto(c) ? 1200 : 2200); if (ep !== epoch) return;
        busy = false; save(); return next();
      }
      const serf = boss && n !== 6, none = !serf && n !== 6 && g.pieces[c].every(p => !L.inPlay(p));
      say(`${TWI[n]}! ${n}. ` + (serf ? who(boss) + ' has nothing to count.' : none ? 'Only a six brings a piece out.' : 'No piece can move.'));
      await wait(auto(c) ? 800 : 1100); if (ep !== epoch) return;
      busy = false; save(); return next();
    }
    decide(moves, ep);
  }
  /* A play that was made on another phone: the same thing happens here, with the same show. */
  function act(e) {
    const g = S.g, ep = epoch, i = e.i === null ? null : +e.i, now = g.phase; clearMoves();
    try {
      if (e.t === 'roll' && (now === 'roll' || now === 'six') && [1, 2, 3, 4, 5, 6].includes(e.d)) return rollNow(ep, e);
      if (e.t === 'stop' && now === 'six') { L.countNow(g); net.took(g); return next(); }
      if (e.t === 'skip') { L.skipMove(g); net.took(g); return next(); }
      if (e.t === 'quit' && L.playing(g).includes(e.c)) return quit(e.c);
      if (e.t === 'forget' && now === 'count') return forgot(true);
      if (e.t === 'punish' && now === 'penalty' && (i === null || L.penaltyPieces(g).includes(i))) return sentence(i, ep, true);
      if (e.t === 'move' && Array.isArray(e.m)) {
        const m = L.allMoves(g).find(x => String([x.piece, x.die, x.to, x.kind, +x.cut, +x.raid, +x.past]) === String(e.m));
        if (m) { busy = true; return play(m, ep, true); }
      }
    } catch (x) { /* does not fit this board */ }
    net.fix();                                             // take the room's own copy instead
  }
  async function decide(moves, ep) {
    if (S.online) {
      if (net.peek()) { busy = false; return act(net.peek()); }
      if (role(L.mover(S.g)) === 'wait') {
        const g = S.g, n = who(L.mover(g)); busy = false; drawPlay();
        say(g.phase === 'count' ? `${who(L.current(g))}, the Laborer, rolled ${g.die}. ${n} must count it.` : `${n} is counting ${list(g.dice)}.`);
        if (g.phase === 'count') hold(); return;
      }
    }
    const c = L.mover(S.g), count = S.g.phase === 'count';
    if (count) { busy = true; drawPlay(); } else drawPool();
    if (role(c) === 'cpu') {
      busy = true; say(count ? `${who(L.current(S.g))}, the Laborer, rolled ${S.g.die}.` : `Counting ${list(S.g.dice)}.`); await wait(count ? 1000 : 500); if (ep !== epoch) return; if (role(c) !== 'cpu') return next();      // they took over again
      if (count && Math.random() < (S.fierce ? 0.04 : 0.1)) { if (S.online) busy = false; return hold(); }   // even the computer forgets
      const m = L.chooseMove(S.g, S.fierce); if (m) return play(m, ep);
      L.skipMove(S.g); tell({ t: 'skip' }); save(); return next();
    }
    if (S.assist && !count && moves.length === 1 && !moves[0].optional) { busy = true; say(`Assisted move: you count ${moves[0].die}.`); await wait(450); if (ep === epoch) play(moves[0], ep); return; }
    busy = false; offer(moves);
  }
  async function next() {
    const ep = epoch, g = S.g; busy = false; clearMoves(); drawPlay(); layout();
    if (g.phase === 'over') return win();
    if (S.online && net.peek()) return act(net.peek());
    if (S.online && net.rolling()) { $('die').disabled = true; return; }
    if (g.phase === 'move' || g.phase === 'count') return decide(L.allMoves(g), ep);
    if (g.phase === 'penalty') return penalty(ep);
    const six = g.phase === 'six', r = role(L.current(g));
    if (r === 'wait') return say(six ? `${who(L.current(g))} rolled a six and may roll again.` : `Waiting for ${who(L.current(g))} to roll.`);
    if (r === 'me') {
      if (six) {                                           // Rule 12: the next roll is theirs, unless they start counting
        const moves = L.canCountAll(g) ? L.allMoves(g) : []; if (moves.length) offer(moves);
        say(moves.length ? 'Nsia, a six! Roll again. To stop here, tap a piece instead.' : 'Nsia, a six! Roll again.');
      } else say(g.owner[L.current(g)] ? `Only a six frees you. ${who(g.owner[L.current(g)])} counts the rest.` : 'Your turn. Tap the die.');
      return;
    }
    if (six && !L.chooseRoll(g)) { L.countNow(g); tell({ t: 'stop' }); save(); return next(); }
    say(six ? 'Six! Rolling again.' : 'Rolling.');
    await wait(550); if (ep !== epoch) return; if (role(L.current(g)) !== 'cpu') return next(); rollNow(ep);
  }
  /* Winner, runner-up, 3rd and loser. */
  const place = (g, c) => { const i = L.ranking(g).indexOf(c); return g.out && g.out.includes(c) ? 'Gave up' : i === 0 ? 'Winner' : i === g.order.length - 1 ? 'Loser' : i === 1 ? 'Runner-up' : '3rd'; };
  /* Somebody is home, but the game is not over yet. Resolves when the message is closed. */
  let cheering = 0;
  function cheer(c) {
    const g = S.g, d = $('d-win'), p = star(S.pics[c]), n = g.done.length; snd.win();
    d.dataset.c = c; $('win-pic').innerHTML = `<img alt="${esc(p.name)}" src="${esc(p.src)}">`; $('win-list').innerHTML = '';
    $('win-h').textContent = n === 1 ? `Ayekoo, ${who(c)}!` : `${who(c)} is ${n === 2 ? 'the runner-up' : '3rd'}!`;
    $('win-p').textContent = (n === 1 ? `${who(c)} wins the game. ` : 'All four pieces home. ') + `Now ${list(L.playing(g).map(who))} play for ${n === 1 ? 'runner-up' : '3rd'}.`;
    $('b-again').textContent = S.online && g.done.includes(net.mySeat()) ? 'Stay and watch' : 'Keep playing'; $('b-change').textContent = S.online ? 'Leave the room' : 'End the game here';
    if (!d.open) d.showModal(); clearTimeout(cheering);
    if (S.online) cheering = setTimeout(() => { if (S.g && S.g.phase !== 'over') d.close(); }, 7000);     // the other phones do not wait
    return new Promise(r => d.addEventListener('close', r, { once: true }));
  }
  function win() {
    const c = S.g.winner, p = star(S.pics[c]); clearTimeout(cheering); snd.win(); say(S.g.order.length > 2 || S.g.out ? 'The game is over.' : 'All four pieces home!');
    $('win-list').innerHTML = S.g.order.length < 3 ? '' : L.ranking(S.g).map(k => `<li data-c="${k}"><img alt="" src="${esc(star(S.pics[k]).src)}"><b>${esc(who(k))}</b><span>${place(S.g, k)}</span></li>`).join('');
    $('b-again').textContent = 'Play again';
    $('d-win').dataset.c = c; $('win-pic').innerHTML = `<img alt="${esc(p.name)}" src="${esc(p.src)}">`;
    $('win-h').textContent = `Ayekoo, ${who(c)}!`; const o = S.g.out || [], all = S.g.pieces[c].every(p => p === L.HOME);
    $('win-p').textContent = all ? `All four pieces home for the ${c} house and ${p.name}.` : `${list(o.map(who))} gave up.`;
    $('b-change').textContent = S.online ? 'Leave the room' : 'Change players or stars';
    if (!$('d-win').open) $('d-win').showModal();
  }

  /* ---------- playing from different phones ---------- */
  const mirror = () => { const seats = net.seats(); for (const c of L.COLOURS) if (seats[c]) S.seats[c] = { name: seats[c].name, cpu: seats[c].cpu || seats[c].away, auto: seats[c].auto }; S.pics = net.pics(); };
  net = Online({
    esc, stars: STARS, view: () => view, now: () => S.g, turn: () => { const g = S.online && S.g; return g && (g.phase === 'penalty' ? L.current(g) : L.mover(g)); },
    wish: () => { const s = (offline || S).pics[(offline || S).first]; return STARS.some(x => x.id === s) && s !== DEFAULT_PICS.centre ? s : ''; },
    enter() { if (!S.online) { offline = S; S = Object.assign(fresh(), { sound: S.sound, online: true }); } },
    exit() { if (!S.online) return; const at = view, sound = S.sound; S = offline; S.sound = sound; offline = null; save(); epoch++; busy = false; clearMoves(); if (at !== 'home') { if (at === 'online') show(); else go('online'); } else show(); },
    lobby() { const had = S.g; S.g = null; mirror(); if (view === 'play' || (had && view === 'online')) go('online'); else if (view === 'online') drawBoard(); else drawHome(); },
    adopt(g, first) { S.g = g; if (first) { S.log = []; S.spots = {}; } mirror(); if (view === 'home') return show(); if (view !== 'play') return go('play'); epoch++; busy = false; $('die').classList.remove('roll'); clearMoves(); drawBoard(); next(); },
    seats() { mirror(); if (view === 'play' && busy) drawPlay(); },
    poke() { if (view !== 'play' || busy) return; next(); },
    place: c => (S.g && S.g.phase !== 'over' && !L.playing(S.g).includes(c) ? place(S.g, c) : ''),      // home already, and watching the others
    pick: c => openPick(c), frame
  });
  function openRules() {
    const off = S.g ? S.g.off || [] : S.online ? net.off() : view === 'home' ? [] : S.off;
    $('rules-off').hidden = !off.length; $('rules-off').textContent = `Switched off in this game: ${Settings.names(off)}.`; $('d-rules').showModal();
  }
  function start() { epoch++; busy = false; for (const c of L.COLOURS) S.seats[c].auto = false; S.g = L.newGame(line(), S.off); S.log = []; S.spots = {}; save(); go('play'); }
  function stop() { epoch++; busy = false; clearMoves(); $('die').classList.remove('roll'); S.g = null; S.log = []; save(); go('setup'); }

  $('hand').onclick = $('lent').onclick = $('hand-list').onclick = hand;
  $('die').onclick = () => (dieOpen ? forgot() : rollNow(epoch));   // rolling before the Owner has counted catches them
  $('b-start').onclick = start;
  $('b-again').onclick = () => { const on = S.g && S.g.phase !== 'over'; $('d-win').close(); if (on) return; if (S.online) net.again(); else start(); };
  $('b-change').onclick = () => { $('d-win').close(); if (S.online) net.leave(); else stop(); };
  $('on-local').onclick = () => { net.stay(); if (live()) go('play'); else go('setup'); };
  let sure = 0;
  $('b-new').onclick = e => {                             // two taps, so a game is not lost by accident
    if (sure || S.g.phase === 'over') { clearTimeout(sure); sure = 0; e.target.textContent = newLab(); return S.online ? net.leave() : stop(); }
    e.target.textContent = S.online ? 'Really leave?' : 'End this game?'; sure = setTimeout(() => { sure = 0; $('b-new').textContent = newLab(); }, 3000);
  };
  $('b-sound').onclick = () => { S.sound = !S.sound; save(); $('b-sound').textContent = S.sound ? 'Sound on' : 'Sound off'; $('b-sound').setAttribute('aria-pressed', S.sound); snd.step(); };
  $('b-fast').onclick = () => { S.fast = !S.fast; save(); drawSpeed(); };
  $('b-rules').onclick = openRules; document.querySelectorAll('[data-rules]').forEach(b => { b.onclick = openRules; });
  document.querySelectorAll('[data-credits]').forEach(b => { b.onclick = () => $('d-credits').showModal(); });
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'd-win' || e.target.closest('.x')) d.close(); }));
  $('board').onclick = e => {
    const h = e.target.closest('[data-slot]'); if (h && view === 'setup') return openPick(h.dataset.slot);
    if (view !== 'play' || busy || !e.isTrusted || e.target.closest('.pc.can,.dest')) return;
    /* A finger is wider than a piece: a tap just beside one counts for the nearest. */
    let best = null, d = 24;
    for (const x of document.querySelectorAll('.pc.can,.dest:not([pointer-events])')) { const r = x.getBoundingClientRect(), n = Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY); if (n < d) { d = n; best = x; } }
    if (best) best.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  };
  $('board').onkeydown = e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target.closest('[data-slot],.pc.can'); if (!t) return;
    e.preventDefault(); if (t.dataset.slot) openPick(t.dataset.slot); else if (t.onclick) t.onclick();
  };
  $('credits').innerHTML = STARS.map(s => !s.by ? `<li>${esc(s.name)}: photographer not known</li>` : `<li>${esc(s.name)}: <a href="${esc(s.page)}">photo by ${esc(s.by)}</a>, ${s.licUrl ? `<a href="${esc(s.licUrl)}">${esc(s.lic)}</a>` : esc(s.lic)}</li>`).join('');

  function boot() {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* first visit */ }
    if (old && old.seats) S = Object.assign(fresh(), old);
    for (const k in S.pics) if (!people().some(s => s.id === S.pics[k])) { const used = Object.values(S.pics); S.pics[k] = (used.includes(DEFAULT_PICS[k]) ? STARS.find(s => !used.includes(s.id)) : star(DEFAULT_PICS[k])).id; }   // stars no longer in the list
    S.off = L.offList(S.off); if (S.g) S.g.spent = S.g.spent || [];
    if (S.g && !S.g.dice) {                                // games saved before Rules 11 to 13
      S.g.owner = S.g.owner || {}; S.g.dice = [];
      for (const c of S.g.order) S.g.pieces[c] = S.g.pieces[c].map(p => (p === null ? p : L.settle(p)));
      if (S.g.phase === 'move' || S.g.phase === 'count') S.g.dice = [S.g.die]; else if (S.g.phase !== 'over') S.g.phase = 'roll';
    }
    if (S.g && S.g.phase === 'move' && !L.allMoves(S.g).length) L.countNow(S.g);     // saved before every number had to be counted
    route();
  }
  boot();
}
