import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { BOOKS, ALL, CURRENCIES, quote, currencyForCountry } from './_lib/pricing.mjs';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
// Public cover art shown on the Stripe checkout line items (canonical www domain).
const IMG_BASE = 'https://www.gearup.study/covers';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    let { items, shown } = req.body || {};
    if (typeof items === 'string') { try { items = JSON.parse(items); } catch { items = [items]; } }
    if (!Array.isArray(items)) items = [];

    // Normalise: a "bundle" pick means all five books.
    let ids = [...new Set(items)];
    if (ids.includes('bundle')) ids = [...ALL];
    ids = ids.filter(id => BOOKS[id]);
    if (!ids.length) return res.status(400).json({ error: 'Your cart is empty' });

    // The visitor chooses USD or EUR on the page and is charged in that currency.
    const country = req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'];
    const currency = CURRENCIES.includes(req.body?.currency) ? req.body.currency : currencyForCountry(country);
    const picked = ids.length;

    // If the buyer is signed in, tie the purchase to their account.
    let user = null;
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    if (token) { try { const { data } = await supabase.auth.getUser(token); user = data?.user || null; } catch {} }

    // Never charge a signed-in reader again for an i-Book they already own.
    if (user) {
      const { data: pur } = await supabase.from('purchases').select('book_id').eq('user_id', user.id);
      const owned = new Set((pur || []).map(r => r.book_id));
      if (owned.has('bundle')) ALL.forEach(id => owned.add(id));
      ids = ids.filter(id => !owned.has(id));
      if (!ids.length) return res.status(400).json({ error: 'You already own these i-Books. Open them from My i-Books.' });
    }
    const q = quote(ids, currency);
    // Never open a payment page with a different price from the one on screen.
    if (Number.isInteger(shown) && ids.length === picked && shown !== q.total)
      return res.status(409).json({ error: 'Our prices have changed since you opened this page. Refresh it to see the current price.' });

    const origin = req.headers.origin || (req.headers.host ? 'https://' + req.headers.host : '');

    // Full-price line items (itemised so the receipt lists each book).
    const line_items = q.ids.map(id => ({
      quantity: 1,
      price_data: {
        currency,
        unit_amount: BOOKS[id][currency],
        product_data: { name: BOOKS[id].name, images: [`${IMG_BASE}/${id}.jpg`] },
      },
    }));

    const discounts = [];
    if (q.saved > 0) {
      const coupon = await stripe.coupons.create({
        amount_off: q.saved,
        currency,
        duration: 'once',
        name: q.ids.length >= 5 ? 'All 5 i-Books: 30% off' : `${q.ids.length} i-Books: ${Math.round(q.discount * 100)}% off`,
      });
      discounts.push({ coupon: coupon.id });
    }

    const meta = { gearup_items: q.ids.join(','), gearup_currency: currency };
    if (user) meta.gearup_uid = user.id;

    const params = {
      mode: 'payment',
      line_items,
      discounts,
      metadata: meta,
      payment_intent_data: { metadata: meta },
      success_url: origin + (user ? '/portal.html?paid=1' : '/login.html?welcome=1'),
      cancel_url: origin + (user ? '/portal.html' : '/#books'),
      billing_address_collection: 'auto',
    };
    if (user?.email) params.customer_email = user.email;
    const session = await stripe.checkout.sessions.create(params);

    // Remember that a signed-in reader got as far as the payment page, so one helpful reminder can follow if they do not finish.
    // app_metadata can only be written by the server; the entry goes stale by itself and is ignored once they own the book.
    if (user) { try { await supabase.auth.admin.updateUserById(user.id, { app_metadata: { gu_checkout: { at: new Date().toISOString(), items: q.ids, currency } } }); } catch (e) { console.error('checkout note', e); } }

    return res.status(200).json({ url: session.url });
  } catch (e) {
    console.error('create-checkout-session', e);
    return res.status(500).json({ error: 'Checkout unavailable — please try again' });
  }
}
