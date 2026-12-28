import { sweepMedia } from './media.js';

const MIN = 60_000;
const BACKOFF = [1 * MIN, 5 * MIN, 15 * MIN];
const LATE = 60 * MIN;
const UNSURE = 'LinkedIn did not confirm this post, so it may already be live. Check your profile before you retry.';

export function createScheduler({ cfg, db, secrets, api, log = console }) {
  const set = (id, fields) => {
    const keys = Object.keys(fields);
    db.prepare(`UPDATE posts SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`)
      .run(...Object.values(fields), Date.now(), id);
  };
  const fail = (id, error) => set(id, { status: 'failed', step: '', error });

  /** After a crash: resume what never reached LinkedIn, and never guess about the rest. */
  function recover() {
    // Posts queued as practice must not turn real when practice mode is switched off.
    if (!cfg.practice) db.exec("UPDATE posts SET status = 'draft', practice = 0 WHERE practice = 1 AND status IN ('scheduled', 'publishing')");
    for (const p of db.prepare("SELECT id, step FROM posts WHERE status = 'publishing'").all()) {
      if (p.step === 'create') fail(p.id, UNSURE);
      else set(p.id, { status: 'scheduled', step: '', attempts: 1, next_try_at: Date.now() });
    }
  }

  async function publish(row) {
    const post = { ...row, media: JSON.parse(row.media) };
    set(post.id, { status: 'publishing', step: 'upload', error: null, attempts: post.attempts + 1 });
    let step = 'upload';
    try {
      if (cfg.practice) {
        return set(post.id, { status: 'published', step: '', practice: 1, published_at: Date.now(), urn: null });
      }
      const acc = db.prepare('SELECT * FROM account').get();
      if (!acc || acc.expires_at < Date.now()) return fail(post.id, 'LinkedIn is not connected, or the sign-in expired. Reconnect, then retry.');
      const token = secrets.decrypt(acc.token);
      const files = post.media.map((m) => db.prepare('SELECT * FROM media WHERE id = ?').get(m.id));
      if (files.includes(undefined)) return fail(post.id, 'An attached file is missing. Edit the post and add it again.');
      const urns = await api.uploadAll(token, acc.sub, files);
      step = 'create';
      set(post.id, { step });
      const urn = await api.createPost(token, acc.sub, post, urns);
      set(post.id, { status: 'published', step: '', practice: 0, published_at: Date.now(), urn });
    } catch (e) {
      log.error(`Post ${post.id} failed at ${step}: ${e.message}`);
      // A timeout or server error while creating could mean the post went live: retrying might double-post.
      if (step === 'create' && e.retryable && e.status !== 429) return fail(post.id, `${UNSURE} (${e.message})`);
      const wait = BACKOFF[post.attempts];
      if (e.retryable && wait) {
        return set(post.id, { status: 'scheduled', step: '', next_try_at: Date.now() + wait, error: `${e.message} Trying again automatically.` });
      }
      fail(post.id, e.message);
    }
  }

  let running = null;
  async function drain() {
    for (;;) {
      const now = Date.now();
      const due = db.prepare("SELECT * FROM posts WHERE status = 'scheduled' AND next_try_at <= ? ORDER BY next_try_at LIMIT 1").get(now);
      if (!due) return;
      if (due.attempts === 0 && now - due.scheduled_at > LATE) {
        fail(due.id, 'Missed: the scheduler was not running at this time. Pick a new time, or post it now.');
      } else await publish(due);
    }
  }
  /** Runs everything due. Overlapping calls share one pass, so a post is never sent twice. */
  const tick = () => (running ??= drain().catch((e) => log.error(e)).finally(() => { running = null; }));

  let timers = [];
  return {
    tick, recover,
    start() {
      recover();
      tick();
      const sweep = () => sweepMedia(cfg, db).catch((e) => log.error(e));
      sweep();
      timers = [setInterval(tick, 10_000), setInterval(sweep, 60 * MIN)];
    },
    stop() { timers.forEach(clearInterval); return running; },
  };
}
