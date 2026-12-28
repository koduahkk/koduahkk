import { countWords, nextSlot, preflight, spaceHook, zoned, SLOT } from './rules.js';

const $ = (id) => document.getElementById(id);
const MAX = 3000;
const LABEL = { scheduled: 'Scheduled', draft: 'Drafts', published: 'Published', failed: 'Needs attention' };
const NOTICE = {
  connected: 'LinkedIn is connected.',
  switched: 'Connected to a different LinkedIn account. Posts queued for the previous one are now drafts.',
  denied: 'LinkedIn sign-in was cancelled.',
  state: 'That sign-in link expired. Try connecting again.',
  signin: 'LinkedIn sign-in failed. Check the client ID, secret and redirect address, then try again.',
  setup: 'Add your LinkedIn client ID and secret first. The banner above says where.',
};
let state = { posts: [], account: null };
let view = new Date(); view.setDate(1);
let filter = 'scheduled';
let unfolded = false;
const blank = () => ({ id: null, text: '', kind: 'none', media: [], doc_title: '', visibility: 'PUBLIC', at: '' });
let post = blank();

/** Builds an element. Text always goes in as text, never as markup. */
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in n) n[k] = v; else n.setAttribute(k, v);
  }
  n.append(...kids.filter((x) => x != null && x !== false));
  return n;
}

