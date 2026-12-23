// GearUp i-Book pricing — the ONE place prices live on the server.
// Keep /pricing.js (browser copy) identical in numbers; tests check they match.
// Amounts are in cents. USD and EUR only: buyers in India pay in one of these too.
export const BOOKS = {
  biw:      { name: 'Body in White',                            usd: 849, eur: 749 },
  plastics: { name: 'Automotive Plastics & Glazing',            usd: 849, eur: 749 },
  design:   { name: 'Cracking the Automotive Design Interview', usd: 649, eur: 549 },
  fea:      { name: 'Cracking the FEA & Simulation Interview',  usd: 649, eur: 549 },
  cfd:      { name: 'The Complete CFD Engineer',                usd: 649, eur: 549 },
};
export const ALL = Object.keys(BOOKS);
// Discount on the cart total by number of books: 1 → 0 %, 2 → 10 %, 3 → 15 %, 4 → 20 %, 5 or more → 30 %.
export function discountFor(n){ return n >= 5 ? 0.30 : n === 4 ? 0.20 : n === 3 ? 0.15 : n === 2 ? 0.10 : 0; }
export const CURRENCIES = ['usd','eur'];
const EUR_COUNTRIES = new Set(['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','NO','IS','LI','CH']);
export function currencyForCountry(cc){
  cc = String(cc || '').toUpperCase();
  if (EUR_COUNTRIES.has(cc)) return 'eur';
  return 'usd';
}
export function quote(ids, currency){
  const cur = CURRENCIES.includes(currency) ? currency : 'usd';
  const list = [...new Set(ids)].filter(id => BOOKS[id]);
  const sum = list.reduce((t, id) => t + BOOKS[id][cur], 0);
  const d = discountFor(list.length);
  const total = Math.round(sum * (1 - d));
  return { currency: cur, ids: list, sum, total, discount: d, saved: sum - total };
}
