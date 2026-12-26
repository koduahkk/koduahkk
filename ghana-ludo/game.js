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
  const KEY = 'ghana-ludo-1';
  const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

  /* ---------- saved state ---------- */
  const fresh = () => ({
    n: 2, first: 'red', sound: true, fast: false, fierce: false, assist: false, own: [], spots: {},
    seats: { red: { name: 'Kofi', cpu: false }, yellow: { name: 'Ama', cpu: true }, green: { name: 'Akosua', cpu: true }, blue: { name: 'Kwame', cpu: true } },
    pics: Object.assign({}, DEFAULT_PICS), g: null, log: []
  });
  let view = 'home', S = fresh(), epoch = 0, busy = false, picked = null, slot = 'green', filter = 'All';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } };
  const people = () => S.own.concat(STARS);
  const star = id => people().find(s => s.id === id) || STARS[0];
  const line = () => { const i = L.COLOURS.indexOf(S.first); return S.n === 2 ? [i, i + 2].map(x => L.COLOURS[x % 4]) : Array.from({ length: S.n }, (_, k) => L.COLOURS[(i + k) % 4]); };
  const who = c => S.seats[c].name.trim() || NAME[c];

  /* ---------- sound: made here, no files ---------- */
  let ac;
  function hit(freq, len, vol, at = 0, type = 'triangle') {
    if (!S.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t); if (type === 'triangle') o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + len);
      v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len);
    } catch (e) { /* no sound here */ }
  }
  const snd = {
    roll: () => [0, .09, .2, .28, .4, .47].forEach((d, i) => hit(700 + i % 3 * 220, .05, .22, d)),
    step: () => hit(420, .06, .2), slam: () => { hit(150, .28, .7); hit(520, .07, .4); },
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
  const shown = () => S.g || (view === 'home' ? DEMO : { order: line(), pieces: {} });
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
  function drawSetup() {
    const sg = (list, on, lab, attr) => list.map(v => `<button type="button" data-v="${v}" ${attr ? `data-c="${v}"` : ''} aria-pressed="${v === on}">${lab(v)}</button>`).join('');
    $('count').innerHTML = sg([2, 3, 4], S.n, v => v + ' players');
    $('colour').innerHTML = sg(L.COLOURS, S.first, v => NAME[v], true);
    $('seats').innerHTML = line().map((c, i) => `<div class="seat" data-c="${c}"><i></i><input id="name-${c}" aria-label="Player ${i + 1} name, ${c}" maxlength="14" autocomplete="off" value="${esc(S.seats[c].name)}"><button type="button" data-cpu="${c}">${S.seats[c].cpu ? 'Computer' : 'Person'}</button></div>`).join('');
    $('cpu-box').hidden = !line().some(c => S.seats[c].cpu);
    $('style').innerHTML = sg(['friendly', 'fierce'], S.fierce ? 'fierce' : 'friendly', v => v === 'fierce' ? 'Fierce, always kicking' : 'Friendly, quicker games');
    $('assist').innerHTML = sg(['off', 'on'], S.assist ? 'on' : 'off', v => v === 'on' ? 'On' : 'Off');
    $('frames').innerHTML = ['green', 'blue', 'centre', 'yellow', 'red'].map(c => `<button type="button" data-slot="${c}" data-c="${c === 'centre' ? 'none' : c}"${c === 'centre' ? ' style="background:#231510"' : ''} aria-label="Change ${esc(star(S.pics[c]).name)}"><img alt="" src="${esc(star(S.pics[c]).src)}"></button>`).join('');
  }
  function show() {
    const home = view === 'home', on = view === 'play';
    document.body.classList.toggle('at-home', home);
    $('home').hidden = !home; $('table').hidden = home;
    if (home) $('stage').prepend($('boardwrap')); else $('table').prepend($('boardwrap'));    // one board, two places
    $('setup').hidden = on; $('play').hidden = !on; $('b-new').hidden = !on;
    $('b-sound').textContent = S.sound ? 'Sound on' : 'Sound off'; $('b-sound').setAttribute('aria-pressed', S.sound);
    drawBoard();
    if (home) { drawHome(); chase(); } else if (on) drawPlay(); else drawSetup();
  }
  /* The address decides the view: #home, #setup or #play. Leaving a game pauses it. */
  function go(v) { if (location.hash === '#' + v) route(); else location.hash = v; }
  function route() {
    const want = location.hash.slice(1), v = want === 'setup' || want === 'play' ? (S.g ? 'play' : 'setup') : 'home';
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    epoch++; busy = false; clearMoves(); $('die').classList.remove('roll');
    view = v; show(); scrollTo(0, 0);
    if (v === 'play') next();
  }
  addEventListener('hashchange', route);

  /* ---------- home page ---------- */
  function isoDie(top, left, right) {                      // a die seen from above, three faces
    const pips = (n, m) => PIPS[n].map(i => `<circle cx="${(i % 3) * 27 + 23}" cy="${Math.floor(i / 3) * 27 + 23}" r="9.5" fill="#161616" transform="${m}"/>`).join('');
    const T = 'matrix(.5 .26 -.5 .26 50 2)', A = 'matrix(.5 .26 0 .56 0 28)', B = 'matrix(.5 -.26 0 .56 50 54)';
    return `<svg class="dice" viewBox="-4 -2 108 118"><ellipse cx="46" cy="98" rx="50" ry="15" fill="#0003"/><g stroke-linejoin="round" stroke-width="5"><path d="M50 2L100 28L50 54L0 28z" fill="#fffdf5" stroke="#fffdf5"/><path d="M0 28L50 54V110L0 84z" fill="#eadfbe" stroke="#eadfbe"/><path d="M50 54L100 28V84L50 110z" fill="#cfc095" stroke="#cfc095"/></g>${pips(top, T)}${pips(left, A)}${pips(right, B)}</svg>`;
  }
  const chip = (x, y, c, n = '') => `<g transform="translate(${x} ${y})"><circle cy=".09" r=".42" fill="#0005"/><circle r=".42" fill="${DARK[c]}"/><circle cy="-.05" r=".38" fill="${HEX[c]}" stroke="#fff" stroke-width=".05"/><text y=".13" text-anchor="middle" font-size=".46" fill="${c === 'yellow' ? '#231510' : '#fff'}">${n}</text></g>`;
  const cells = (list, f) => list.map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${f}" stroke="#1a1a1a" stroke-width=".045"/>`).join('');
  const row = (n, y, x = 0) => Array.from({ length: n }, (_, i) => [x + i, y]);
  const flat = (x, y, n) => `<g transform="translate(${x} ${y})"><rect width=".9" height=".9" y=".06" rx=".17" fill="#0004"/><rect width=".9" height=".9" rx=".17" fill="#fff" stroke="#1a1a1a" stroke-width=".04"/>${PIPS[n].map(i => `<circle cx="${.22 + (i % 3) * .23}" cy="${.22 + Math.floor(i / 3) * .23}" r=".085" fill="#161616"/>`).join('')}</g>`;
  const arrow = d => `<path d="${d}" fill="none" stroke="#111" stroke-width=".09" stroke-dasharray=".2 .12" marker-end="url(#ah)"/>`;
  const scene = s => `<svg viewBox="0 0 8 4.6" aria-hidden="true"><defs><marker id="ah" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L6 3L0 6L1.5 3z"/></marker></defs>${s}</svg>`;
  const WAYS = [
    ['green', 'The tower', 'Two or more of your pieces on one square, and nobody gets past. Not even you.',
      cells(row(7, 2.3, .5), '#fff') + arrow('M1.6 2.2Q2.6 1.2 3.75 1.85') + chip(1, 2.85, 'red', 1) + chip(4.95, 2.9, 'green', 1) + chip(5, 2.64, 'green', 2) + chip(5.05, 2.38, 'green', 3)
      + '<path d="M3.85 1.6l.55 .55M4.4 1.6l-.55 .55" stroke="#cf2a1c" stroke-width=".16" stroke-linecap="round"/>'],
    ['blue', 'The shortcut kick', 'Your count lands across from an opponent and the middle is empty. Cut across and send them home.',
      [0, 1, 2, 3].map(r => cells([[2.5, r + .3], [4.5, r + .3]], '#fff') + cells([[3.5, r + .3]], HEX.yellow)).join('') + arrow('M5.55 3.8Q6.5 2.8 5.6 1.95') + arrow('M4.55 1.8H3.5') + chip(5, 3.8, 'blue', 2) + chip(3, 1.8, 'red', 4)],
    ['red', 'The Laborer', 'Lose your last piece on the field and you roll for whoever kicked it, until you get a six.',
      `<rect x=".4" y=".9" width="2.6" height="2.6" fill="${HEX.green}" stroke="#1a1a1a" stroke-width=".05"/><rect x=".75" y="1.25" width="1.9" height="1.9" fill="#fff"/>` + chip(1.25, 1.75, 'green', 1) + chip(2.1, 1.95, 'green', 2) + chip(1.35, 2.65, 'green', 3) + chip(2.2, 2.75, 'green', 4)
      + flat(3.35, .75, 3) + cells(row(4, 2.5, 3.6), '#fff') + arrow('M4.2 2.4Q5.6 1.1 7 2.3') + chip(4.1, 3.05, 'red', 1)],
    ['yellow', 'The joined kick', 'Roll a six and you roll again. Put the two together and kick someone seven squares away.',
      cells(row(8, 2.6, 0), '#fff') + flat(2.6, .3, 6) + '<text x="3.98" y=".95" text-anchor="middle" font-size=".7">+</text>' + flat(4.4, .3, 1) + arrow('M.7 2.45Q4 .55 7.2 2.45') + chip(.5, 3.15, 'yellow', 1) + chip(7.5, 3.15, 'blue', 3)]
  ];
  const HOUSES = ['red', 'yellow', 'green', 'blue'];         // four letters, four houses

  /* The strip under the houses: a piece rolls, hops its count and kicks whoever it lands on back to their house. */
  let chaseId = 0;
  const showDie = n => { const [a, b] = [1, 2, 3].filter(x => x !== n && x !== 7 - n); $('h-die').innerHTML = isoDie(n, a, 7 - b); };
  async function chase() {
    const id = ++chaseId, run = $('run'), W = run.clientWidth, n = Math.max(6, Math.round(W / (W < 600 ? 44 : 64))), w = W / n, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    run.style.setProperty('--w', w + 'px');
    const at = i => `translateX(${i * w}px)`, stop = () => id !== chaseId || view !== 'home', rest = async ms => {
      await wait(ms); while (!stop() && (document.hidden || run.getBoundingClientRect().bottom < 0)) await wait(400); };
    for (let r = 0; ; r++) {
      const me = HOUSES[r % 4], rivals = HOUSES.filter(c => c !== me).map((c, k) => ({ c, i: 3 + k * 5 + r % 2 })).filter(v => v.i < n - 1);
      run.innerHTML = [{ c: me, i: 0 }, ...rivals].map(v => `<i data-c="${v.c}" style="transform:${at(v.i)}"></i>`).join('');
      const [piece, ...els] = run.children; showDie(6 - r % 3); if (still) return;
      for (let p = 0; p < n - 1;) {
        await rest(700); if (stop()) return;
        const k = rivals.findIndex(v => v.i > p), gap = k < 0 ? n - 1 - p : rivals[k].i - p, d = Math.min(gap, 1 + Math.floor(Math.random() * 6));
        $('h-die').animate([{ transform: 'none' }, { transform: 'translateY(-26px) rotate(200deg)' }, { transform: 'rotate(360deg)' }], 420);
        await wait(300); if (stop()) return; showDie(d); await wait(320);
        for (let s = 0; s < d; s++, p++) {
          if (stop()) return;
          piece.style.transform = at(p + 1);
          await piece.animate([{ transform: at(p) }, { transform: at(p + .5) + ` translateY(${-w * .5}px)` }, { transform: at(p + 1) }], 190).finished;
        }
        if (k >= 0 && d === gap) {                         // kick
          const el = els[k], home = $('houses').querySelector(`[data-c=${rivals[k].c}]`); if (stop() || !home) return;
          const a = el.getBoundingClientRect(), b = home.getBoundingClientRect(), x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height * .45 - a.top;
          await el.animate([{ transform: at(rivals[k].i) }, { transform: `translate(${rivals[k].i * w + x}px,${y}px) rotate(540deg) scale(1.5)` }], { duration: 560, easing: 'cubic-bezier(.2,.7,.4,1)' }).finished;
          el.remove(); if (stop()) return;
          home.animate([{ transform: 'none' }, { transform: 'scale(1.05) rotate(-1.5deg)' }, { transform: 'none' }], 260);
          home.querySelector('em').animate([{ opacity: 0, scale: .6 }, { opacity: 1, scale: 1.1, offset: .15 }, { opacity: 1, scale: 1, offset: .8 }, { opacity: 0, scale: 1 }], 1300);
        }
      }
      await rest(900); if (stop()) return;
    }
  }
  let wide = innerWidth;
  addEventListener('resize', () => { if (view === 'home' && innerWidth !== wide) { wide = innerWidth; chase(); } });
  function drawHome() {
    const live = S.g && S.g.phase !== 'over';
    $('h-go').hidden = !live; $('h-cpu').classList.toggle('red', !live);
    $('h-cpu').textContent = 'Play the computer'; $('h-pals').textContent = 'Play with friends'; $('h-stars').textContent = 'Choose your stars'; armed = null;
    $('houses').innerHTML = HOUSES.map((c, i) => { const s = star(S.pics[c]); return `<button type="button" data-c="${c}" data-slot="${c}"${live ? ' disabled' : ''} aria-label="${esc(s.name)}${live ? '' : '. Change this star'}"><span style="--l:${Math.max(...s.name.split(/\s+/).map(w => w.length), 1)}">${esc(s.name)}</span><img alt="" src="${esc(s.src)}"><b aria-hidden="true">${'LUDO'[i]}</b><em aria-hidden="true">Kɔ fie!</em></button>`; }).join('');
    $('ways').innerHTML = WAYS.map(([c, h, p, s]) => `<article data-c="${c}">${scene(s)}<h3>${h}</h3><p>${p}</p></article>`).join('');
    $('wall-p').textContent = `Pick from ${STARS.length} Ghanaian musicians, footballers, actors and icons, or add a picture of anyone you like. You can also tap a house at the top.`;
    $('wall').innerHTML = people().map(s => `<figure><img alt="" loading="lazy" src="${esc(s.src)}"><figcaption>${esc(s.name)}</figcaption></figure>`).join('');
  }
  let armed = null;
  function fromHome(btn, cpu) {                            // a second tap is needed to give up an unfinished game
    if (S.g && S.g.phase !== 'over' && armed !== btn) { drawHome(); armed = btn; btn.textContent = 'End the old game?'; return; }
    S.g = null; S.log = [];
    if (cpu !== null) for (const c of L.COLOURS) S.seats[c].cpu = cpu && c !== S.first;
    save(); go('setup');
  }
  $('houses').onclick = e => { const b = e.target.closest('[data-slot]'); if (b) openPick(b.dataset.slot); };
  $('h-go').onclick = () => go('play');
  $('h-cpu').onclick = e => fromHome(e.currentTarget, true);
  $('h-pals').onclick = e => fromHome(e.currentTarget, false);
  $('h-stars').onclick = e => fromHome(e.currentTarget, null);
  $('h-rules').onclick = () => $('d-rules').showModal();
  $('count').onclick = e => { const v = +e.target.dataset.v; if (v) { S.n = v; save(); drawSetup(); drawPieces(); } };
  $('colour').onclick = e => {
    const v = e.target.dataset.v; if (!v || v === S.first) return;
    [S.seats[v], S.seats[S.first]] = [S.seats[S.first], S.seats[v]];    // player 1 keeps their name
    S.first = v; save(); drawSetup(); drawPieces();
  };
  $('seats').oninput = e => { S.seats[e.target.id.slice(5)].name = e.target.value; save(); };
  $('seats').onclick = e => { const c = e.target.dataset.cpu; if (c) { S.seats[c].cpu = !S.seats[c].cpu; save(); drawSetup(); document.querySelector(`[data-cpu=${c}]`).focus(); } };
  $('style').onclick = e => { const v = e.target.dataset.v; if (v) { S.fierce = v === 'fierce'; save(); drawSetup(); } };
  $('assist').onclick = e => { const v = e.target.dataset.v; if (v) { S.assist = v === 'on'; save(); drawSetup(); } };
  $('b-shuffle').onclick = () => {
    const ids = people().map(s => s.id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    Object.keys(S.pics).forEach((k, i) => { S.pics[k] = ids[i]; }); save(); show();
  };

  /* ---------- choosing a star ---------- */
  function openPick(id) {
    slot = id; $('pick-h').textContent = id === 'centre' ? 'Star for the middle' : `Star for the ${id} house`;
    $('own-msg').textContent = 'The picture stays in this browser. It is not uploaded.';
    drawGallery(); $('d-pick').showModal();
  }
  function drawGallery() {
    $('filters').innerHTML = ['All', 'Music', 'Sport', 'Screen', 'Icons'].concat(S.own.length ? 'Mine' : []).map(f => `<button type="button" data-f="${f}" aria-pressed="${f === filter}">${f}</button>`).join('');
    $('gallery').innerHTML = people().filter(s => filter === 'All' || s.kind === filter).map(s => `<button type="button" data-id="${esc(s.id)}" aria-pressed="${S.pics[slot] === s.id}"><img alt="" loading="lazy" src="${esc(s.src)}"><span>${esc(s.name)}</span></button>`).join('');
  }
  function choose(id) {
    const other = Object.keys(S.pics).find(k => k !== slot && S.pics[k] === id);
    if (other) S.pics[other] = S.pics[slot];                             // already on the board: swap places
    S.pics[slot] = id; const ok = save(); $('d-pick').close(); show(); return ok;
  }
  $('filters').onclick = e => { if (e.target.dataset.f) { filter = e.target.dataset.f; drawGallery(); } };
  $('gallery').onclick = e => { const b = e.target.closest('[data-id]'); if (b) choose(b.dataset.id); };
  $('frames').onclick = e => { const b = e.target.closest('[data-slot]'); if (b) openPick(b.dataset.slot); };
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
  const note = t => { S.log.unshift(t); S.log.length = Math.min(S.log.length, 5); $('log').innerHTML = S.log.map(x => `<li>${esc(x)}</li>`).join(''); };
  const human = () => !S.seats[L.mover(S.g)].cpu;
  let clock = 0, dieOpen = false;

  function drawPlay() {
    const g = S.g, c = L.mover(g);
    $('turn').dataset.c = c; $('who').textContent = who(c) + (g.phase === 'count' ? ' counts' : g.owner[c] ? ', Laborer' : S.seats[c].cpu ? ' (computer)' : '');
    $('scores').innerHTML = g.order.map(k => {
      const home = g.pieces[k].filter(p => p === L.HOME).length, out = g.pieces[k].filter(L.inPlay).length;
      return `<div class="score${k === c ? ' now' : ''}" data-c="${k}"><b>${esc(who(k))}</b><span>${home} of 4 home, ${g.owner[k] ? 'Laborer of ' + esc(who(g.owner[k])) : out + ' out'}</span></div>`;
    }).join('');
    $('log').innerHTML = S.log.map(x => `<li>${esc(x)}</li>`).join('');
    const ready = human() && !busy && (g.phase === 'roll' || g.phase === 'six');
    $('die').disabled = !ready; $('die').classList.toggle('ready', ready);
    face(g.phase === 'count' || g.phase === 'move' ? g.dice[g.dice.length - 1] : g.die); drawSpeed();
    drawPool();
  }
  const drawSpeed = () => { $('speed-box').hidden = !S.g.order.some(c => S.seats[c].cpu); $('b-fast').textContent = S.fast ? 'Computer turns: fast' : 'Computer turns: normal speed'; $('b-fast').setAttribute('aria-pressed', S.fast); };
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
  const wasted = m => {                                    // rolls that this move would leave impossible to count
    const t = JSON.parse(JSON.stringify(S.g)); if (t.phase === 'six') t.phase = 'move';
    if (t.phase !== 'move' || t.dice.length === m.dice.length) return '';
    L.applyMove(t, m);
    return t.phase === 'roll' && t.turn !== S.g.turn ? `. Then your ${list(L.left(S.g, m))} is lost` : '';
  };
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

  function offer(moves) {
    const g = S.g, c = L.mover(g), six = g.phase === 'six', skip = !six && L.canSkip(moves), count = g.phase === 'count';
    const mine = () => moves.filter(m => picked === null || same(m.piece, picked));
    const same = (a, b) => a === b || g.pieces[c][a] === g.pieces[c][b] && (g.pieces[c][a] !== null);
    const pick = m => {
      clearMoves(); busy = true;
      if (six) { L.countNow(g); note(`${who(c)} counts and gives up the extra roll.`); }
      play(m, epoch);
    };
    const rings = () => {
      $('dests').innerHTML = mine().map(m => {
        const [x, y] = centreOf(c, m.to, m.piece);
        return `<circle class="dest" data-m="${moves.indexOf(m)}" cx="${x}" cy="${y}" r=".47" fill="${m.kicks ? '#fff3' : HEX[c] + '55'}"${m.kicks || picked !== null ? '' : ' pointer-events="none"'} stroke="${m.kicks ? '#e00000' : '#111'}" stroke-width=".11" stroke-dasharray=".22 .14"/>`;
      }).join('');
    };
    say(count ? `${who(L.current(g))}, your Laborer, rolled ${g.die}. Count it!` : g.dice.length > 1 ? `Count your ${list(g.dice)}, in any order.` : skip ? `${TWI[g.dice[0]]}! Kick with your ${g.dice[0]}, or leave it?` : `${TWI[g.dice[0]]}! Count your ${g.dice[0]}. Choose a piece.`);
    $('choices').innerHTML = moves.map((m, i) => `<button type="button" data-m="${i}" class="${m.kicks ? 'kick' : ''}">${esc(label(c, m) + wasted(m))}</button>`).join('')
      + (skip ? '<button type="button" data-m="skip">Leave it</button>' : '');
    const near = b => { const m = moves[b.dataset.m]; if (m) { picked = m.piece; rings(); } };
    $('choices').querySelectorAll('button').forEach(b => { b.onpointerenter = b.onfocus = () => near(b); });
    $('choices').onclick = e => {
      const v = e.target.dataset.m; if (v === undefined || busy) return;
      if (v !== 'skip') return pick(moves[v]);
      clearMoves(); L.skipMove(g); note(`${who(c)} left the kick.`); save(); next();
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
        picked = at[0].piece; rings(); say('Now tap the square you want.');
      };
    });
    $('dests').onclick = e => {
      if (busy) return;
      const d = moves[e.target.dataset.m]; if (!d) return;
      const fit = mine().filter(m => L.cellKey(c, m.to) === L.cellKey(c, d.to));
      if (fit.length === 1) pick(fit[0]); else say('Two pieces can go there. Choose one from the list.');
    };
    if (count) hold();
  }

  /* Rule 11: the next player's roll is held for 10 seconds so the Owner can count.
     After that the Owner may still count, but only until the next player rolls. */
  const HOLD = 10000;
  function hold() {
    const g = S.g, ep = epoch, nxt = g.order[(g.turn + 1) % g.order.length], bar = $('timer').firstElementChild;
    let left = HOLD, last = Date.now();
    bar.style.width = '100%'; $('timer').hidden = false;
    clock = setInterval(() => {
      const now = Date.now(), gone = now - last; last = now;
      if (ep !== epoch) return clearInterval(clock);
      if (document.hidden || document.querySelector('dialog[open]')) return;     // the clock waits
      left -= Math.min(gone, 400); bar.style.width = Math.max(0, left / HOLD * 100) + '%';
      if (left > 0) return;
      clearInterval(clock); $('timer').hidden = true;
      if (S.seats[nxt].cpu) return forgot();               // the computer rolls as soon as it may
      dieOpen = true; $('die').disabled = false; $('die').classList.add('ready');
      const own = nxt === L.mover(g);
      say(S.seats[L.mover(g)].cpu ? `${who(L.mover(g))} has not counted. ${who(nxt)}, roll now to catch them!`
        : own ? `Count ${who(L.current(g))}'s ${g.die} before you roll!` : `${who(nxt)} may roll now. Count the ${g.die} first!`);
    }, 100);
  }

  /* Rule 11: the Owner forgot. The Laborer picks one of the Owner's pieces to kick, or lets it go. */
  function forgot() {
    const g = S.g; clearMoves(); note(`${who(L.mover(g))} forgot to count for ${who(L.current(g))}!`);
    L.forget(g); save(); snd.slam(); next();
  }
  async function penalty(ep) {
    const g = S.g, c = L.current(g), o = g.owner[c], can = L.penaltyPieces(g);
    const done = async i => {
      if (ep !== epoch || busy) return; busy = true; clearMoves();
      L.punish(g, i); if (i !== null) forget(o, i); save();
      if (i === null) note(`${who(c)} lets it go.`);
      else { note(`Kɔ fie! ${who(c)} kicks a piece of ${who(o)}'s to the house. ${who(o)} no longer counts for ${who(c)}.`); save(); snd.slam(); $(`p-${o}-${i}`).classList.add('fly'); layout(); await save(); await wait(560); $(`p-${o}-${i}`)?.classList.remove('fly'); if (ep !== epoch) return; }
      next();
    };
    say(`${who(o)} forgot to count your roll. Kick one of their pieces home!`);
    if (S.seats[c].cpu) { await wait(900); if (ep === epoch) done(can.reduce((a, b) => (g.pieces[o][b] > g.pieces[o][a] ? b : a))); return; }
    $('choices').innerHTML = can.map(i => `<button type="button" class="kick" data-i="${i}">Kick piece ${i + 1}</button>`).join('') + '<button type="button" data-i="none">Let it go</button>';
    $('choices').onclick = e => { const v = e.target.dataset.i; if (v !== undefined) done(v === 'none' ? null : +v); };
    can.forEach(i => { const e = $(`p-${o}-${i}`); e.classList.add('can'); e.tabIndex = 0; e.setAttribute('role', 'button'); e.setAttribute('aria-label', `Kick piece ${i + 1}`); e.onclick = () => done(i); });
  }

  async function play(m, ep) {
    const g = S.g, c = L.mover(g), name = who(c), hit = victim(c, m), die = m.die, lab = g.phase === 'count' ? who(L.current(g)) : '';
    const over = L.left(g, m), was = g.turn, res = L.applyMove(g, m); save();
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
    const n = g.pieces[c].filter(p => p === L.HOME).length;
    note(res.kicked ? `Kɔ fie! ${name} ${m.kind === 'enter' && m.cut ? 'takes the heaven way and kicks' : m.raid ? 'goes into the lane and kicks' : m.cut ? 'cuts across and kicks' : m.kind === 'back' ? 'back-kicks' : 'kicks'} ${hit} to the house.`
      : res.home ? `${name} brings a piece home. ${n} of 4.`
      : m.kind === 'enter' ? `Akwaaba! ${name} brings a piece out${res.tower ? ' and has a tower' : ''}.`
      : res.tower ? `${name} rolls ${die} and builds a tower.` : lab ? `${name} counts ${lab}'s ${die}.` : `${name} rolls ${die}.`);
    if (res.laborer) note(`${who(res.laborer)} is now ${name}'s Laborer.`);
    if (over.length && !lab && !res.won && g.turn !== was) note(`${name} cannot count the ${list(over)}. It is lost.`);
    if (res.won) { busy = false; save(); drawPlay(); return win(); }
    save(); next();
  }

  async function rollNow(ep) {
    const g = S.g, c = L.current(g); if (busy || (g.phase !== 'roll' && g.phase !== 'six')) return;
    busy = true; clearMoves(); $('die').disabled = true; $('die').classList.remove('ready'); $('die').classList.add('roll'); snd.roll();
    for (let i = 0; i < 6; i++) { face(1 + (i * 5 + 2) % 6); await wait(85); if (ep !== epoch) return $('die').classList.remove('roll'); }
    const boss = g.owner[c], n = throwDie(), had = g.dice.concat(n), moves = L.roll(g, n); $('die').classList.remove('roll'); face(n); save();
    if (boss && n === 6) note(`${who(c)} rolls a six and is free!`);
    if (g.phase === 'six') {
      note(`${who(c)} rolls a six.`); await wait(S.seats[c].cpu ? 500 : 250); if (ep !== epoch) return;
      busy = false; save(); return next();
    }
    if (!moves.length) {
      if (had.length > 1) {                                // more than can be moved: all of it is forfeited
        note(`${who(c)} played ${list(had)}. Too much to move, so all of it is lost.`);
        $('pool').innerHTML = '';
        say(`${list(had)} is more than you can move. You forfeit all of it.`);
        await wait(S.seats[c].cpu ? 1200 : 2200); if (ep !== epoch) return;
        busy = false; save(); return next();
      }
      const serf = boss && n !== 6, none = !serf && n !== 6 && g.pieces[c].every(p => !L.inPlay(p));
      note(`${who(c)} rolls ${n}. ${serf ? who(boss) + ' has nothing to count.' : none ? 'Wasted: only a six counts.' : 'No move.'}`);
      say(`${TWI[n]}! ${n}. ` + (serf ? who(boss) + ' has nothing to count.' : none ? 'Only a six brings a piece out.' : 'No piece can move.'));
      await wait(S.seats[c].cpu ? 800 : 1100); if (ep !== epoch) return;
      busy = false; save(); return next();
    }
    decide(moves, ep);
  }
  async function decide(moves, ep) {
    const c = L.mover(S.g), count = S.g.phase === 'count';
    if (count) { busy = true; drawPlay(); } else drawPool();
    if (S.seats[c].cpu) {
      busy = true; say(count ? `${who(L.current(S.g))}, the Laborer, rolled ${S.g.die}.` : `Counting ${list(S.g.dice)}.`); await wait(count ? 1000 : 500); if (ep !== epoch) return;
      if (count && Math.random() < (S.fierce ? 0.04 : 0.1)) return hold();   // even the computer forgets
      const m = L.chooseMove(S.g, S.fierce); if (m) return play(m, ep);
      L.skipMove(S.g); note(`${who(c)} left the kick.`); save(); return next();
    }
    if (S.assist && !count && moves.length === 1 && !moves[0].optional) { busy = true; say(`Assisted move: you count ${moves[0].die}.`); await wait(450); if (ep === epoch) play(moves[0], ep); return; }
    busy = false; offer(moves);
  }
  async function next() {
    const ep = epoch, g = S.g; busy = false; clearMoves(); drawPlay(); layout();
    if (g.phase === 'over') return win();
    if (g.phase === 'move' || g.phase === 'count') return decide(L.allMoves(g), ep);
    if (g.phase === 'penalty') return penalty(ep);
    const six = g.phase === 'six';
    if (human()) {
      if (six) {                                           // Rule 12: the next roll is theirs, unless they start counting
        const moves = L.canCountAll(g) ? L.allMoves(g) : []; if (moves.length) offer(moves);
        say(moves.length ? 'Nsia, a six! Roll again. To stop here, count a piece instead.' : 'Nsia, a six! Roll again.');
      } else say(g.owner[L.current(g)] ? `Only a six frees you. ${who(g.owner[L.current(g)])} counts the rest.` : 'Your turn. Tap the die.');
      return;
    }
    if (six && !L.chooseRoll(g)) { note(`${who(L.current(g))} counts and gives up the extra roll.`); L.countNow(g); save(); return next(); }
    say(six ? 'Six! Rolling again.' : 'Rolling.');
    await wait(550); if (ep === epoch) rollNow(ep);
  }
  function win() {
    const c = S.g.winner, p = star(S.pics[c]); snd.win(); say('All four pieces home!');
    $('d-win').dataset.c = c; $('win-pic').innerHTML = `<img alt="${esc(p.name)}" src="${esc(p.src)}">`;
    $('win-h').textContent = `Ayekoo, ${who(c)}!`; $('win-p').textContent = `All four pieces home for the ${c} house and ${p.name}.`;
    if (!$('d-win').open) $('d-win').showModal();
  }
  function start() { epoch++; busy = false; S.g = L.newGame(line()); S.log = []; S.spots = {}; save(); go('play'); }
  function stop() { epoch++; busy = false; clearMoves(); $('die').classList.remove('roll'); S.g = null; S.log = []; save(); go('setup'); }

  $('die').onclick = () => (dieOpen ? forgot() : rollNow(epoch));   // rolling before the Owner has counted catches them
  $('b-start').onclick = start;
  $('b-again').onclick = () => { $('d-win').close(); start(); };
  $('b-change').onclick = () => { $('d-win').close(); stop(); };
  let sure = 0;
  $('b-new').onclick = e => {                             // two taps, so a game is not lost by accident
    if (sure || S.g.phase === 'over') { clearTimeout(sure); sure = 0; e.target.textContent = 'New game'; return stop(); }
    e.target.textContent = 'End this game?'; sure = setTimeout(() => { sure = 0; $('b-new').textContent = 'New game'; }, 3000);
  };
  $('b-sound').onclick = () => { S.sound = !S.sound; save(); $('b-sound').textContent = S.sound ? 'Sound on' : 'Sound off'; $('b-sound').setAttribute('aria-pressed', S.sound); snd.step(); };
  $('b-fast').onclick = () => { S.fast = !S.fast; save(); drawSpeed(); };
  $('b-rules').onclick = () => $('d-rules').showModal();
  $('b-credits').onclick = () => $('d-credits').showModal();
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'd-win' || e.target.closest('.x')) d.close(); }));
  $('board').onclick = e => { const h = e.target.closest('[data-slot]'); if (h && view === 'setup') openPick(h.dataset.slot); };
  $('board').onkeydown = e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target.closest('[data-slot],.pc.can'); if (!t) return;
    e.preventDefault(); if (t.dataset.slot) openPick(t.dataset.slot); else if (t.onclick) t.onclick();
  };
  $('credits').innerHTML = STARS.map(s => `<li>${esc(s.name)}: <a href="${esc(s.page)}">photo by ${esc(s.by)}</a>, ${s.licUrl ? `<a href="${esc(s.licUrl)}">${esc(s.lic)}</a>` : esc(s.lic)}</li>`).join('');

  function boot(hot) {
    let old = hot && hot.seats ? hot : null;
    if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* first visit */ }
    if (old && old.seats) S = Object.assign(fresh(), old);
    if (S.g) S.g.spent = S.g.spent || [];
    if (S.g && !S.g.dice) {                                // games saved before Rules 11 to 13
      S.g.owner = S.g.owner || {}; S.g.dice = [];
      for (const c of S.g.order) S.g.pieces[c] = S.g.pieces[c].map(p => (p === null ? p : L.settle(p)));
      if (S.g.phase === 'move' || S.g.phase === 'count') S.g.dice = [S.g.die]; else if (S.g.phase !== 'over') S.g.phase = 'roll';
    }
    route();
  }
  window.claude?.hot?.snapshot?.(() => S);
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
}
