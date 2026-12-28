// Pure logic shared by the page and the tests: posting slots and the pre-flight checks.

/** House schedule: one post at 11:00 New York time, Tuesday to Friday. */
export const SLOT = { hour: 11, tz: 'America/New_York', days: [2, 3, 4, 5] };

const partsIn = (tz, ms) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
}).formatToParts(ms).map((p) => [p.type, Number(p.value)]));

/** The instant at which clocks in `tz` read the given date and hour. */
export function zoned(y, m, d, hour, tz) {
  const want = Date.UTC(y, m - 1, d, hour);
  let t = want;
  for (let i = 0; i < 2; i++) {
    const p = partsIn(tz, t);
    t += want - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  }
  return t;
}

const dayKey = (ms) => { const p = partsIn(SLOT.tz, ms); return `${p.year}-${p.month}-${p.day}`; };

/** Next house slot with nothing else going out that day. */
export function nextSlot(taken, now = Date.now()) {
  const busy = new Set(taken.map(dayKey));
  const p = partsIn(SLOT.tz, now);
  for (let i = 0; i < 366; i++) {
    const d = new Date(Date.UTC(p.year, p.month - 1, p.day + i));
    const at = zoned(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), SLOT.hour, SLOT.tz);
    if (at > now && SLOT.days.includes(d.getUTCDay()) && !busy.has(dayKey(at))) return at;
  }
  return null;
}

export const countWords = (t) => (t.match(/\S+/g) || []).length;
export const spaceHook = (t) => t.trimStart().replace(/^([^\n]+)\n+/, '$1\n\n\n');

/** Suggestions only. None of them stops a post. */
export function preflight(raw, kind) {
  const text = raw.trim();
  if (!text) return [];
  const hook = text.split('\n')[0];
  const words = countWords(text);
  const items = text.split('\n').filter((l) => /^\s*([-•*→✅✔]|\d+[.)])\s*\S/u.test(l)).length;
  const last = text.replace(/(\s*#[\p{L}\p{N}_]+)+$/u, '').trim().split('\n').pop();
  const checks = [
    { ok: /\d/.test(hook), good: 'Number in the first line', bad: 'Put your best number in the first line' },
    { ok: /^[^\n]+\n\n\n(?=\S)/.test(text) || !text.includes('\n'), good: 'Hook stands alone', bad: 'Leave two blank lines after the hook', fix: 'space' },
    { ok: words <= 200, good: `${words} words`, bad: `${words} words. Trim to 200 or fewer` },
    { ok: /\?|^(comment|drop|agree|vote|pick|reply)\b/i.test(last), good: 'Ends with something to answer', bad: 'End with a question people can answer in 5 seconds' },
    { ok: !/https?:\/\/|www\./i.test(text), good: 'No links in the body', bad: 'Move the link to the first comment' },
    { ok: !text.includes('—'), good: 'No em dashes', bad: 'Replace the em dashes' },
  ];
  if (items >= 3 && kind !== 'document') checks.push({ ok: false, bad: `${items} list items. Consider a PDF carousel` });
  return checks;
}
