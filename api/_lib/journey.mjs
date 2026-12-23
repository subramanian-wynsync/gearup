// GearUp free-reader emails: which one, if any, should this reader get today?
// The answer depends on what they did (nothing yet, reading, finished, reached the payment page), not only on the calendar.
// Rules: never two emails within two days, every email once, silence for good after about four months or the moment they buy.
import { btn, H, esc, SITE, NAMES } from './mail.mjs';
import { ALL, BOOKS } from './pricing.mjs';
const DAY = 864e5, list = a => `<ul style="color:#dbe5f5;padding-left:20px">${a.map(x => `<li style="margin:6px 0">${x}</li>`).join('')}</ul>`;
const money = (id, cur) => cur ? (cur === 'eur' ? '€' : '$') + (BOOKS[id][cur] / 100).toFixed(2) : `$${(BOOKS[id].usd / 100).toFixed(2)} or €${(BOOKS[id].eur / 100).toFixed(2)}`;
const read = id => `${SITE}/reader.html?book=${id}`, buy = id => `${SITE}/portal.html?buy=${id}`;
export const PICKS = { 'Automobile / Automotive': 'biw', 'Production / Manufacturing': 'plastics', 'Aerospace': 'cfd', 'Mechatronics': 'fea', 'Mechanical': 'design' };
// One thing to try in five minutes, per book. Each is a working figure in the free chapters.
const TRY = {
  biw: 'Set a 56 km/h crash and find the crush length that keeps the average below 20 g.',
  plastics: 'Slide through a century and watch plastic take the car, part by part.',
  design: 'Raise the compression ratio and see why petrol gives up before diesel.',
  fea: 'Set three stresses, turn the element and watch the shear disappear on Mohr’s circle.',
  cfd: 'Drop a paddle wheel into a flow and make it stand still while the shear is on.' };

// c: { days, now, first, pick, book, d (reading state of the last book), idle (days since reading), checkout, since(key) → days since that email }
const STEPS = [
  { key: 'c1', gap: 0.7, when: c => c.checkout && c.checkout.age >= 0.7 && c.checkout.age < 5,
    subject: c => c.checkout.ids.length > 1 ? 'Your i-Books are still waiting' : `${NAMES[c.checkout.ids[0]]} is still waiting`,
    html: c => H(`${c.first}, you were one step away`) + `<p>You opened the payment page and did not finish. Nothing was charged. If something went wrong, reply and tell me what you saw, and I will sort it out.</p>` + list(c.checkout.ids.map(i => `<b style="color:#fff">${NAMES[i]}</b>, ${money(i, c.checkout.cur)}`)) + btn('Finish my order →', buy(c.checkout.ids[0])) },
  { key: 'c2', when: c => c.checkout && c.checkout.age >= 3.5 && c.checkout.age < 9 && c.sent('c1'),
    subject: () => 'Did something stop you?',
    html: c => H('Did something stop you?') + `<p>The payment page can fail for dull reasons: a bank that blocks foreign payments, a one-time code that never arrives, a card limit. If that was it, try another card, or reply and I will help.</p><p>If the book simply is not right for you, that is useful to know too. One line is enough.</p>` + btn('Try again →', buy(c.checkout.ids[0])) },

  { key: 'f0', when: c => c.done && c.idle >= 0.5 && c.idle < 14,
    subject: c => c.next ? `What comes after chapter 2` : 'You finished the free chapters',
    html: c => H(`You finished the free part, ${c.first}`) + `<p>Well done. You read both free chapters of <b style="color:#fff">${NAMES[c.book]}</b>.</p>` + (c.next ? `<p>The next one is <b style="color:#fff">${esc(c.next)}</b>. Your points and your place are saved, so you carry on where you stopped.</p>` : '') + `<p>The whole book is ${money(c.book)}, paid once.</p>` + btn('Carry on with the next chapter →', buy(c.book)) },
  { key: 'f4', when: c => c.sent('f0') && c.since('f0') >= 4 && c.since('f0') < 12,
    subject: () => 'Try this before your next interview',
    html: c => H('Explain one part from start to finish') + `<p>Pick any part of a car. Say out loud what it is made of, how it is made, how it is joined, how it fails, and why someone chose it. Two minutes, no notes.</p><p>If you get stuck halfway, you have found what to read next. The chapters after the free ones are built around exactly that.</p>` + btn('See the full chapter list →', read(c.book)) },
  { key: 'f10', when: c => c.sent('f0') && c.since('f0') >= 10 && c.since('f0') < 24,
    subject: () => 'Two books cost less together',
    html: c => { const o = c.book === 'biw' ? 'plastics' : c.book === 'plastics' ? 'biw' : c.book === 'fea' ? 'cfd' : c.book === 'cfd' ? 'fea' : 'biw'; return H('Two books cost less together') + `<p><b style="color:#fff">${NAMES[o]}</b> is the natural partner to <b style="color:#fff">${NAMES[c.book]}</b>. The discount applies by itself in your basket:</p>` + list(['2 books: 10% off', '3 books: 15% off', '4 books: 20% off', 'All 5: 30% off']) + btn('Choose my i-Books →', SITE + '/portal.html'); } },

  { key: 's2', when: c => c.started && !c.done && c.idle >= 2 && c.idle < 10,
    subject: c => c.where ? `You stopped at “${c.where.slice(0, 48)}”` : 'Your place is saved',
    html: c => H('Your place is saved') + `<p>You are partway through the free chapters of <b style="color:#fff">${NAMES[c.book]}</b>${c.where ? `. You stopped at <b style="color:#fff">${esc(c.where)}</b>` : ''}. The link below opens it exactly there.</p>` + btn('Continue reading →', read(c.book)) },
  { key: 's7', when: c => c.started && !c.done && c.sent('s2') && c.idle >= 7 && c.idle < 25,
    subject: () => 'Five minutes, one figure',
    html: c => H('Five minutes, one figure') + `<p>No time for a chapter? Do just this one: <b style="color:#fff">${TRY[c.book]}</b></p><p>It is a working figure inside your free chapters. Solve it and you keep the points.</p>` + btn('Open the figure →', read(c.book)) },

  { key: 'n1', when: c => !c.started && c.days >= 1 && c.days < 4,
    subject: () => 'Start with this one',
    html: c => H(`${c.first}, start with this one`) + `<p>Five books at once is a lot. For your department I would open <b style="color:#fff">${NAMES[c.pick]}</b> first. In the free chapters there is a figure you can play with:</p><p style="border-left:3px solid #FFB21E;padding-left:14px">${TRY[c.pick]}</p>` + btn('Open it →', read(c.pick)) },
  { key: 'n4', when: c => !c.started && c.days >= 4 && c.days < 9,
    subject: () => 'Can you answer this one?',
    html: () => H('Can you answer this one?') + `<p>“A monocoque is stiffer and lighter. So why does every heavy truck still use a frame?”</p><p>“Because trucks are old-fashioned” ends the interview. The full answer, and eleven more questions like it, are in the free chapters of Body in White. Say yours out loud first, then compare.</p>` + btn('Check my answer →', read('biw')) },
  { key: 'n9', when: c => !c.started && c.days >= 9 && c.days < 16,
    subject: () => 'Not the right time?',
    html: () => H('Not the right time?') + `<p>That is fine. Your free chapters do not expire. If something made it hard to start, a login problem, the wrong topic, reading on a phone, reply and tell me. I read every answer.</p>` + btn('Open my free chapters →', SITE + '/portal.html') },

  { key: 'lib', when: c => c.days >= 16 && c.days < 32 && !c.sent('f10'),
    subject: () => 'What a full set costs',
    html: () => H('What a full set costs') + list(ALL.map(i => `${NAMES[i]}: ${money(i)}`)) + `<p>Take all five and 30% comes off. One payment, no subscription, new editions included.</p>` + btn('Choose my i-Books →', SITE + '/portal.html') },
  { key: 'ask', when: c => c.days >= 26 && c.days < 44,
    subject: () => 'One question from me',
    html: () => H('One question from me') + `<p>You joined GearUp about a month ago. What would have made the books more useful for you: a topic, a format, a price? Hit reply with one line. It decides what I write next.</p>` },
  ...[1, 2, 3].map(m => ({ key: 'm' + m, when: c => c.days >= 15 + 30 * m && c.days < 40 + 30 * m,
    subject: () => ['Interviews coming up?', 'One part, two minutes', 'Last one from me'][m - 1],
    html: c => [H('Interviews coming up?') + `<p>One free chapter an evening and its test is a good warm-up. Everything you did before is still saved.</p>` + btn('Pick up where I left off →', read(c.book || c.pick)),
      H('One part, two minutes') + `<p>${TRY[c.pick]}</p><p>That is one of the working figures in your free chapters.</p>` + btn('Try it →', read(c.pick)),
      H('Last one from me') + `<p>I do not want to fill your inbox, so this is the last reminder. Your account and your free chapters stay open, and you know where to find me.</p>` + btn('Keep my link →', SITE + '/portal.html')][m - 1] })),
];

