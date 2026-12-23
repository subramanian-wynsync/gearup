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
