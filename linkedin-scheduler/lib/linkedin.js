import { openAsBlob } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { mediaPath } from './media.js';

export const SCOPES = 'openid profile w_member_social';

export class LinkedInError extends Error {
  constructor(message, { status = 0, retryable = false } = {}) {
    super(message);
    this.status = status;
    this.retryable = retryable;
  }
}

/**
 * LinkedIn reads post text as "little text". An unescaped reserved character
 * can silently cut the post short, so escape everything except real hashtags.
 */
export function toLittleText(text) {
  return text
    .replace(/[\\|{}@[\]()<>*_~]/g, '\\$&')
    .replace(/(^|[^\p{L}\p{N}])#(?=[\p{L}\p{N}])|#/gu, (m, before) => (before === undefined ? '\\#' : m));
}

const EXPLAIN = {
  401: 'LinkedIn no longer accepts this sign-in. Reconnect your account, then retry.',
  403: 'LinkedIn refused permission. Check that your LinkedIn app has the "Share on LinkedIn" product, then reconnect.',
  422: 'LinkedIn rejected the content. It refuses exact repeats of a recent post, so change the text if this is one.',
  426: 'This LinkedIn API version has been retired. Set LINKEDIN_VERSION in .env to a newer month and restart.',
  429: 'You have reached LinkedIn\'s posting limit for now. It resets at midnight UTC.',
};

async function call(url, init = {}, timeout = 30_000) {
  let res;
  try {
    res = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(timeout) });
  } catch (e) {
    throw new LinkedInError(`Could not reach LinkedIn (${e.cause?.code || e.name}).`, { retryable: true });
  }
  if (res.ok) return res;
  const body = (await res.text()).slice(0, 2000);
  let detail = '';
  try { const j = JSON.parse(body); detail = j.message || j.error_description || ''; } catch { /* not JSON */ }
  const lead = EXPLAIN[res.status] || `LinkedIn returned error ${res.status}.`;
  throw new LinkedInError(detail ? `${lead} LinkedIn said: ${detail}` : lead, {
    status: res.status, retryable: res.status === 429 || res.status >= 500,
  });
}

export function linkedIn(cfg) {
  const redirectUri = `${cfg.baseUrl}/auth/callback`;
  const headers = (token) => ({
    Authorization: `Bearer ${token}`,
    'LinkedIn-Version': cfg.version,
    'X-Restli-Protocol-Version': '2.0.0',
    'Content-Type': 'application/json',
  });

  function assertUploadHost(url) {
    const u = new URL(url);
    const ours = u.origin === new URL(cfg.apiBase).origin;
    const theirs = u.protocol === 'https:' && /(^|\.)linkedin\.com$/.test(u.hostname);
    if (!ours && !theirs) throw new LinkedInError('LinkedIn returned an unexpected upload address, so the file was not sent.');
  }

  /** kind is "image" or "document". Returns the asset's URN. */
  async function upload(token, author, file) {
    const base = `${cfg.apiBase}/rest/${file.kind}s`;
    const init = await call(`${base}?action=initializeUpload`, {
      method: 'POST', headers: headers(token),
      body: JSON.stringify({ initializeUploadRequest: { owner: author } }),
    });
    const { value } = await init.json();
    const urn = value[file.kind];
    assertUploadHost(value.uploadUrl);
    await call(value.uploadUrl, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' },
      body: await openAsBlob(mediaPath(cfg, file.id)),
    }, 300_000);
    await waitUntilReady(token, `${base}/${encodeURIComponent(urn)}`, file.name);
    return urn;
  }

  async function waitUntilReady(token, url, name) {
    for (let i = 0; i < 40; i++) {
      let status;
      try {
        status = (await (await call(url, { headers: headers(token) })).json()).status;
      } catch (e) {
        // Some apps may create media but not read it back. Give LinkedIn a moment instead.
        if (e.status === 403 || e.status === 404) return void await sleep(cfg.pollMs ?? 5000);
        throw e;
      }
      if (status === 'AVAILABLE') return;
      if (status === 'PROCESSING_FAILED') throw new LinkedInError(`LinkedIn could not process "${name}". Try exporting it again, or use a smaller file.`);
      await sleep(cfg.pollMs ?? 3000);
    }
    throw new LinkedInError(`LinkedIn is still processing "${name}".`, { retryable: true });
  }

  return {
    authUrl: (state) => `${cfg.authBase}/oauth/v2/authorization?${new URLSearchParams({
      response_type: 'code', client_id: cfg.clientId, redirect_uri: redirectUri, state, scope: SCOPES,
    })}`,

    async signIn(code) {
      const res = await call(`${cfg.authBase}/oauth/v2/accessToken`, {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'authorization_code', code, redirect_uri: redirectUri,
          client_id: cfg.clientId, client_secret: cfg.clientSecret,
        }),
      });
      const t = await res.json();
      const me = await (await call(`${cfg.apiBase}/v2/userinfo`, { headers: { Authorization: `Bearer ${t.access_token}` } })).json();
      return { token: t.access_token, expiresAt: Date.now() + t.expires_in * 1000, sub: me.sub, name: me.name, picture: me.picture || null };
    },

    async uploadAll(token, sub, files) {
      const urns = [];
      for (const f of files) urns.push(await upload(token, `urn:li:person:${sub}`, f));
      return urns;
    },

    async createPost(token, sub, post, urns) {
      const body = {
        author: `urn:li:person:${sub}`,
        commentary: toLittleText(post.text),
        visibility: post.visibility,
        distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
      };
      const image = (id, i) => ({ id, ...(post.media[i].alt && { altText: post.media[i].alt }) });
      if (post.kind === 'document') body.content = { media: { id: urns[0], title: post.doc_title } };
      else if (urns.length === 1) body.content = { media: image(urns[0], 0) };
      else if (urns.length > 1) body.content = { multiImage: { images: urns.map(image) } };
      const res = await call(`${cfg.apiBase}/rest/posts`, { method: 'POST', headers: headers(token), body: JSON.stringify(body) });
      return res.headers.get('x-restli-id');
    },
  };
}
