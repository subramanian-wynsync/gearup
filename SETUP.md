# GearUp: how the site works and how to run it

Interactive engineering books. Plain HTML pages, a small Node backend, no framework.

| Part | Where |
|---|---|
| Homepage | `index.html`, `assets/home.css`, `assets/home.js` |
| 3D car | `src/stage.js`, built into `assets/stage.js` with `npm run build:stage` |
| Reader, portal, login | `reader.html`, `portal.html`, `login.html`, `register.html` |
| Prices | `pricing.js` (page) and `api/_lib/pricing.mjs` (server). Change both; `npm test` checks they match |
| Backend | `api/*.mjs`, started by `server.mjs` |
| Logins, purchases, book files | Supabase project GEAR UP (private bucket `books`) |
| Payments | Stripe Checkout, USD and EUR only, all countries |
| Emails | Resend, domain gearup.study |

## Settings (environment variables)
STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, CRON_SECRET.
Optional: ADMIN_EMAIL (extra owner for `/owner.html`), PORT, RUN_JOBS=0 (turns the daily emails off on a second copy).

Keep CRON_SECRET the same when moving servers, or unsubscribe links in emails already sent stop working.

## Stripe
Prices are sent to Stripe by the server at checkout, so there are no prices or Payment Links to maintain in the Stripe dashboard.
Webhook: `https://www.gearup.study/api/webhook`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
If saving a purchase fails, the webhook answers 500 and Stripe sends it again.

## Run it anywhere
`docker build -t gearup . && docker run -d --restart unless-stopped --env-file .env -p 127.0.0.1:3010:3000 gearup`
Then point the web server (Caddy) for www.gearup.study at port 3010. Health check: `/healthz`.
The daily emails run inside the container at 09:00 and 09:30 UTC. Turn the old host off at the same time, so nobody is emailed twice.

## Before every release
`npm install && npm test`

## New edition of a book
Replace `<book>.json` in the Supabase bucket and raise that book's number in `GB_BOOK_V` in `reader.html`, so readers download it again.

## Guest passes
Run in the Supabase SQL editor: `select * from gu_grant_vip('name@example.com','Name','College',14,'note');`
Passes do not end by themselves: run `select gu_revoke_expired();` to close the expired ones.

## Reader v3 (Dec 2026): before going live
1. Run `migrations/2026-12-23-reading-state.sql` once in Supabase (adds one column to `progress`). Until then the reader still works, but emails cannot see what people have read.
2. Paid chapters: put extras inside the book JSON, never in `assets/enrich.js` (that file is public). Supported fields: `topic.fig` (a figure name, or a list), `topic.answers` ([[question, answer], ...]), `chapter.mcqs`.
3. When a book file is replaced in storage, raise its number in `BOOK_V` in `assets/reader.js`.
4. Reader emails live in `api/_lib/journey.mjs`; `npm test` replays four reader stories over 200 days.
