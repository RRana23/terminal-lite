// Shared live quotes for Terminal Lite. Holds the Finnhub key as a Cloudflare secret, so visitors get live
// prices without a key of their own. Quotes are cached in memory so visitors share calls, and the Worker stays
// under Finnhub's free limit (60 calls a minute) by serving the last good quote when it is busy.
const FRESH = 20e3;          // a quote younger than this is served from memory
const MAX_SYMBOLS = 25;      // per request
const BUDGET = 50;           // Finnhub calls a minute this instance may make (free plan allows 60)
const ORIGINS = ['https://rrana23.github.io', 'http://localhost:8000', 'http://127.0.0.1:8000'];
const SYM = /^[A-Z][A-Z0-9.]{0,9}$/;

const mem = new Map();       // symbol -> {c, pc, h, l, t, at}
const inflight = new Map();  // symbol -> Promise, so two visitors asking at once make one call
let calls = [];              // times of recent Finnhub calls

function json(body, cors, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store' },
  });
}

function spend(now) {
  calls = calls.filter(t => now - t < 60e3);
  if (calls.length >= BUDGET) return false;
  calls.push(now);
  return true;
}

async function quote(sym, key, now) {
  const old = mem.get(sym);
  if (old && now - old.at < FRESH) return old;
  if (inflight.has(sym)) return inflight.get(sym);
  if (!spend(now)) return old ? { ...old, stale: 1 } : null;
  const p = (async () => {
    try {
      const r = await fetch('https://finnhub.io/api/v1/quote?symbol=' + encodeURIComponent(sym), { headers: { 'X-Finnhub-Token': key } });
      if (!r.ok) throw new Error('finnhub ' + r.status);
      const q = await r.json();
      if (!q || !q.c) throw new Error('no quote');
      const v = { c: q.c, pc: q.pc, h: q.h, l: q.l, t: q.t, at: now };
      mem.set(sym, v);
      return v;
    } catch (e) {
      return old ? { ...old, stale: 1 } : null;
    } finally {
      inflight.delete(sym);
    }
  })();
  inflight.set(sym, p);
  return p;
}

// SEC EDGAR relay for the nightly build only: SEC blocks some cloud networks, including GitHub's at times.
// Forwards sec.gov URLs with a User-Agent that names the site, and needs the key the workflow sets each run.
async function sec(req, url, env) {
  if (!env.SEC_PROXY_KEY || req.headers.get('X-Proxy-Key') !== env.SEC_PROXY_KEY) return json({ error: 'forbidden' }, {}, 403);
  const u = url.searchParams.get('u') || '';
  if (!/^https:\/\/(www|data)\.sec\.gov\//.test(u)) return json({ error: 'only sec.gov URLs' }, {}, 400);
  const r = await fetch(u, { headers: { 'User-Agent': env.SEC_UA || 'Terminal Lite research project rrana23@users.noreply.github.com', 'Accept-Encoding': 'gzip, deflate' } });
  return new Response(r.body, { status: r.status, headers: { 'Content-Type': r.headers.get('Content-Type') || 'text/plain', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    const cors = { Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
    if (ORIGINS.includes(origin)) cors['Access-Control-Allow-Origin'] = origin;
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'GET') return json({ error: 'method not allowed' }, cors, 405);
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, key: !!env.FINNHUB_API_KEY }, cors);
    if (url.pathname === '/sec') return sec(req, url, env);
    if (url.pathname !== '/quote') return json({ error: 'not found' }, cors, 404);
    if (!env.FINNHUB_API_KEY) return json({ error: 'no Finnhub key set' }, cors, 503);

    const syms = [...new Set((url.searchParams.get('s') || '').toUpperCase().split(',').map(s => s.trim()).filter(s => SYM.test(s)))].slice(0, MAX_SYMBOLS);
    const now = Date.now(), out = {};
    await Promise.all(syms.map(async s => {
      const v = await quote(s, env.FINNHUB_API_KEY, now);
      if (v) out[s] = v;
    }));
    return json(out, cors, 200, 10);
  },
};
