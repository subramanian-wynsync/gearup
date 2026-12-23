// GearUp on any server: serves the site, runs the /api functions and the two daily email jobs.
// No framework and no host-specific service. Start with: node server.mjs  (or the Dockerfile)
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), PORT = +process.env.PORT || 3000;
const need = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'RESEND_API_KEY', 'CRON_SECRET'].filter(k => !process.env[k]);
if (need.length) { console.error('Missing settings: ' + need.join(', ')); process.exit(1); }

const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', xml: 'application/xml' };
// Only these are public. Server code, settings and docs are never served.
const DIRS = new Set(['assets', 'covers', 'snapshots', 'demo']), FILES = /^[a-z0-9-]+\.(html|js|svg|png|jpg|txt|xml)$/i, PRIVATE = new Set(['package.json', 'package-lock.json']);
const RISE = 'https://wynsync.tech/education/wynrise';
const MOVED = { '/coach': RISE, '/coach.html': RISE, '/coach-b2b': RISE, '/coach-b2b.html': RISE };

const api = {};
for (const f of await readdir(path.join(ROOT, 'api'))) if (f.endsWith('.mjs')) { const m = await import('./api/' + f); api[f.slice(0, -4)] = { run: m.default, raw: m.config?.api?.bodyParser === false }; }

async function callApi(name, req, res, url) {
  const fn = Object.hasOwn(api, name) ? api[name] : null;
  res.status = c => { res.statusCode = c; return res; };
  res.json = o => { res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(o)); return res; };
  res.send = t => { if (!res.hasHeader('Content-Type')) res.setHeader('Content-Type', String(t).startsWith('<') ? TYPES.html : TYPES.txt); res.end(String(t)); return res; };
  if (!fn) return res.status(404).json({ error: 'Not found' });
  req.query = Object.fromEntries(url.searchParams);
  if (!fn.raw && req.method !== 'GET' && req.method !== 'HEAD') {
    const parts = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > 1e5) return res.status(413).json({ error: 'Too large' }); parts.push(c); }
    try { req.body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : {}; } catch { return res.status(400).json({ error: 'Invalid request' }); }
  }
  await fn.run(req, res);
}

async function file(req, res, p) {
  if (p === '/') p = '/index.html';
  let rel; try { rel = decodeURIComponent(p).slice(1); } catch { rel = '..'; }
  const seg = rel.split('/'); if (seg.length === 1 && !rel.includes('.')) rel += '.html';
  const ok = !rel.includes('..') && !rel.includes('\\') && !PRIVATE.has(rel) && (seg.length === 1 ? FILES.test(rel) : DIRS.has(seg[0]) && !seg.some(s => s.startsWith('.')));
  const full = path.join(ROOT, rel), st = ok ? await stat(full).catch(() => null) : null;
  if (!st?.isFile()) { res.writeHead(404, { 'Content-Type': TYPES.html }); return res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page not found</title><body style="font:18px system-ui;background:#0B1B2B;color:#fff;padding:12vh 8vw"><h1>That page is not here.</h1><p><a style="color:#FFB21E" href="/">Go to the GearUp homepage</a></p>'); }
  const ext = rel.split('.').pop().toLowerCase(), tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  res.setHeader('ETag', tag); res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', ext === 'woff2' ? 'public, max-age=31536000, immutable' : /jpg|png|svg/.test(ext) ? 'public, max-age=604800' : 'no-cache');
  if (req.headers['if-none-match'] === tag) { res.statusCode = 304; return res.end(); }
  res.setHeader('Content-Length', st.size); if (req.method === 'HEAD') return res.end();
  createReadStream(full).on('error', () => res.destroy()).pipe(res);
}

http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin'); res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  try {
    const url = new URL(req.url, 'http://x'), p = url.pathname;
    if (p === '/healthz') return res.end('ok');
    if (MOVED[p]) { res.writeHead(302, { Location: MOVED[p] }); return res.end(); }
    if (p.startsWith('/api/')) return await callApi(p.slice(5), req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; return res.end(); }
    await file(req, res, p);
  } catch (e) { console.error(req.method, req.url?.split('?')[0], e); if (!res.headersSent) { res.statusCode = 500; res.end('error'); } else res.destroy(); }
}).listen(PORT, () => console.log('GearUp on port ' + PORT));

// Daily emails at 09:00 and 09:30 UTC. Set RUN_JOBS=0 on any second copy so nobody gets an email twice.
if (process.env.RUN_JOBS !== '0') for (const [name, h, m] of [['cron-emails', 9, 0], ['cron-leads', 9, 30]]) {
  const plan = () => { const now = new Date(), t = new Date(now); t.setUTCHours(h, m, 0, 0); if (t <= now) t.setUTCDate(t.getUTCDate() + 1);
    setTimeout(async () => { try { const r = await fetch(`http://127.0.0.1:${PORT}/api/${name}`, { headers: { Authorization: 'Bearer ' + process.env.CRON_SECRET } }); console.log(name, r.status, await r.text()); } catch (e) { console.error(name, e); } plan(); }, t - now); };
  plan();
}
