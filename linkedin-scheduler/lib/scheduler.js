import { sweepMedia } from './media.js';

const MIN = 60_000;
const BACKOFF = [1 * MIN, 5 * MIN, 15 * MIN];
const LATE = 60 * MIN;
const LEASE = 10 * MIN; // Longer than a hosted function may run (5 minutes)
const UNSURE = 'LinkedIn did not confirm this post, so it may already be live. Check your profile before you retry.';

export function createScheduler({ cfg, db, secrets, api, timer, log = console }) {
  /** Changes a post only while this attempt still owns it. */
  async function set(post, fields) {
    const keys = Object.keys(fields);
    return db.run(`UPDATE posts SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ? AND status = 'publishing' AND attempts = ?`,
      ...Object.values(fields), Date.now(), post.id, post.attempts);
  }
  const fail = (post, error) => set(post, { status: 'failed', step: '', error });

  /** Picks up posts whose sender died: resume what never reached LinkedIn, never guess about the rest. */
  async function recover() {
    // Posts queued as practice must not turn real when practice mode is switched off.
    if (!cfg.practice) await db.run("UPDATE posts SET status = 'draft', practice = 0 WHERE practice = 1 AND status IN ('scheduled', 'publishing')");
    for (const p of await db.all("SELECT id, step, attempts FROM posts WHERE status = 'publishing' AND updated_at < ?", Date.now() - LEASE)) {
      if (p.step === 'create') await fail(p, UNSURE);
      else if (p.attempts > BACKOFF.length) await fail(p, 'Sending stopped partway several times. Try smaller files.');
      else await set(p, { status: 'scheduled', step: '', next_try_at: Date.now() });
    }
  }

  async function publish(row) {
    const post = { ...row, media: JSON.parse(row.media) };
    let step = 'upload';
    try {
      if (cfg.practice) return await set(post, { status: 'published', step: '', practice: 1, published_at: Date.now(), urn: null });
      const acc = await db.get('SELECT * FROM account');
      let token;
      try { token = acc && secrets.decrypt(acc.token); } catch { /* the key changed */ }
      if (!token || acc.expires_at < Date.now()) return await fail(post, 'LinkedIn is not connected, or the sign-in expired. Reconnect, then retry.');
      const files = [];
      for (const m of post.media) files.push(await db.get('SELECT id, name, kind FROM media WHERE id = ? AND ready = 1', m.id));
      if (files.includes(undefined)) return await fail(post, 'An attached file is missing. Edit the post and add it again.');
      const urns = await api.uploadAll(token, acc.sub, files);
      if (!(await set(post, { step: 'create' }))) return; // Another run took over
      step = 'create';
      const urn = await api.createPost(token, acc.sub, post, urns);
      await set(post, { status: 'published', step: '', practice: 0, published_at: Date.now(), urn });
    } catch (e) {
      log.error(`Post ${post.id} failed at ${step}: ${e.message}`);
      // A timeout or server error while creating could mean the post went live: retrying might double-post.
      if (step === 'create' && e.retryable && e.status !== 429) return fail(post, `${UNSURE} (${e.message})`);
      const wait = BACKOFF[post.attempts - 1];
      if (e.retryable && wait) {
        return set(post, { status: 'scheduled', step: '', next_try_at: Date.now() + wait, error: `${e.message} Trying again automatically.` });
      }
      await fail(post, e.message);
    }
  }

  async function drain() {
    await recover();
    const started = Date.now();
    // Hosted runs stop taking new posts early, so none is cut off partway. The next wake-up continues.
    while (!cfg.hosted || Date.now() - started < 100_000) {
      const now = Date.now();
      // Claiming in one statement means two copies of the app can never send the same post.
      const post = await db.get(`UPDATE posts SET status = 'publishing', step = 'upload', error = NULL, attempts = attempts + 1, updated_at = ?
        WHERE status = 'scheduled' AND id = (SELECT id FROM posts WHERE status = 'scheduled' AND next_try_at <= ? ORDER BY next_try_at LIMIT 1) RETURNING *`, now, now);
      if (!post) break;
      if (post.attempts === 1 && now - post.scheduled_at > LATE) {
        await fail(post, 'Missed: the scheduler was not running at this time. Pick a new time, or post it now.');
      } else await publish(post);
    }
    await timer.arm();
    if (Date.now() - await db.getMeta('swept') > 6 * 60 * MIN) {
      await db.setMeta('swept', Date.now());
      await sweepMedia(db);
    }
  }

  let running = null;
  let again = false;
  /** Sends everything due. A call during a run makes that run go round once more. */
  function tick() {
    if (running) { again = true; return running; }
    running = (async () => {
      do { again = false; await drain(); } while (again);
    })().catch((e) => log.error(e)).finally(() => { running = null; });
    return running;
  }

  let clock;
  return {
    tick, recover,
    start() { tick(); clock = setInterval(tick, 10_000); },
    stop() { clearInterval(clock); return running; },
  };
}
