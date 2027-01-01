/* Live voice in a room. The sound goes straight from phone to phone (WebRTC); the server only introduces them (link.js).
   Everybody in the room hears whoever has a mic on; a mic opens only when its owner taps it.
     line  {cid, sig(to, d), mic(state), ice()}: how to reach the others
     who(id)  {name, colour} of somebody in the room, or null */
function Voice(line, who) {
  'use strict';
  const $ = id => document.getElementById(id), el = $('talk'), FORGET = 9000, REST = 120000, LOUD = .015;
  const able = !!(window.RTCPeerConnection && navigator.mediaDevices?.getUserMedia);
  let on = false, roster = [], mic = 'none', track = null, asking = false, trouble = '', deaf = false, blocked = false, resting = 0, hidden = false, ears = null, own = 0;
  const peers = new Map();                                 // cid -> {pc, n, audio, out, box, queue, loud, gone, timer}

  /* ---------- the phones ---------- */
  const other = cid => roster.find(p => p.cid === cid), first = cid => line.cid < cid;       // of two phones, this one always calls
  function level() {                                       // a line to everybody, as soon as one of the two has a mic
    for (const p of roster) if (p.cid !== line.cid && !peers.has(p.cid) && first(p.cid) && (mic !== 'none' || p.mic !== 'none')) call(p.cid);
    for (const [cid, p] of peers) {
      if (other(cid)) { clearTimeout(p.gone); p.gone = 0; }
      else if (!p.gone) p.gone = setTimeout(() => hang(cid), FORGET);      // perhaps only the server lost them for a moment
    }
  }
  function hang(cid) { const p = peers.get(cid); if (!p) return; peers.delete(cid); clearTimeout(p.gone); clearTimeout(p.timer); clearTimeout(p.redo); p.pc.onicecandidate = p.pc.ontrack = p.pc.onconnectionstatechange = null; p.pc.close(); p.audio.srcObject = null; p.audio.remove(); }
  function phone(cid, n, ice) {
    hang(cid);
    const pc = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' }), audio = document.createElement('audio');
    audio.autoplay = true; audio.playsInline = true; audio.muted = deaf; document.body.append(audio);
    const p = { pc, n, audio, out: null, box: [], queue: [], loud: 0, gone: 0, timer: 0, redo: 0 }; peers.set(cid, p);
    pc.onicecandidate = e => {                             // sent in small parcels, not one by one
      if (e.candidate) p.box.push(e.candidate.toJSON()); if (p.timer) return;
      p.timer = setTimeout(() => { p.timer = 0; if (p.box.length && peers.get(cid) === p) line.sig(cid, { n, ice: p.box.splice(0) }); }, 120);
    };
    pc.ontrack = e => { audio.srcObject = e.streams[0] || new MediaStream([e.track]); hear(p); };
    pc.onconnectionstatechange = () => {
      clearTimeout(p.redo); const s = pc.connectionState;
      if (s === 'failed' || s === 'disconnected') p.redo = setTimeout(() => { if (peers.get(cid) === p && other(cid)) { if (first(cid)) call(cid); else line.sig(cid, { redo: 1 }); } }, s === 'failed' ? 800 : 5000);
    };
    return p;
  }
  const hear = p => { const a = p.audio.play(); if (a) a.then(() => { blocked = false; }, e => { if (e.name === 'NotAllowedError') { blocked = true; paint(); } }); };
  const limit = async s => { try { const q = s.getParameters(); if (q.encodings?.length) { q.encodings[0].maxBitrate = 32000; await s.setParameters(q); } } catch (e) { /* an older browser chooses for itself */ } };
  let calls = 0; const calling = new Set();
  async function call(cid) {
    if (calling.has(cid)) return; calling.add(cid);
    try {
      const ice = await line.ice(); if (!on || !other(cid)) return;
      const p = phone(cid, `${Date.now()}-${++calls}`, ice);
      p.out = p.pc.addTransceiver('audio', { direction: 'sendrecv', streams: [new MediaStream()] }).sender; await p.out.replaceTrack(live());
      await p.pc.setLocalDescription(await p.pc.createOffer()); if (peers.get(cid) === p) line.sig(cid, { n: p.n, sdp: p.pc.localDescription.toJSON() });
    } catch (e) { hang(cid); } finally { calling.delete(cid); }
  }
  let post = Promise.resolve();                            // one letter after the other, or an answer could overtake its question
  const letter = (from, d) => { post = post.then(() => read(from, d)).catch(() => {}); };
  async function read(from, d) {
    if (!on || !able || !d || typeof d !== 'object' || from === line.cid) return;
    let p = peers.get(from);
    if (d.redo && first(from)) return void call(from);
    if (d.sdp?.type === 'offer' && !first(from)) {
      const ice = await line.ice(); if (!on) return; p = phone(from, d.n, ice); await p.pc.setRemoteDescription(d.sdp);
      const t = p.pc.getTransceivers()[0]; if (!t) return hang(from); t.direction = 'sendrecv'; p.out = t.sender; await p.out.replaceTrack(live());
      await p.pc.setLocalDescription(await p.pc.createAnswer()); line.sig(from, { n: p.n, sdp: p.pc.localDescription.toJSON() }); limit(p.out);
    }
    if (!p || p.n !== d.n) return;
    if (d.sdp?.type === 'answer' && first(from) && p.pc.signalingState === 'have-local-offer') { await p.pc.setRemoteDescription(d.sdp); limit(p.out); }
    if (Array.isArray(d.ice)) p.queue.push(...d.ice.slice(0, 40));
    if (p.pc.remoteDescription) for (const c of p.queue.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
  }

  /* ---------- this phone's mic ---------- */
  const live = () => (mic === 'on' && !hidden ? track : null);      // muted means that nothing at all is sent
  const connect = () => { if (track) track.enabled = !!live(); for (const p of peers.values()) if (p.out) p.out.replaceTrack(live()).catch(() => {}); };
  const mode = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) { /* not an iPhone */ } };
  function set(state) { if (state !== mic) { mic = state; line.mic(mic); } connect(); level(); paint(); }
  function release() { clearTimeout(resting); if (track) { track.onended = null; track.stop(); track = null; } if (ears) { ears.close().catch(() => {}); ears = null; } own = 0; mode('playback'); }
  async function tap() {
    if (asking || !on) return; trouble = '';
    if (mic === 'on') { clearTimeout(resting); resting = setTimeout(() => { if (mic === 'muted') { release(); set('none'); } }, REST); return set('muted'); }      // after a while the phone gets its mic back
    clearTimeout(resting); if (track) return set('on');
    asking = true; paint();
    try {
      mode('play-and-record');
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      asking = false; if (!on) return s.getTracks().forEach(t => t.stop());
      track = s.getAudioTracks()[0]; track.onended = () => { release(); trouble = 'Your mic stopped. Tap it to talk again.'; set('none'); };
      listen(s); set('on');
    } catch (e) {
      asking = false; release(); mic = 'none';
      trouble = e.name === 'NotAllowedError' ? 'Your browser is not allowing the mic. Allow it in the browser settings for this site, then tap again.' : e.name === 'NotFoundError' ? 'No mic was found on this device.' : 'The mic could not start. Close other apps that use it, then tap again.'; paint();
    }
  }
  function listen(s) {                                     // only to show that the mic hears something
    try {
      ears = new (window.AudioContext || window.webkitAudioContext)(); const a = ears.createAnalyser(); a.fftSize = 512; ears.createMediaStreamSource(s).connect(a); const buf = new Uint8Array(512), mine = ears;
      const look = () => { if (ears !== mine) return; a.getByteTimeDomainData(buf); let t = 0; for (const v of buf) t += ((v - 128) / 128) ** 2; own = Math.sqrt(t / 512); setTimeout(look, 120); }; look();
    } catch (e) { ears = null; }
  }
  /* A mic must not go on listening while its owner looks at something else. */
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (!on) return; if (mic === 'on') { line.mic(hidden ? 'muted' : 'on'); connect(); } paint(); });

  /* ---------- what people see ---------- */
  const ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4z" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path class="slash" d="M3 3l18 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  el.innerHTML = `<button type="button" id="mic">${ICON}<b></b></button><p role="status"></p><button type="button" id="ears"></button>`;
  const write = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const and = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]);
  function paint() {
    el.hidden = !on; if (!on) return;
    const home = $('play').hidden ? $('ticket') : $('turn'); if (el.previousElementSibling !== home) home.after(el);
    const now = Date.now(), talk = new Set(), names = [], ready = [];
    if (live() && own > LOUD) { const me = other(line.cid); if (me) talk.add(me.id); }
    for (const q of roster) {
      if (q.cid === line.cid || q.mic !== 'on') continue; const p = peers.get(q.cid), man = who(q.id); if (!man) continue;
      ready.push(man.name); if (p && now - p.loud < 600) { talk.add(q.id); names.push(man.name); }
    }
    const b = $('mic'); b.disabled = !able || asking; b.setAttribute('aria-pressed', mic === 'on'); b.classList.toggle('loud', !!live() && own > LOUD);
    write(b.querySelector('b'), asking ? 'Starting…' : mic === 'on' ? 'Mic is on' : mic === 'muted' ? 'Mic is off' : 'Talk');
    write(el.querySelector('p'), !able ? 'This browser cannot do voice. Try Chrome or Safari.' : trouble ? trouble : blocked && ready.length ? `Tap here to hear ${and(ready)}.` : deaf && ready.length ? 'You have switched the voices off.'
      : names.length ? `${and(names)} ${names.length > 1 ? 'are' : 'is'} talking` : mic === 'on' ? 'Everybody in this room can hear you.' : ready.length ? `${and(ready)} can talk to you. Tap to answer.` : 'Tap to talk to the others.');
    const s = $('ears'); s.hidden = !ready.length && !deaf; write(s, deaf ? 'Voices off' : 'Voices on'); s.setAttribute('aria-pressed', !deaf);
    for (const c of document.querySelectorAll('#scores [data-c],#on-seats [data-c]')) c.classList.toggle('talks', [...talk].some(id => who(id)?.colour === c.dataset.c));
  }
  $('mic').onclick = tap;
  $('ears').onclick = () => { deaf = !deaf; for (const p of peers.values()) p.audio.muted = deaf; paint(); };
  addEventListener('pointerup', () => { if (blocked) for (const p of peers.values()) if (p.audio.srcObject) hear(p); }, { passive: true });
  setInterval(() => {                                      // looked at often, or a short word is missed
    for (const p of peers.values()) { const s = p.pc.getReceivers()[0]?.getSynchronizationSources?.()[0], now = Date.now(); if (s && s.audioLevel > LOUD && Math.max(s.timestamp, performance.timeOrigin + s.timestamp > now + 6e4 ? 0 : performance.timeOrigin + s.timestamp) > now - 1500) p.loud = now; }
  }, 50);
  setInterval(() => { if (on) paint(); }, 200);

  return {
    start() { on = true; trouble = ''; paint(); },
    stop() { on = false; for (const c of [...peers.keys()]) hang(c); release(); mic = 'none'; roster = []; deaf = blocked = false; paint(); },
    roster(r) { roster = Array.isArray(r) ? r.filter(p => p && typeof p.cid === 'string' && typeof p.id === 'string').slice(0, 12) : []; if (on && able) level(); },
    letter
  };
}
