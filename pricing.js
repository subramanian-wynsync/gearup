/* GearUp i-Book pricing, browser copy. Numbers must match api/_lib/pricing.mjs (npm test checks this).
   USD and EUR only, from every country. Amounts are in cents. */
(function(){
  var BOOKS = {
    biw:      { usd: 849, eur: 749 },
    plastics: { usd: 849, eur: 749 },
    design:   { usd: 649, eur: 549 },
    fea:      { usd: 649, eur: 549 },
    cfd:      { usd: 649, eur: 549 }
  };
  function discountFor(n){ return n >= 5 ? 0.30 : n === 4 ? 0.20 : n === 3 ? 0.15 : n === 2 ? 0.10 : 0; }
  function guess(){
    try{ var s = localStorage.getItem('gu_cur'); if (s === 'usd' || s === 'eur') return s; }catch(e){}
    try{ var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (/^Europe\//.test(tz) && !/London|Moscow|Istanbul|Kiev|Kyiv|Minsk/.test(tz)) return 'eur'; }catch(e){}
    return 'usd';
  }
  var P = {
    BOOKS: BOOKS, discountFor: discountFor, currency: guess(),
    setCurrency: function(c){ if (c === 'usd' || c === 'eur'){ P.currency = c; try{ localStorage.setItem('gu_cur', c); }catch(e){} } },
    price: function(id){ return (BOOKS[id]||{})[P.currency] || 0; },
    fmt: function(minor, cur){ return ((cur || P.currency) === 'eur' ? '€' : '$') + (minor/100).toFixed(2); },
    quote: function(ids){
      var list = ids.filter(function(id,i){ return BOOKS[id] && ids.indexOf(id)===i; });
      var sum = list.reduce(function(t,id){ return t + BOOKS[id][P.currency]; }, 0), d = discountFor(list.length);
      var total = Math.round(sum*(1-d));
      return { sum: sum, total: total, discount: d, saved: sum-total, n: list.length }; },
    ready: null
  };
  P.ready = Promise.resolve(P);
  window.GU_PRICING = P;
})();
