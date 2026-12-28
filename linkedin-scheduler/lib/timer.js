const MIN = 60_000;
const AHEAD = 24 * 60 * MIN;

/**
 * Hosted functions sleep between visits, so QStash wakes the app: once at each
 * post's exact time, plus every 30 minutes as a safety net. Checking every
 * minute instead would keep a free database awake all month.
 * On your own computer the server's clock does this, and every call is a no-op.
 */
export function createTimer({ cfg, db, secrets, log = console }) {
  const target = `${cfg.baseUrl}/api/cron`;

  async function qstash(path, headers) {
    const res = await fetch(`${cfg.qstashUrl}/v2/${path}/${target}`, {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${cfg.qstashToken}`, 'Upstash-Forward-Authorization': `Bearer ${secrets.cronKey}`, 'Upstash-Method': 'POST', ...headers },
    });
    if (!res.ok) throw new Error(`QStash returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }

  return {
    /** ok | starting | stale | missing. Sets the timer up, or repairs it, when it has gone quiet. */
    async status() {
      if (!cfg.hosted) return 'ok';
      if (!cfg.qstashToken) return 'missing';
      const now = Date.now();
      if (now - await db.getMeta('timer_heard') < 70 * MIN) return 'ok';
      if (now - await db.getMeta('timer_tried') > 35 * MIN) await this.start();
      // Counted from the first set-up, so later repairs cannot hide a timer that never works.
      return now - await db.getMeta('timer_first') < 35 * MIN ? 'starting' : 'stale';
    },
    heard: () => db.setMeta('timer_heard', Date.now()),

    /** Sets up the 30-minute check. The fixed ID means repeats replace it. */
    async start() {
      try {
        await qstash('schedules', { 'Upstash-Cron': '*/30 * * * *', 'Upstash-Schedule-Id': 'linkedin-scheduler', 'Upstash-Retries': '0' });
        await db.setMeta('timer_tried', Date.now());
        if (!(await db.getMeta('timer_first'))) await db.setMeta('timer_first', Date.now());
      } catch (e) { log.error(`Could not start the timer: ${e.message}`); }
    },

    /** Books a wake-up for every post due in the next day that lacks one. */
    async arm() {
      if (!cfg.hosted || !cfg.qstashToken) return;
      const rows = await db.all("SELECT id, next_try_at FROM posts WHERE status = 'scheduled' AND next_try_at < ? AND (wake_at IS NULL OR wake_at != next_try_at)", Date.now() + AHEAD);
      for (const p of rows) {
        try {
          await qstash('publish', { 'Upstash-Not-Before': String(Math.ceil(p.next_try_at / 1000) + 1), 'Upstash-Retries': '2' });
          await db.run('UPDATE posts SET wake_at = ? WHERE id = ?', p.next_try_at, p.id);
        } catch (e) { log.error(`Could not book a wake-up: ${e.message}`); }
      }
    },
  };
}