/** @returns {{key:string,subject:string,html:string}|null} */
export function nextReaderEmail({ user, progress = [], log = [], owned = [], now = Date.now() }) {
  const age = t => (now - new Date(t).getTime()) / DAY;
  const sentAt = Object.fromEntries(log.map(l => [l.email_key, l.sent_at || l.created_at || 0]));
  const rows = progress.filter(p => ALL.includes(p.book_id) && p.data && Object.keys(p.data.r || {}).length).sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  const isDone = p => p.data.freeTotal > 0 && p.data.freeDone >= p.data.freeTotal, row = rows.find(isDone) || rows[0], d = row?.data || {};
  const co = user.app_metadata?.gu_checkout, ids = (Array.isArray(co?.items) ? co.items : []).filter(i => ALL.includes(i) && !owned.includes(i));
  const c = { days: age(user.created_at), first: esc(String(user.user_metadata?.name || 'there').trim().split(/\s+/)[0].slice(0, 40)), pick: PICKS[user.user_metadata?.department] || 'biw',
    book: row?.book_id, started: !!row, done: !!row && isDone(row), idle: row ? age(rows[0].updated_at) : Infinity,
    where: String(d.where || '').replace(/[\r\n]+/g, ' ').replace(/^\d+\.\d+\s+/, ''), next: String(d.next || '').replace(/[\r\n]+/g, ' '),
    checkout: ids.length ? { ids, age: age(co.at), cur: ['usd', 'eur'].includes(co.currency) ? co.currency : null } : null,
    sent: k => k in sentAt, since: k => age(sentAt[k]) };
  const last = Math.min(...Object.values(sentAt).filter(Boolean).map(age), Infinity);
  const s = STEPS.find(s => !c.sent(s.key) && last >= (s.gap || 1.9) && s.when(c));
  return s ? { key: s.key, subject: s.subject(c), html: s.html(c) } : null;
}