async function call(method, path, body) {
  let res;
  try {
    res = await fetch(path, { method, headers: { 'X-Scheduler': '1', ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
  } catch { throw new Error('Could not reach the scheduler. Check your connection, and that the app is running.'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login') showLogin();
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

let toastTimer;
function toast(msg) {
  $('toast').textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 6000);
}
function ask(title, body, yes) {
  $('confirm-title').textContent = title; $('confirm-body').textContent = body; $('confirm-yes').textContent = yes;
  const d = $('confirm'); d.returnValue = 'no'; d.showModal();
  return new Promise((r) => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}

const when = (ms) => new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(ms);
const time = (ms) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(ms);
const pad = (n) => String(n).padStart(2, '0');
const toInput = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const size = (b) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(1)} MB`);
const ext = (n) => n.split('.').pop().toUpperCase().slice(0, 4);
const busyTimes = () => state.posts.filter((p) => p.id !== post.id && ['scheduled', 'publishing', 'published'].includes(p.status)).map((p) => p.published_at || p.scheduled_at);

/* ---------- Composer ---------- */

function keep() { try { localStorage.setItem('composer', JSON.stringify({ ...post, media: post.media.filter((m) => m.id) })); } catch { /* storage off */ } }

function changed() { keep(); drawMeter(); drawPreview(); drawChecks(); }

function drawComposer() {
  $('composer-title').textContent = post.id ? 'Edit post' : 'New post';
  $('reset').textContent = post.id ? 'Stop editing' : 'Clear';
  $('text').value = post.text; $('doc-title').value = post.doc_title; $('visibility').value = post.visibility; $('at').value = post.at;
  $('form-error').textContent = '';
  drawFiles(); drawSlot(); changed();
}

function drawSlot() {
  const s = nextSlot(busyTimes());
  $('slot').hidden = !s;
  if (!s) return;
  $('slot').textContent = `Use next free slot: ${when(s)}`;
  $('slot').onclick = () => { post.at = $('at').value = toInput(s); keep(); };
}

function drawMeter() {
  $('words').textContent = `${countWords(post.text)} words`;
  $('chars').textContent = `${post.text.length.toLocaleString()} / ${MAX.toLocaleString()} characters`;
  $('chars').className = post.text.length > MAX ? 'over' : '';
}

function drawChecks() {
  const checks = preflight(post.text, post.kind);
  $('checks').replaceChildren(...(checks.length ? checks : [{ ok: true, good: 'Checks appear as you write' }]).map((c) => {
    const icon = el('span', { 'aria-hidden': 'true' });
    icon.innerHTML = c.ok ? '<svg viewBox="0 0 18 18"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>'
      : '<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
    return el('li', { className: c.ok ? 'ok' : '' }, icon, el('span', {}, c.ok ? c.good : c.bad),
      !c.ok && c.fix && el('button', { type: 'button', textContent: 'Fix', onclick: () => { post.text = spaceHook(post.text); $('text').value = post.text; changed(); } }));
  }));
}

function drawPreview() {
  const a = state.account;
  const name = a?.name || 'Your name';
  const face = a?.picture ? el('img', { src: a.picture, alt: '', referrerPolicy: 'no-referrer' }) : el('i', {}, name.split(' ').map((w) => w[0]).join('').slice(0, 2));
  const body = el('div', { className: `body${unfolded ? '' : ' fold'}` });
  if (post.text) body.append(...post.text.split(/((?<![\p{L}\p{N}])#[\p{L}\p{N}_]+)/u).map((t, i) => (i % 2 ? el('span', { className: 'tag' }, t) : t)));
  else body.append(el('span', { className: 'empty' }, 'Your post will appear here.'));
  const more = el('button', { type: 'button', className: 'more', onclick: () => { unfolded = !unfolded; drawPreview(); } }, unfolded ? 'see less' : '…see more');
  const kids = [el('header', {}, face, el('div', {}, el('strong', {}, name), el('small', {}, post.visibility === 'PUBLIC' ? 'Now · Anyone' : 'Now · Connections only'))), body, more];

  const media = post.media.filter((m) => m.id);
  if (post.kind === 'images' && media.length) {
    const shown = media.slice(0, 5);
    kids.push(el('div', { className: `pics n${shown.length}` }, ...shown.map((m, i) => el('div', {}, el('img', { src: `/media/${m.id}`, alt: m.alt || '' }),
      i === 4 && media.length > 5 && el('b', {}, `+${media.length - 5}`)))));
  } else if (post.kind === 'document' && media.length) {
    const m = media[0];
    kids.push(el('div', { className: 'docbox' }, el('p', {}, post.doc_title || 'Untitled document'), el('div', {}, `${m.name}, ${size(m.size)}`)));
  }
  $('preview').replaceChildren(...kids);
  more.hidden = !unfolded && body.scrollHeight <= body.clientHeight + 2;
}

function drawFiles() {
  $('doc-field').hidden = post.kind !== 'document';
  $('files').replaceChildren(...post.media.map((m, i) => {
    const isImg = post.kind === 'images';
    const thumb = isImg && m.id ? el('img', { src: `/media/${m.id}`, alt: '' }) : el('span', { className: 'ext' }, ext(m.name));
    const move = (by) => { const [x] = post.media.splice(i, 1); post.media.splice(i + by, 0, x); drawFiles(); changed(); };
    let mid;
    if (!m.id) mid = m.bar ??= el('progress', { max: 1, value: 0, ariaLabel: `Uploading ${m.name}` });
    else if (isImg) mid = el('input', { id: `alt-${m.id}`, value: m.alt || '', maxLength: 4086, placeholder: 'Describe this image', ariaLabel: `Description of ${m.name}`, oninput: (e) => { m.alt = e.target.value; keep(); } });
    return el('li', {}, thumb, el('div', {}, mid, el('small', {}, `${m.name}, ${size(m.size)}`)), el('div', { className: 'tools' },
      isImg && i > 0 && el('button', { type: 'button', ariaLabel: `Move ${m.name} earlier`, onclick: () => move(-1) }, '↑'),
      isImg && i < post.media.length - 1 && el('button', { type: 'button', ariaLabel: `Move ${m.name} later`, onclick: () => move(1) }, '↓'),
      el('button', { type: 'button', ariaLabel: `Remove ${m.name}`, onclick: () => { m.xhr?.abort(); drop(m); } }, '✕')));
  }));
}

function drop(m) {
  post.media = post.media.filter((x) => x !== m);
  if (!post.media.length) post.kind = 'none';
  drawFiles(); changed();
}

/** Sends one piece with progress. XHR, because fetch cannot report upload progress. */
const sendPart = (m, url, blob, onBytes) => new Promise((ok, bad) => {
  const x = m.xhr = new XMLHttpRequest();
  x.open('PUT', url);
  x.setRequestHeader('X-Scheduler', '1');
  x.upload.onprogress = (e) => onBytes(e.loaded);
  x.onload = () => {
    if (x.status === 200) return ok();
    let r = {}; try { r = JSON.parse(x.responseText); } catch { /* not JSON */ }
    bad(new Error(r.error || `"${m.name}" could not be uploaded.`));
  };
  x.onerror = () => bad(new Error(`"${m.name}" could not be uploaded. Check your connection and add it again.`));
  x.onabort = () => bad(new Error(''));
  x.send(blob);
});

async function upload(target, m, file) {
  try {
    const { id } = await call('POST', '/api/media', { name: file.name, size: file.size });
    for (let at = 0, n = 0; at < file.size; at += state.part, n++) {
      if (!target.media.includes(m)) return;
      await sendPart(m, `/api/media/${id}/${n}`, file.slice(at, at + state.part), (b) => { if (m.bar) m.bar.value = (at + b) / file.size; });
    }
    Object.assign(m, await call('POST', `/api/media/${id}/done`), { xhr: undefined, bar: undefined });
    if (target === post) { drawFiles(); changed(); }
  } catch (e) {
    target.media = target.media.filter((y) => y !== m);
    if (!target.media.length) target.kind = 'none';
    if (target === post) { drawFiles(); changed(); if (e.message) $('form-error').textContent = e.message; }
  }
}

function addFiles(list) {
  const files = [...list];
  if (!files.length) return;
  const err = (t) => { $('form-error').textContent = t; };
  err('');
  const img = files.filter((f) => /\.(jpe?g|png|gif)$/i.test(f.name));
  const doc = files.filter((f) => /\.(pdf|pptx?|docx?)$/i.test(f.name));
  if (img.length + doc.length < files.length) return err('Use JPG, PNG or GIF for images, or PDF, PowerPoint or Word for documents.');
  if (img.length && doc.length) return err('A post can have images or a document, not both.');
  if (doc.length > 1) return err('LinkedIn allows one document per post.');
  const kind = doc.length ? 'document' : 'images';
  if (post.media.length && (post.kind !== kind || kind === 'document')) return err('Remove the current attachment first. A post can have images or one document.');
  if (post.media.length + img.length > 20) return err('LinkedIn allows up to 20 images in one post.');
  post.kind = kind;
  if (doc.length && !post.doc_title) post.doc_title = $('doc-title').value = doc[0].name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ');
  for (const f of files) {
    const m = { name: f.name, size: f.size, alt: '' };
    post.media.push(m); upload(post, m, f);
  }
  drawFiles(); changed();
}

let saving = false;
async function save(action) {
  if (saving) return;
  const err = (t) => { $('form-error').textContent = t; };
  err('');
  if (post.media.some((m) => !m.id)) return err('Wait for the upload to finish.');
  const at = post.at ? new Date(post.at).getTime() : null;
  if (action === 'schedule' && !at) { err('Pick a date and time.'); return $('at').focus(); }
  if (action === 'now' && !(await ask('Post this now?', state.practice ? 'Practice mode is on, so nothing will reach LinkedIn.' : `It goes live on ${state.account?.name || 'your'} LinkedIn profile straight away.`, 'Post now'))) return;
  saving = true;
  for (const b of ['schedule', 'now', 'draft']) $(b).disabled = true;
  try {
    const body = { text: post.text, kind: post.kind, media: post.media.map((m) => ({ id: m.id, alt: m.alt })), doc_title: post.doc_title, visibility: post.visibility, scheduled_at: at, action };
    await call(post.id ? 'PUT' : 'POST', post.id ? `/api/posts/${post.id}` : '/api/posts', body);
    post = blank(); unfolded = false;
    await refresh();
    drawComposer();
    filter = action === 'draft' ? 'draft' : 'scheduled';
    toast({ draft: 'Draft saved.', schedule: `Scheduled for ${when(at)}.`, now: 'Sending your post…' }[action]);
    if (action !== 'draft') { view = new Date(at && action === 'schedule' ? at : Date.now()); view.setDate(1); show('plan'); }
    if (action === 'now') setTimeout(refresh, 1500);
  } catch (e) { err(e.message); } finally {
    saving = false;
    for (const b of ['schedule', 'now', 'draft']) $(b).disabled = false;
  }
}

async function load(p, copy = false) {
  if (!post.id && (post.text.trim() || post.media.length) && !(await ask('Replace what you are writing?', 'The unsaved post in the composer will be lost.', 'Replace it'))) return;
  post = { id: copy ? null : p.id, text: p.text, kind: p.kind, media: p.media.map((m) => ({ ...m })), doc_title: p.doc_title, visibility: p.visibility, at: !copy && p.scheduled_at > Date.now() ? toInput(p.scheduled_at) : '' };
  drawComposer(); show('write'); $('text').focus();
}

/* ---------- Planner ---------- */

const bucket = (p) => (p.status === 'publishing' ? 'scheduled' : p.status);
const stamp = (p) => p.published_at || p.scheduled_at || p.updated_at;
const title = (p) => p.text.trim().split('\n')[0] || p.doc_title || 'Untitled post';

function drawPlan() {
  $('month').textContent = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(view);
  const cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => el('b', {}, d));
  const y = view.getFullYear(), m = view.getMonth();
  const lead = (view.getDay() + 6) % 7;
  const total = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  const today = new Date().toDateString();
  for (let i = 0; i < total; i++) {
    const d = new Date(y, m, 1 - lead + i);
    const key = d.toDateString();
    const past = d < new Date(new Date().setHours(0, 0, 0, 0));
    const posts = state.posts.filter((p) => p.status !== 'draft' && new Date(stamp(p)).toDateString() === key).sort((a, b) => stamp(a) - stamp(b));
    const start = async () => {
      let at = zoned(d.getFullYear(), d.getMonth() + 1, d.getDate(), SLOT.hour, SLOT.tz);
      if (at < Date.now()) at = Date.now() + 15 * 60_000;
      post.at = toInput(at); drawComposer(); show('write'); $('text').focus();
    };
    cells.push(el('div', { className: `day${d.getMonth() === m ? '' : ' out'}${key === today ? ' today' : ''}` },
      el('button', { className: 'num', disabled: past, ariaLabel: `${past ? '' : 'Write a post for '}${d.toLocaleDateString()}`, onclick: start }, String(d.getDate())),
      ...posts.map((p) => el('button', { className: `chip ${p.status}`, title: title(p), ariaLabel: `${time(stamp(p))}, ${p.status}: ${title(p)}`, onclick: () => { filter = bucket(p); drawPlan(); $(`post-${p.id}`)?.scrollIntoView({ block: 'center' }); } }, `${time(stamp(p))} ${title(p)}`))));
  }
  $('grid').replaceChildren(...cells);

  $('filters').replaceChildren(...Object.keys(LABEL).map((k) => el('button', { 'aria-pressed': String(k === filter), onclick: () => { filter = k; drawPlan(); } },
    `${LABEL[k]} ${state.posts.filter((p) => bucket(p) === k).length}`)));
  const rows = state.posts.filter((p) => bucket(p) === filter).sort((a, b) => (filter === 'scheduled' ? 1 : -1) * (stamp(a) - stamp(b)));
  const none = { scheduled: 'Nothing scheduled yet. Pick a day above to write a post.', draft: 'No drafts.', published: 'Posts appear here once they go out.', failed: 'Nothing needs attention.' };
  $('list').replaceChildren(...(rows.length ? rows.map(row) : [el('li', { className: 'none' }, none[filter])]));
}

function row(p) {
  const busy = p.status === 'publishing';
  const label = { draft: 'Last edited', published: p.practice ? 'Practice run' : 'Published', scheduled: 'Scheduled', publishing: 'Sending now', failed: 'Not sent' }[p.status];
  const media = p.kind === 'images' ? `${p.media.length} image${p.media.length > 1 ? 's' : ''}` : p.kind === 'document' ? 'Document' : 'Text only';
  const del = async () => {
    const live = p.status === 'published' && !p.practice;
    if (!(await ask('Delete this post?', live ? 'This removes it from the scheduler only. It stays on LinkedIn.' : title(p), 'Delete'))) return;
    try { await call('DELETE', `/api/posts/${p.id}`); if (post.id === p.id) { post = blank(); drawComposer(); } toast('Post deleted.'); } catch (e) { toast(e.message); }
    refresh();
  };
  return el('li', { id: `post-${p.id}` },
    el('time', {}, when(p.status === 'draft' ? p.updated_at : stamp(p)), el('small', {}, label)),
    el('div', {}, el('p', { className: 't' }, title(p)), el('p', { className: 'meta' }, `${media}, ${countWords(p.text)} words${p.visibility === 'CONNECTIONS' ? ', connections only' : ''}`), p.error && el('p', { className: 'error' }, p.error)),
    el('div', { className: 'actions' },
      p.urn && el('a', { href: `https://www.linkedin.com/feed/update/${encodeURIComponent(p.urn)}/`, target: '_blank', rel: 'noopener' }, 'View on LinkedIn'),
      !busy && p.status !== 'published' && el('button', { onclick: () => load(p) }, p.status === 'failed' ? 'Fix and retry' : 'Edit'),
      el('button', { onclick: () => load(p, true) }, 'Copy'),
      !busy && el('button', { onclick: del }, 'Delete')));
}

/* ---------- Shell ---------- */

function show(v) {
  for (const [id, tab] of [['write', 'tab-write'], ['plan', 'tab-plan']]) {
    $(id).hidden = id !== v;
    if (id === v) $(tab).setAttribute('aria-current', 'page'); else $(tab).removeAttribute('aria-current');
  }
  if (v === 'plan') drawPlan(); else { drawSlot(); drawPreview(); }
  scrollTo(0, 0);
}

function showLogin() { for (const id of ['bar', 'write', 'plan', 'banner']) $(id).hidden = true; $('login').hidden = false; $('password').focus(); }

function drawShell() {
  const a = state.account;
  const days = a ? Math.floor((a.expires_at - Date.now()) / 864e5) : 0;
  const act = $('account');
  act.replaceChildren();
  if (a) {
    if (a.picture) act.append(el('img', { src: a.picture, alt: '', referrerPolicy: 'no-referrer' }));
    act.append(el('span', {}, a.name));
    if (days < 10) act.append(el('a', { href: '/auth/linkedin', className: 'again' }, 'Reconnect'));
    act.append(el('button', { onclick: async () => {
      if (!(await ask('Disconnect LinkedIn?', 'Scheduled posts will not go out until you connect again.', 'Disconnect'))) return;
      try { await call('POST', '/api/disconnect'); } catch (e) { toast(e.message); }
      refresh();
    } }, 'Disconnect'));
  } else if (!state.practice) act.append(el('a', { href: '/auth/linkedin' }, 'Connect LinkedIn'));
  if (state.hasPassword) act.append(el('button', { onclick: async () => { await call('POST', '/api/logout'); showLogin(); } }, 'Sign out'));

  const late = a && state.posts.some((p) => p.status === 'scheduled' && p.scheduled_at > a.expires_at);
  const b = $('banner');
  b.replaceChildren();
  if (state.practice) b.append('Practice mode: posts run through the schedule, but nothing is sent to LinkedIn.');
  else if (!state.configured) b.append(`To connect LinkedIn, create an app at linkedin.com/developers and put its client ID and secret in ${state.hosted ? 'your Vercel project settings, then redeploy' : '.env, then restart'}. Redirect address: `, el('code', {}, state.callback));
  else if (a && days < 0) b.append('Your LinkedIn sign-in has expired. Reconnect so scheduled posts can go out.');
  else if (a && (days < 10 || late)) b.append(`Your LinkedIn sign-in expires on ${when(a.expires_at)}. ${late ? 'Some posts are scheduled after that. ' : ''}Reconnect before then.`);
  const clock = {
    missing: 'Scheduled posts will not go out on time yet: connect Upstash QStash to this Vercel project, then redeploy. ',
    stale: 'The timer is not checking in, so scheduled posts may be late. Check QStash in your Vercel project. ',
  }[state.timer];
  if (clock) b.prepend(clock);
  b.hidden = !b.childNodes.length;
}

async function refresh() {
  const next = await call('GET', '/api/state').catch((e) => {
    if ($('login').hidden && $('bar').hidden) { $('banner').textContent = e.message; $('banner').hidden = false; } else if ($('login').hidden) toast(e.message);
    return null;
  });
  if (!next) return false;
  if (JSON.stringify(next) === JSON.stringify(state)) return true;
  state = next;
  drawShell(); drawSlot();
  if (!$('plan').hidden) drawPlan();
  return true;
}

async function boot() {
  if (!(await refresh())) return;
  $('login').hidden = true; $('bar').hidden = false;
  try { post = { ...blank(), ...JSON.parse(localStorage.getItem('composer') || '{}') }; } catch { /* keep blank */ }
  if (post.id && !state.posts.some((p) => p.id === post.id && p.status !== 'published')) post.id = null;
  if (!post.media.length) post.kind = 'none';
  $('zone').textContent = `(${Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ')})`;
  show('write'); drawComposer();
  const n = new URLSearchParams(location.search).get('notice');
  if (NOTICE[n]) toast(NOTICE[n]);
  if (n) history.replaceState(null, '', '/');
}

$('tab-write').onclick = () => show('write');
$('tab-plan').onclick = () => show('plan');
$('text').oninput = (e) => { post.text = e.target.value; changed(); };
$('doc-title').oninput = (e) => { post.doc_title = e.target.value; changed(); };
$('visibility').onchange = (e) => { post.visibility = e.target.value; changed(); };
$('at').onchange = (e) => { post.at = e.target.value; keep(); };
$('add-images').onclick = () => $('file-images').click();
$('add-doc').onclick = () => $('file-doc').click();
for (const id of ['file-images', 'file-doc']) $(id).onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
$('reset').onclick = async () => {
  if ((post.text.trim() || post.media.length) && !(await ask(post.id ? 'Stop editing?' : 'Clear this post?', post.id ? 'Your changes will not be saved.' : 'The text and files will be removed.', post.id ? 'Stop editing' : 'Clear'))) return;
  post = blank(); drawComposer();
};
$('composer').onsubmit = (e) => { e.preventDefault(); save('schedule'); };
$('now').onclick = () => save('now');
$('draft').onclick = () => save('draft');
$('text').onpaste = (e) => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } };
const composer = $('composer');
composer.ondragover = (e) => { e.preventDefault(); $('drop').classList.add('over'); };
composer.ondragleave = () => $('drop').classList.remove('over');
composer.ondrop = (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); $('drop').classList.remove('over'); addFiles(e.dataTransfer.files); };
$('prev').onclick = () => { view.setMonth(view.getMonth() - 1); drawPlan(); };
$('next').onclick = () => { view.setMonth(view.getMonth() + 1); drawPlan(); };
$('today').onclick = () => { view = new Date(); view.setDate(1); drawPlan(); };
$('login').onsubmit = async (e) => {
  e.preventDefault(); $('login-error').textContent = '';
  try { await call('POST', '/api/login', { password: $('password').value }); $('password').value = ''; state = { posts: [], account: null }; await boot(); } catch (x) { $('login-error').textContent = x.message; }
};
addEventListener('beforeunload', (e) => { if (post.media.some((m) => !m.id)) e.preventDefault(); });
// Quick checks only while something is about to go out: each one wakes a hosted database.
let checked = Date.now();
setInterval(() => {
  const soon = state.posts.some((p) => p.status === 'publishing' || (p.status === 'scheduled' && Math.abs(p.scheduled_at - Date.now()) < 120_000));
  if (document.hidden || !$('login').hidden || $('bar').hidden || Date.now() - checked < (soon ? 4000 : 60_000)) return;
  checked = Date.now(); refresh();
}, 2000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - checked > 10_000) checked = 0; });
boot();
