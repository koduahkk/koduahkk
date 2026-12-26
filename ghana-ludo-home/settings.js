/* The pieces both setup screens share: colours, players and the four rules that can be switched off. */
const Settings = (() => {
  'use strict';
  const NAME = { red: 'Red', yellow: 'Yellow', green: 'Green', blue: 'Blue' };
  const HEX = { red: '#cf2a1c', yellow: '#ffd31a', green: '#157a34', blue: '#1c6db8', w: '#fffdf6' };
  const DARK = { red: '#7d130a', yellow: '#a87a00', green: '#08451b', blue: '#0c3f70' };
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  /* Little drawings of each kick, on real squares of the board. */
  const sq = (x, y, f) => `<rect x="${x}" y="${y}" width="24" height="24" fill="${HEX[f]}" stroke="#1a1a1a" stroke-width="1.4"/>`;
  const pc = (x, y, c, ghost) => `<g transform="translate(${x + 12} ${y + 12})"${ghost ? ' opacity=".45"' : ''}><circle cy="2.6" r="9.4" fill="#0005"/><circle cy="1.4" r="9.4" fill="${DARK[c]}"/><circle r="9" fill="${HEX[c]}"/><circle r="5.6" fill="none" stroke="#fff" stroke-width="1.6"/></g>`;
  const arc = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#1a1a1a" stroke-width="3" stroke-linecap="round" marker-end="url(#kick)"/>`;
  const pow = (x, y) => `<path transform="translate(${x + 12} ${y + 12})" d="M0-17L4.5-9.5 13-11.500 10-3.500 17 2 9 5 9 14 1.500 9-6 15-6.500 6-16 4-9-2-13-10-4.500-9z" fill="#fff" stroke="#1a1a1a" stroke-width="1.4" stroke-linejoin="round"/>`;
  const DRAW = {
    home: sq(6, 10, 'w') + sq(6, 34, 'w') + sq(6, 58, 'w') + [30, 54, 78, 102].map(x => sq(x, 34, 'red')).join('') + pow(78, 34) + pc(6, 34, 'blue') + pc(78, 34, 'red') + arc('M20 32C34 8 66 6 84 27'),
    laborer: [6, 30, 54, 78, 102].map(x => sq(x, 58, 'w')).join('') + '<rect x="9" y="8" width="38" height="40" rx="8" fill="#a89a78"/><rect x="9" y="6" width="38" height="38" rx="8" fill="#fffdf5" stroke="#1a1a1a" stroke-width="1.4"/>' + [[19, 16], [37, 16], [28, 25], [19, 34], [37, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#1a1a1a"/>`).join('') + pc(48, 12, 'green') + pc(6, 58, 'yellow', 1) + pc(102, 58, 'yellow') + arc('M24 57C48 48 82 46 104 55'),
    back: [6, 30, 54, 78, 102].map(x => sq(x, 40, 'w')).join('') + pow(30, 40) + pc(102, 40, 'yellow') + pc(30, 40, 'green') + arc('M112 38C98 10 60 8 46 33') + '<path d="M38 78h52m-7-5l7 5-7 5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>',
    side: [10, 34, 58].map(y => sq(30, y, 'w') + sq(54, y, 'blue') + sq(78, y, 'w')).join('') + pow(78, 34) + pc(30, 34, 'red') + pc(78, 34, 'yellow') + arc('M43 32C52 12 74 12 85 27')
  };
  const RULES = [
    { id: 'home', c: 'yellow', name: 'Home kick', text: 'Walk into a rival’s middle lane and kick them right by their home.' },
    { id: 'laborer', c: 'red', name: 'Laborer', text: 'Kick someone’s last piece on the field and you count their rolls until they get a six.' },
    { id: 'back', c: 'blue', name: 'Back kick', text: 'Count backward to kick someone who already walked past you.' },
    { id: 'side', c: 'green', name: 'Side kick', text: 'Stop across from a rival and jump the empty middle to kick them, or do it straight out of your house with a six.' }
  ];
  const names = off => { const n = RULES.filter(r => off.includes(r.id)).map(r => r.name.toLowerCase()); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || ''; };
  const sum = off => (!off.length ? 'All four rules on' : off.length === 4 ? 'All four rules off' : `No ${names(off).replace(' and ', ' or ')}`);

  /* The rule cards. They stay in the page and only change, so a switch slides and keeps the keyboard's place. */
  function rules(el, off, { locked = false, changed = [] } = {}) {
    if (!el.firstChild) el.innerHTML = RULES.map(r => `<button type="button" class="rule" role="switch" data-rule="${r.id}" data-c="${r.c}"><svg viewBox="0 0 132 92" aria-hidden="true">${DRAW[r.id]}</svg><span class="rt"><b>${r.name}</b><i class="sw" aria-hidden="true"></i><em></em><span>${r.text}</span></span></button>`).join('');
    for (const b of el.children) {
      const on = !off.includes(b.dataset.rule), em = b.querySelector('em');
      b.setAttribute('aria-checked', on); b.disabled = locked; b.classList.toggle('new', changed.includes(b.dataset.rule));
      em.textContent = changed.includes(b.dataset.rule) ? (on ? 'Now on' : 'Now off') : on ? 'On' : 'Off';
    }
  }
  /* Four painted pieces to choose from. busy: colour -> who has it. */
  const colours = (list, mine, busy = {}, key) => list.map(c => `<button type="button" data-c="${c}" data-v="${c}"${key ? ` data-k="${key}-${c}"` : ''} aria-pressed="${c === mine}"${busy[c] ? ' disabled' : ''}><i></i>${NAME[c]}${busy[c] ? `<small>${esc(busy[c])}</small>` : ''}</button>`).join('');
  const photo = (s, attr, label) => (attr ? `<button type="button" class="ph" ${attr} aria-label="${esc(label)}: ${esc(s.name)}"><img alt="" src="${esc(s.src)}"><span>Change</span></button>` : `<span class="ph"><img alt="${esc(s.name)}" src="${esc(s.src)}"></span>`);

  if (typeof document !== 'undefined') document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><marker id="kick" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4.6" markerHeight="4.6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1a1a1a" stroke="#fff" stroke-width="1"/></marker></defs></svg>');
  return { RULES, rules, colours, photo, names, sum };
})();
