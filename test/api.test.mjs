// Runs the real functions against stand-ins for Supabase, Stripe and Resend. Nothing leaves this machine.
import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import vm from 'node:vm'; import Stripe from 'stripe';
import * as srv from '../api/_lib/pricing.mjs';
const mails = [], db = { purchases: [], leads: [], email_log: [], users: [], progress: [] }; let failPurchases = false;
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

const { nextReaderEmail } = await import('../api/_lib/journey.mjs');
const T0 = Date.UTC(2027, 0, 1), ago = d => new Date(T0 - d * 864e5).toISOString();
const reader = (days, extra = {}) => ({ created_at: ago(days), user_metadata: { name: 'Asha K', department: 'Aerospace', source: 'register' }, app_metadata: {}, ...extra });
const prog = (idle, data) => [{ book_id: 'cfd', updated_at: ago(idle), data: { r: { '0.0': 1 }, freeDone: 0, freeTotal: 2, ...data } }];
const key = (o) => nextReaderEmail({ now: T0, ...o })?.key ?? null;
test('reader emails follow behaviour', () => {
  const r0 = d => [{ email_key: 'r0', sent_at: ago(d) }];
  assert.equal(key({ user: reader(.5), log: r0(.5) }), null);
  assert.equal(key({ user: reader(2), log: r0(2) }), 'n1');
  assert.equal(key({ user: reader(2.5), log: r0(2.5), progress: prog(.2) }), null, 'reading now: leave them alone');
  assert.equal(key({ user: reader(5), log: r0(5), progress: prog(3) }), 's2');
  assert.equal(key({ user: reader(5), log: r0(5), progress: prog(1, { freeDone: 2, next: 'Chapter 3' }) }), 'f0');
  const co = reader(5, { app_metadata: { gu_checkout: { at: ago(1), items: ['cfd', 'evil'], currency: 'eur' } } });
  assert.equal(key({ user: co, log: r0(5), progress: prog(1, { freeDone: 2 }) }), 'c1', 'an unfinished payment comes first');
  assert.equal(key({ user: co, log: r0(5), progress: prog(1), owned: ['cfd'] }), null, 'no reminder for a book they own');
  assert.equal(key({ user: reader(400), log: r0(400) }), null, 'silence after the sequence ends');
});
test('nobody gets two emails within two days, or the same one twice, in any story', () => {
  for (const story of ['never', 'starts', 'finishes', 'checkout']) { const log = [{ email_key: 'r0', sent_at: ago(0) }], got = [];
    for (let d = 1; d < 200; d++) { const now = T0 + d * 864e5, at = x => new Date(T0 + x * 864e5).toISOString();
      const m = nextReaderEmail({ now, log, user: { created_at: at(0), user_metadata: { name: 'A' }, app_metadata: story === 'checkout' && d > 6 ? { gu_checkout: { at: at(6), items: ['biw'], currency: 'usd' } } : {} },
        progress: story === 'never' || d < 3 ? [] : [{ book_id: 'biw', updated_at: at(3), data: { r: { a: 1 }, freeDone: story === 'starts' ? 1 : 2, freeTotal: 2 } }] });
      if (m) { assert.ok(!/undefined|NaN/.test(m.subject + m.html), m.key); log.push({ email_key: m.key, sent_at: new Date(now).toISOString() }); got.push([d, m.key]); } }
    assert.equal(new Set(got.map(g => g[1])).size, got.length); got.reduce((a, b) => { assert.ok(b[0] - a[0] >= 2 || b[1] === 'c1', story); return b; }, [-9]); assert.ok(got.length <= 11 && got.at(-1)[0] < 131); if (process.env.V) console.log(story, got.map(g => g.join(':')).join(' ')); }
});
test('text a reader could tamper with is escaped in the email', () => { const m = nextReaderEmail({ now: T0, user: reader(5), progress: prog(3, { where: '<img src=x>' }) }); assert.ok(!m.html.includes('<img src=x>')); });
test('the daily job sends the behaviour email and logs it', async () => { mails.length = 0; const at = d => new Date(Date.now() - d * 864e5).toISOString();
  db.users.push({ id: 'r9', email: 'r9@x.com', created_at: at(5), user_metadata: { name: 'Ravi', source: 'register' }, app_metadata: {} }); db.progress.push({ user_id: 'r9', book_id: 'fea', updated_at: at(3), data: { r: { '0.1': 1 }, freeDone: 0, freeTotal: 2, where: 'Stress Concentration' } });
  const run = () => fetch(S + '/api/cron-emails', { headers: { Authorization: 'Bearer cs' } }); await run(); const m = mails.find(x => x.to[0] === 'r9@x.com'); assert.match(m.subject, /Stress Concentration/); assert.match(m.html, /unsubscribe/); db.email_log.forEach(l => l.sent_at ||= l.created_at); await run(); assert.equal(mails.filter(x => x.to[0] === 'r9@x.com').length, 1); });
