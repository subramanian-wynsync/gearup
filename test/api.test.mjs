// Runs the real functions against stand-ins for Supabase, Stripe and Resend. Nothing leaves this machine.
import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import vm from 'node:vm'; import Stripe from 'stripe';
import * as srv from '../api/_lib/pricing.mjs';
const mails = [], db = { purchases: [], leads: [], email_log: [], users: [] }; let failPurchases = false;
const fake = http.createServer(async (q, r) => {
  let b = ''; for await (const c of q) b += c; const u = new URL(q.url, 'http://x'), p = u.pathname, J = (o, s = 200) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (p === '/auth/v1/admin/users' && q.method === 'POST') { const d = JSON.parse(b); if (db.users.find(x => x.email === d.email)) return J({ msg: 'exists' }, 422); const n = { id: 'u' + (db.users.length + 1), email: d.email, created_at: '2020-01-01' }; db.users.push(n); return J(n); }
  if (p === '/auth/v1/admin/users') return J({ users: db.users, aud: '' });
  if (p === '/auth/v1/admin/generate_link') return J({ action_link: 'http://link', email: '' });
  const t = p.split('/').pop(), eq = (k) => u.searchParams.get(k)?.replace('eq.', '');
  if (db[t]) {
    if (t === 'purchases' && failPurchases && q.method === 'POST') return J({ message: 'down' }, 500);
    let rows = db[t].filter(x => ['user_id', 'email', 'email_key'].every(k => !eq(k) || String(x[k]) === eq(k)) && (!eq('unsubscribed') || String(!!x.unsubscribed) === eq('unsubscribed')));
    if (q.method === 'GET') return J(rows);
    if (q.method === 'PATCH') { rows.forEach(x => Object.assign(x, JSON.parse(b))); return J(rows); }
    for (const x of [].concat(JSON.parse(b))) if (!(t === 'purchases' && db[t].find(y => y.user_id === x.user_id && y.book_id === x.book_id))) db[t].push({ created_at: new Date().toISOString(), ...x }); return J([], 201);
  }
  J({}, 404);
});
const PORT = 3977, S = `http://127.0.0.1:${PORT}`; let child;
test.before(async () => { await new Promise(r => fake.listen(3978, r)); fs.writeFileSync('/tmp/gu-hook.mjs', `const f=globalThis.fetch;globalThis.fetch=(u,o)=>String(u).includes('api.resend.com')?f('http://127.0.0.1:3979/',{...o}):f(u,o);`);
  http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; mails.push(JSON.parse(b)); r.end('{}'); }).listen(3979).unref();
  child = spawn('node', ['--import', '/tmp/gu-hook.mjs', 'server.mjs'], { env: { ...process.env, NODE_NO_WARNINGS: '1', PORT, STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', SUPABASE_URL: 'http://127.0.0.1:3978', SUPABASE_SERVICE_ROLE_KEY: 'x', RESEND_API_KEY: 'x', CRON_SECRET: 'cs' }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.on('data', d => process.env.V && console.log(String(d))); await new Promise(r => child.stdout.once('data', r)); });
test.after(() => { child.kill(); fake.close(); fake.closeAllConnections(); setTimeout(() => process.exit(), 200).unref(); });
const post = (p, o) => fetch(S + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
const hook = (id, o = {}) => { const body = JSON.stringify({ id, object: 'event', type: 'checkout.session.completed', data: { object: { id: 'cs_' + id, payment_status: 'paid', customer_details: { email: 'Buyer@x.com' }, metadata: { gearup_items: 'biw,cfd' }, ...o } } }); return fetch(S + '/api/webhook', { method: 'POST', headers: { 'stripe-signature': Stripe.webhooks.generateTestHeaderString({ payload: body, secret: 'whsec_test' }) }, body }); };

test('page and server prices match for every combination, in USD and EUR', () => {
  const w = {}; vm.runInNewContext(fs.readFileSync('pricing.js', 'utf8'), { window: w, localStorage: undefined, Intl, Promise, Math });
  for (const c of ['usd', 'eur']) { w.GU_PRICING.setCurrency(c); for (let m = 1; m < 32; m++) { const ids = srv.ALL.filter((_, i) => m >> i & 1); assert.equal(w.GU_PRICING.quote(ids).total, srv.quote(ids, c).total); } }
  assert.equal(srv.currencyForCountry('IN'), 'usd'); assert.deepEqual(srv.CURRENCIES, ['usd', 'eur']);
});
test('checkout refuses a stale price and an empty cart', async () => { assert.equal((await post('/api/create-checkout-session', { items: ['biw'], currency: 'eur', shown: 100 })).status, 409); assert.equal((await post('/api/create-checkout-session', { items: [] })).status, 400); });
test('paid order: a failed save asks Stripe to retry, then unlocks once and emails once', async () => {
  failPurchases = true; assert.equal((await hook('e1')).status, 500); assert.equal(mails.length, 0);
  failPurchases = false; assert.equal((await hook('e1')).status, 200); assert.equal(db.purchases.length, 2); assert.equal(mails.length, 1);
  assert.equal((await hook('e1')).status, 200); assert.equal(db.purchases.length, 2); assert.equal(mails.length, 1);
  assert.equal((await hook('e2', { payment_status: 'unpaid', customer_details: { email: 'no@x.com' } })).status, 200); assert.equal(db.purchases.length, 2);
  assert.equal((await fetch(S + '/api/webhook', { method: 'POST', headers: { 'stripe-signature': 'bad' }, body: '{}' })).status, 400);
});
test('buyer emails count from the purchase, carry an unsubscribe link, and stop after it is used', async () => {
  mails.length = 0; db.purchases.forEach(p => p.created_at = new Date(Date.now() - 3 * 864e5).toISOString()); const run = () => fetch(S + '/api/cron-emails', { headers: { Authorization: 'Bearer cs' } });
  assert.equal((await fetch(S + '/api/cron-emails')).status, 401); await run(); assert.equal(mails.length, 1); assert.match(mails[0].subject, /first book/);
  const l = mails[0].html.match(/https:\/\/www\.gearup\.study(\/api\/unsubscribe[^"]+)/)[1]; assert.equal((await fetch(S + l)).status, 200);
  db.purchases.forEach(p => p.created_at = new Date(Date.now() - 8 * 864e5).toISOString()); await run(); assert.equal(mails.length, 1);
});
test('coding waitlist keeps an existing lead and adds the tag', async () => { db.leads.push({ email: 'a@b.co', source: 'register' }); assert.equal((await post('/api/coach-b2b', { action: 'waitlist', email: 'a@b.co', branch: 'coding', consent: true })).status, 200); assert.equal(db.leads.find(x => x.email === 'a@b.co').source, 'register,waitlist-coding'); });
test('site is served, private files are not', async () => {
  for (const p of ['/', '/login.html', '/register', '/assets/home.js', '/covers/biw.jpg']) assert.equal((await fetch(S + p)).status, 200, p);
  for (const p of ['/server.mjs', '/package.json', '/package-lock.json', '/SETUP.md', '/.env', '/.git/config', '/api/_lib/mail.mjs', '/api/nope', '/assets/%2e%2e/server.mjs', '/node_modules/stripe/package.json', '/src/stage.js']) assert.equal((await fetch(S + p)).status, 404, p);
  assert.equal((await fetch(S + '/coach', { redirect: 'manual' })).status, 302);
});
