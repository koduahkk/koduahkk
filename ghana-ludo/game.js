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

  /* ---------- saved state ---------- */
  const fresh = () => ({
    n: 2, first: 'red', sound: true, fast: false, fierce: false, own: [],
    seats: { red: { name: 'Kofi', cpu: false }, yellow: { name: 'Ama', cpu: true }, green: { name: 'Akosua', cpu: true }, blue: { name: 'Kwame', cpu: true } },
    pics: Object.assign({}, DEFAULT_PICS), g: null, log: []
  });
  let S = fresh(), epoch = 0, busy = false, picked = null, slot = 'green', filter = 'All';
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
    const edit = !S.g;
    const act = (id, label) => edit ? ` class="house edit" data-slot="${id}" tabindex="0" role="button" aria-label="Change ${esc(label)}"` : ' class="house"';
    for (const c of L.COLOURS) {
      const [x, y] = CORNER[c], p = star(S.pics[c]);
      s += `<g${act(c, p.name)}><rect x="${x}" y="${y}" width="6" height="6" fill="${HEX[c]}" stroke="#1a1a1a" stroke-width=".06"/>`
        + `<svg x="${x + .75}" y="${y + .75}" width="4.5" height="4.35"><image href="${esc(p.src)}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"/></svg>`
        + `<rect x="${x + .75}" y="${y + .75}" width="4.5" height="4.35" fill="none" stroke="#fff" stroke-width=".09"/>`
        + `<text x="${x + 3}" y="${y + 5.68}" text-anchor="middle" font-size=".46" fill="${c === 'yellow' ? '#231510' : '#fff'}"${p.name.length > 15 ? ' textLength="4.1" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(p.name)}</text>`
        + `<rect class="foc" x="${x + .15}" y="${y + .15}" width="5.7" height="5.7" fill="none" stroke="#111" stroke-width=".3"/></g>`;
    }
    const ctr = star(S.pics.centre);
    s += `<g${act('centre', ctr.name)}><path d="M6 6h3l-1.5 1.5z" fill="${HEX.blue}"/><path d="M9 6v3l-1.5-1.5z" fill="${HEX.red}"/><path d="M6 9h3l-1.5-1.5z" fill="${HEX.yellow}"/><path d="M6 6v3l1.5-1.5z" fill="${HEX.green}"/>`
      + `<svg x="6.55" y="6.55" width="1.9" height="1.9"><image href="${esc(ctr.src)}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice"/></svg><path d="M6 6h3v3h-3zM6.55 6.55h1.9v1.9h-1.9z" fill="none" stroke="#1a1a1a" stroke-width=".06"/>`
      + [['#fff', 7.5, 6.4, 0], ['#fff', 8.6, 7.5, 90], ['#231510', 7.5, 8.87, 0], ['#fff', 6.4, 7.5, -90]].map(([f, x, y, a]) => `<text x="${x}" y="${y}" transform="rotate(${a} ${x} ${y})" text-anchor="middle" font-size=".36" fill="${f}">HOME</text>`).join('')
      + '<rect class="foc" x="6.1" y="6.1" width="2.8" height="2.8" fill="none" stroke="#111" stroke-width=".25"/></g><g id="pcs"></g><g id="dests"></g>';
    $('board').innerHTML = s;
    drawPieces();
  }
  function drawPieces() {
    $('pcs').innerHTML = (S.g ? S.g.order : line()).map(c => [0, 1, 2, 3].map(i =>
      `<g class="pc" id="p-${c}-${i}" data-c="${c}" data-i="${i}"><g class="halo"><circle r=".6" fill="#111"/><circle r=".53" fill="#fff"/></g>`
      + `<circle cy=".09" r=".42" fill="#0007"/><circle r=".42" fill="${DARK[c]}"/><circle cy="-.05" r=".38" fill="${HEX[c]}" stroke="#fff" stroke-width=".05"/><path d="M-.25-.2A.32.32 0 0 1 .1-.35" stroke="#fffb" stroke-width=".07" fill="none" stroke-linecap="round"/>`
      + `<text y=".13" text-anchor="middle" font-size=".46" fill="${c === 'yellow' ? '#231510' : '#fff'}">${i + 1}</text></g>`).join('')).join('');
    layout();
  }
  const seat = (c, i) => [CORNER[c][0] + (i % 2 ? 5.35 : .65), CORNER[c][1] + (i > 1 ? 5.35 : .65)];
  function centreOf(c, p, i) {
    if (p === null) return seat(c, i);
    if (p >= L.HOME) { const k = 6.45 + i * .7; return { green: [6.27, k], blue: [k, 6.27], red: [8.73, k], yellow: [k, 8.73] }[c]; }
    return L.cellKey(c, p).split(',').map(n => +n + .5);
  }
  const put = (c, i, x, y, k = 1) => { const e = $(`p-${c}-${i}`); if (e) e.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
  function layout() {
    const g = S.g || { order: line(), pieces: {} }, pile = {}, els = [];
    for (const c of g.order) (g.pieces[c] || [null, null, null, null]).forEach((p, i) => {
      let [x, y] = centreOf(c, p, i), up = 0;
      if (p !== null && p < L.HOME) { const k = L.cellKey(c, p); up = pile[k] = (pile[k] || 0) + 1; y += .12 - (up - 1) * .24; x += (up - 1) * .05; }
      put(c, i, x, y, p === L.HOME ? .6 : 1);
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
    $('frames').innerHTML = ['green', 'blue', 'centre', 'yellow', 'red'].map(c => `<button type="button" data-slot="${c}" data-c="${c === 'centre' ? 'none' : c}"${c === 'centre' ? ' style="background:#231510"' : ''} aria-label="Change ${esc(star(S.pics[c]).name)}"><img alt="" src="${esc(star(S.pics[c]).src)}"></button>`).join('');
  }
  function show() {
    const on = !!S.g;
    $('setup').hidden = on; $('play').hidden = !on; $('b-new').hidden = !on;
    $('b-sound').textContent = S.sound ? 'Sound on' : 'Sound off'; $('b-sound').setAttribute('aria-pressed', S.sound);
    drawBoard(); if (on) drawPlay(); else drawSetup();
  }
  $('count').onclick = e => { const v = +e.target.dataset.v; if (v) { S.n = v; save(); drawSetup(); drawPieces(); } };
  $('colour').onclick = e => {
    const v = e.target.dataset.v; if (!v || v === S.first) return;
    [S.seats[v], S.seats[S.first]] = [S.seats[S.first], S.seats[v]];    // player 1 keeps their name
    S.first = v; save(); drawSetup(); drawPieces();
  };
  $('seats').oninput = e => { S.seats[e.target.id.slice(5)].name = e.target.value; save(); };
  $('seats').onclick = e => { const c = e.target.dataset.cpu; if (c) { S.seats[c].cpu = !S.seats[c].cpu; save(); drawSetup(); document.querySelector(`[data-cpu=${c}]`).focus(); } };
  $('style').onclick = e => { const v = e.target.dataset.v; if (v) { S.fierce = v === 'fierce'; save(); drawSetup(); } };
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
  const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const face = n => { $('die').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n || 6].includes(i) ? 'on' : ''}"></i>`).join(''); };
  const throwDie = () => { const b = new Uint8Array(1); do crypto.getRandomValues(b); while (b[0] >= 252); return b[0] % 6 + 1; };
  const say = t => { $('msg').textContent = t; };
  const note = t => { S.log.unshift(t); S.log.length = Math.min(S.log.length, 5); $('log').innerHTML = S.log.map(x => `<li>${esc(x)}</li>`).join(''); };
  const human = () => !S.seats[L.current(S.g)].cpu;

  function drawPlay() {
    const g = S.g, c = L.current(g);
    $('turn').dataset.c = c; $('who').textContent = who(c) + (S.seats[c].cpu ? ' (computer)' : '');
    $('scores').innerHTML = g.order.map(k => {
      const home = g.pieces[k].filter(p => p === L.HOME).length, out = g.pieces[k].filter(L.inPlay).length;
      return `<div class="score${k === c ? ' now' : ''}" data-c="${k}"><b>${esc(who(k))}</b><span>${home} of 4 home, ${out} out</span></div>`;
    }).join('');
    $('log').innerHTML = S.log.map(x => `<li>${esc(x)}</li>`).join('');
    const ready = human() && !busy && (g.phase === 'roll' || g.phase === 'extra');
    $('die').disabled = !ready; $('die').classList.toggle('ready', ready);
    face(g.die); drawSpeed();
  }
  const drawSpeed = () => { $('speed-box').hidden = !S.g.order.some(c => S.seats[c].cpu); $('b-fast').textContent = S.fast ? 'Computer turns: fast' : 'Computer turns: normal speed'; $('b-fast').setAttribute('aria-pressed', S.fast); };
  function clearMoves() {
    picked = null; $('choices').innerHTML = ''; $('dests').innerHTML = '';
    document.querySelectorAll('.pc.can').forEach(e => { e.classList.remove('can'); e.removeAttribute('tabindex'); e.removeAttribute('role'); e.removeAttribute('aria-label'); });
  }
  const victim = (c, m) => { const k = L.cellKey(c, m.to), o = L.occupancy(S.g)[k]; return o ? who(o.colour) : ''; };
  function label(c, m) {
    const p = `Piece ${m.piece + 1}: `;
    if (m.kind === 'enter') return p + (m.kicks ? `come out and kick ${victim(c, m)}` : 'come out');
    const way = m.kind === 'back' ? `back ${S.g.die}` : `forward ${S.g.die}`;
    if (m.cut) return p + `${way}, cut across, kick ${victim(c, m)}` + (m.kind === 'forward' && m.to < m.from ? ' (then one more lap)' : '');
    return p + way + (m.kicks ? `, kick ${victim(c, m)}` : m.to === L.HOME ? ', home!' : '');
  }

  function offer(moves) {
    const g = S.g, c = L.current(g), skip = L.canSkip(moves);
    const mine = () => moves.filter(m => picked === null || same(m.piece, picked));
    const same = (a, b) => g.pieces[c][a] === g.pieces[c][b] && (g.pieces[c][a] !== null);
    const pick = m => { clearMoves(); busy = true; play(m, epoch); };
    const rings = () => {
      $('dests').innerHTML = mine().map(m => {
        const [x, y] = centreOf(c, m.to, m.piece);
        return `<circle class="dest" data-m="${moves.indexOf(m)}" cx="${x}" cy="${y}" r=".47" fill="${m.kicks ? '#fff3' : HEX[c] + '55'}"${m.kicks || picked !== null ? '' : ' pointer-events="none"'} stroke="${m.kicks ? '#e00000' : '#111'}" stroke-width=".11" stroke-dasharray=".22 .14"/>`;
      }).join('');
    };
    say(skip ? `${TWI[g.die]}! You rolled ${g.die}. Kick, or leave it?` : `${TWI[g.die]}! You rolled ${g.die}. Choose a piece.`);
    $('choices').innerHTML = moves.map((m, i) => `<button type="button" data-m="${i}" class="${m.kicks ? 'kick' : ''}">${esc(label(c, m))}</button>`).join('')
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
        if (busy || g.phase !== 'move' || !e.classList.contains('can')) return;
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
  }

  async function play(m, ep) {
    const g = S.g, c = L.current(g), name = who(c), hit = victim(c, m), die = g.die;
    const res = L.applyMove(g, m); save();
    $('die').disabled = true;
    const at = p => { const [x, y] = centreOf(c, p, m.piece); put(c, m.piece, x, y, 1.12); };
    const el = $(`p-${c}-${m.piece}`); $('pcs').append(el);
    const walk = async (to, dir) => { for (let p = m.from + dir; ; p += dir) { at(p); snd.step(); await wait(150); if (ep !== epoch || p === to) return; } };
    if (m.kind === 'enter') { el.classList.add('fly'); at(0); await wait(420); }
    else await walk(m.cut ? m.via : m.to, m.kind === 'back' ? -1 : 1);
    if (ep !== epoch) return;
    if (m.cut) { el.classList.add('fly'); at(m.to); await wait(480); if (ep !== epoch) return; }
    if (res.kicked) { snd.slam(); $(`p-${res.kicked.colour}-${res.kicked.piece}`).classList.add('fly'); }
    else if (res.home) snd.home(); else snd.step();
    layout(); await wait(res.kicked ? 560 : 160);
    if (ep !== epoch) return;
    document.querySelectorAll('.fly').forEach(e => e.classList.remove('fly'));
    const n = g.pieces[c].filter(p => p === L.HOME).length;
    note(res.kicked ? `Kɔ fie! ${name} ${m.cut ? 'cuts across and kicks' : m.kind === 'back' ? 'back-kicks' : 'kicks'} ${hit} to the house.`
      : res.home ? `${name} brings a piece home. ${n} of 4.`
      : m.kind === 'enter' ? `Akwaaba! ${name} brings a piece out${res.tower ? ' and has a tower' : ''}.`
      : res.tower ? `${name} rolls ${die} and builds a tower.` : `${name} rolls ${die}.`);
    if (res.won) { busy = false; save(); drawPlay(); return win(); }
    save(); next();
  }

  async function rollNow(ep) {
    const g = S.g, c = L.current(g); if (busy || (g.phase !== 'roll' && g.phase !== 'extra')) return;
    busy = true; clearMoves(); $('die').disabled = true; $('die').classList.remove('ready'); $('die').classList.add('roll'); snd.roll();
    for (let i = 0; i < 6; i++) { face(1 + (i * 5 + 2) % 6); await wait(85); if (ep !== epoch) return $('die').classList.remove('roll'); }
    const n = throwDie(), moves = L.roll(g, n); $('die').classList.remove('roll'); face(n); save();
    if (!moves.length) {
      const none = g.pieces[c].every(p => !L.inPlay(p));
      note(`${who(c)} rolls ${n}. ${none ? 'Wasted: only a six counts.' : 'No move.'}`);
      say(`${TWI[n]}! ${n}. ` + (none ? 'Only a six brings a piece out.' : 'No piece can move.'));
      await wait(human() || S.seats[c].cpu === false ? 1100 : 800); if (ep !== epoch) return;
      busy = false; save(); return next();
    }
    decide(moves, ep);
  }
  async function decide(moves, ep) {
    const c = L.current(S.g);
    if (S.seats[c].cpu) {
      busy = true; say(`${TWI[S.g.die]}! Rolled ${S.g.die}.`); await wait(500); if (ep !== epoch) return;
      const m = L.chooseMove(S.g, S.fierce); if (m) return play(m, ep);
      L.skipMove(S.g); note(`${who(c)} left the kick.`); save(); return next();
    }
    if (moves.length === 1 && !moves[0].optional) { busy = true; say(`${TWI[S.g.die]}! You rolled ${S.g.die}.`); await wait(450); if (ep === epoch) play(moves[0], ep); return; }
    busy = false; offer(moves);
  }
  async function next() {
    const ep = epoch, g = S.g; busy = false; clearMoves(); drawPlay(); layout();
    if (g.phase === 'over') return win();
    if (g.phase === 'move') return decide(L.legalMoves(g, L.current(g), g.die), ep);
    const extra = g.phase === 'extra';
    if (human()) {
      say(extra ? 'Six! You have earned another roll.' : 'Your turn. Tap the die.');
      if (extra) {
        $('choices').innerHTML = '<button type="button" data-x="1">Roll again</button><button type="button" data-x="0">Stop here</button>';
        $('choices').onclick = e => {
          const x = e.target.dataset.x; if (x === undefined || busy) return;
          if (x === '1') return rollNow(epoch);
          L.declineExtra(g); note(`${who(g.order[(g.turn + g.order.length - 1) % g.order.length])} leaves the extra roll.`); save(); next();
        };
      }
      return;
    }
    say(extra ? 'Six! Rolling again.' : 'Rolling.');
    await wait(550); if (ep === epoch) rollNow(ep);
  }
  function win() {
    const c = S.g.winner, p = star(S.pics[c]); snd.win(); say('All four pieces home!');
    $('d-win').dataset.c = c; $('win-pic').innerHTML = `<img alt="${esc(p.name)}" src="${esc(p.src)}">`;
    $('win-h').textContent = `Ayekoo, ${who(c)}!`; $('win-p').textContent = `All four pieces home for the ${c} house and ${p.name}.`;
    if (!$('d-win').open) $('d-win').showModal();
  }
  function start() { epoch++; busy = false; S.g = L.newGame(line()); S.log = []; save(); show(); next(); scrollTo(0, 0); }
  function stop() { epoch++; busy = false; clearMoves(); $('die').classList.remove('roll'); S.g = null; S.log = []; save(); show(); }

  $('die').onclick = () => rollNow(epoch);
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
  $('board').onclick = e => { const h = e.target.closest('[data-slot]'); if (h && !S.g) openPick(h.dataset.slot); };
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
    show(); if (S.g) next();
  }
  window.claude?.hot?.snapshot?.(() => S);
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
}
