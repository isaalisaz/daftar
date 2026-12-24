/* محرك دفتر: كل عملية سطر لا يُمحى، والأرصدة كلها تُحسب من إعادة تشغيل العمليات.
   المال: عدد صحيح بالقرش (0.01 ليرة جديدة = 1 ليرة قديمة).
   الكمية: عدد صحيح بالألف من وحدة الأساس (1.250 كغ = 1250). */
(function (root) {
  const int = v => { v = Math.round(Number(v)); return Number.isFinite(v) ? v : 0; };

  function replay(list) {
    const S = {
      cfg: { name: '', cur: 'new', round: 100 }, products: {}, parties: {}, sales: {}, buys: {}, ops: {},
      rate: 0, rates: [], batches: [], prices: [], shifts: [], journal: [], skipped: [], voided: {}, bills: {}, workers: {}, entry: {}, list: [], lastT: 0,
      acc: { cash: 0, inv: 0, ar: 0, ap: 0, capital: 0, draw: 0, sales: 0, disc: 0, returns: 0, cogs: 0, exp: 0, shrink: 0, cashdiff: 0, bank: 0, due: 0 }
    };
    const seen = new Set();
    const ops = list.filter(o => o && o.id && o.k && !seen.has(o.id) && seen.add(o.id))
      .sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));

    const post = (o, e, party, amt) => {
      let sum = 0; for (const k in e) sum += e[k];
      if (sum !== 0) throw Error('unbalanced ' + o.k + ' ' + sum);
      for (const k in e) S.acc[k] += e[k];
      if (party && S.parties[party]) { const p = S.parties[party]; p.bal += amt; if (p.bal <= 0) p.since = 0; else if (!p.since) p.since = o.t; }
      S.journal.push(S.entry[o.id] = { t: o.t, id: o.id, k: o.k, e, party, amt, cat: o.cat });
    };
    const P = id => { const p = S.products[id]; if (!p) throw Error('no product'); return p; };
    // إخراج كمية من المخزون: يعيد تكلفتها بالمتوسط المرجح
    const take = (p, q, ref) => {
      if (p.misc) return 0; // بيع مبلغ بدون صنف: لا مخزون ولا تكلفة
      const c = q === p.qty ? p.val : p.qty > 0 && q < p.qty ? Math.round(p.val * q / p.qty)
        : p.qty > 0 ? p.val + Math.round((q - p.qty) * p.val / p.qty) : Math.round(q * p.avg / 1000);
      p.qty -= q; p.val -= c; setAvg(p); useLots(p, q, ref); return c;
    };
    // إدخال كمية بتكلفة: يعيد الفرق إذا كان الرصيد سالباً (بيع سبق الشراء)
    const put = (p, q, c) => {
      if (p.misc) return 0;
      const oldQ = p.qty, oldV = p.val, n = oldQ + q; p.qty = n;
      p.val = oldQ < 0 ? Math.round(c * n / q) : oldV + c;
      setAvg(p); return oldV + c - p.val;
    };
    // الصلاحية: نفترض أن الأقرب انتهاءً يُباع أولاً، فالكمية المعروضة تقديرية
    const useLots = (p, q, ref) => {
      if (!p.lots) return;
      if (ref) p.lots = p.lots.filter(l => l.ref !== ref);
      else for (const l of p.lots) { const x = Math.min(l.q, q); l.q -= x; q -= x; }
      p.lots = p.lots.filter(l => l.q > 0);
    };
    const lot = (p, q, exp, ref) => { if (/^\d{4}-\d\d-\d\d$/.test(exp || '')) { (p.lots ||= []).push({ q, exp, ref }); p.lots.sort((a, b) => a.exp < b.exp ? -1 : 1); } };
    const box = o => o.via === 'bank' ? 'bank' : 'cash';
    const setAvg = p => { if (p.qty > 0) p.avg = p.val * 1000 / p.qty; };
    const basis = (p, r) => { if (p.usd && r && p.price && !p.mult) p.mult = p.price / (p.usd * r); };
    const setPrice = (o, p, price, why) => {
      if (price === p.price) return;
      S.prices.push({ t: o.t, pid: p.id, from: p.price, to: price, why, rate: S.rate });
      p.price = price;
    };

    const H = {
      cfg(o) { Object.assign(S.cfg, o.v); },
      product(o) {
        const v = o.v, old = S.products[v.id];
        const p = S.products[v.id] = Object.assign(old || { qty: 0, val: 0, avg: 0, usd: 0, mult: 0, price: 0, sold: 0, last: 0 }, v, { price: old ? old.price : 0 });
        if (v.price != null) { const ch = int(v.price) !== p.price; setPrice(o, p, int(v.price), 'تعديل'); if (ch) p.mult = 0; }
        basis(p, S.rate);
      },
      party(o) { S.parties[o.v.id] = Object.assign(S.parties[o.v.id] || { bal: 0 }, o.v); },
      forget(o) { const p = S.parties[o.party]; if (!p || p.bal) throw Error('balance'); p.name = 'اسم محذوف'; p.phone = ''; p.gone = true; },
      open(o) {
        const p = P(o.pid), q = int(o.q), c = int(o.c), d = put(p, q, c);
        post(o, { inv: c - d, cogs: d, capital: -c });
        cost(p, q, c, o.rate); lot(p, q, o.exp, o.id);
      },
      buy(o) {
        let total = 0, d = 0;
        for (const l of o.lines) P(l.pid);
        for (const l of o.lines) { const p = P(l.pid); total += int(l.c); d += put(p, int(l.q), int(l.c)); cost(p, int(l.q), int(l.c), o.rate); lot(p, int(l.q), l.exp, o.id); }
        const paid = int(o.paid);
        post(o, { inv: total - d, cogs: d, [box(o)]: -paid, ap: paid - total }, o.party, total - paid);
        S.buys[o.id] = Object.assign({}, o, { total, lines: o.lines.map(l => Object.assign({}, l, { rq: 0, rc: 0 })), returned: 0 });
      },
      sale(o) {
        let sub = 0, cogs = 0, misc = 0; const lines = [];
        for (const l of o.lines) P(l.pid);
        for (const l of o.lines) {
          const p = P(l.pid), c = take(p, int(l.q)); sub += int(l.a); cogs += c; if (p.misc) misc += int(l.a);
          p.sold += int(l.q); p.last = o.t; lines.push(Object.assign({}, l, { cost: c, rq: 0, ra: 0, rc: 0 }));
        }
        const disc = int(o.disc), net = sub - disc, paid = int(o.paid), bank = Math.min(paid, int(o.bank));
        post(o, { cash: paid - bank, bank, ar: net - paid, sales: -sub, disc, cogs, inv: -cogs }, o.party, net - paid); S.journal[S.journal.length - 1].misc = misc;
        S.sales[o.id] = Object.assign({}, o, { lines, sub, disc, net, paid, cogs, returned: 0 });
      },
      ret(o) {
        const s = S.sales[o.ref]; if (!s || S.voided[o.ref]) throw Error('no sale');
        let amt = 0, back = 0, bad = 0, dd = 0, misc = 0;
        for (const r of o.lines) {
          const l = s.lines[r.i], q = Math.min(int(r.q), l.q - l.rq); if (q <= 0) continue;
          const full = Math.round(l.a - (s.sub ? s.disc * l.a / s.sub : 0)), end = q === l.q - l.rq;
          const a = end ? full - l.ra : Math.round(full * q / l.q), c = end ? l.cost - l.rc : Math.round(l.cost * q / l.q);
          l.rq += q; l.ra += a; l.rc += c; amt += a; if (P(l.pid).misc) misc -= a;
          if (r.ok) { back += c; const p = P(l.pid); dd += put(p, q, c); p.sold -= q; } else bad += c;
        }
        const cash = o.via === 'cash' || !S.parties[s.party];
        post(o, { returns: amt, [cash ? 'cash' : 'ar']: -amt, inv: back - dd, cogs: dd - back - bad, shrink: bad }, cash ? null : s.party, -amt); S.journal[S.journal.length - 1].misc = misc;
        s.returned += amt; o.amt = amt;
      },
      pay(o) { // قبض من زبون أو دفع لمورد
        const a = int(o.amt), p = S.parties[o.party]; if (!p) throw Error('no party');
        post(o, p.kind === 'c' ? { [box(o)]: a, ar: -a } : { [box(o)]: -a, ap: a }, o.party, -a);
      },
      debt(o) { // دين قديم من الدفتر الورقي: لا يُحسب بيعاً ولا ربحاً
        const a = int(o.amt), p = S.parties[o.party]; if (!p || a <= 0) throw Error('no party');
        post(o, p.kind === 'c' ? { ar: a, capital: -a } : { ap: -a, capital: a }, o.party, a);
      },
      exp(o) { const a = int(o.amt); post(o, { exp: a, [o.due ? 'due' : box(o)]: -a }); if (o.due) S.bills[o.id] = { id: o.id, cat: o.cat, amt: a, day: o.day, note: o.note, t: o.t, paid: '' }; },
      bill(o) { const b = S.bills[o.ref]; if (!b || b.paid || S.voided[o.ref]) throw Error('no bill'); post(o, { due: b.amt, [box(o)]: -b.amt }); b.paid = o.id; o.amt = b.amt; },
      move(o) { const a = int(o.amt); if (a <= 0) throw Error('amount'); post(o, o.to === 'bank' ? { bank: a, cash: -a } : { cash: a, bank: -a }); },
      draw(o) { const a = int(o.amt); post(o, { draw: a, [box(o)]: -a }); },
      capital(o) { const a = int(o.amt); post(o, { [box(o)]: a, capital: -a }); },
      worker(o) { S.workers[o.v.id] = Object.assign(S.workers[o.v.id] || {}, o.v); },
      bret(o) { // إرجاع للمورد بسعر الشراء الأصلي، والفرق عن المتوسط يذهب لتكلفة البضاعة
        const b = S.buys[o.ref]; if (!b || S.voided[o.ref]) throw Error('no buy');
        let amt = 0, k = 0;
        for (const r of o.lines) {
          const l = b.lines[r.i], q = Math.min(int(r.q), int(l.q) - l.rq); if (q <= 0) continue;
          const c = q === int(l.q) - l.rq ? int(l.c) - l.rc : Math.round(int(l.c) * q / int(l.q));
          l.rq += q; l.rc += c; amt += c; k += take(P(l.pid), q);
        }
        if (!amt && !k) throw Error('empty');
        const cash = o.via === 'cash' || !S.parties[b.party];
        post(o, { inv: -k, cogs: k - amt, [cash ? 'cash' : 'ap']: amt }, cash ? null : b.party, -amt); b.returned += amt; o.amt = amt;
      },
      count(o) {
        let v = 0;
        for (const l of o.lines) {
          const p = P(l.pid), d = int(l.d);
          if (d < 0) v += take(p, -d); else if (d > 0) { const c = Math.round(d * p.avg / 1000); v -= c - put(p, d, c); }
        }
        // put قد يعيد فرقاً عند الرصيد السالب، فيُحسب من تغيّر القيمة الفعلي
        post(o, { inv: -v, shrink: v });
      },
      shift(o) { const d = int(o.actual) - int(o.expected); S.shifts.push(Object.assign({ d }, o)); post(o, { cash: d, cashdiff: -d }); },
      rate(o) { S.rates.push({ t: o.t, id: o.id, from: S.rate, to: o.rate }); S.rate = Number(o.rate) || S.rate; },
      prices(o) {
        const items = [];
        for (const i of o.items) { const p = P(i.pid); items.push({ pid: p.id, from: p.price, to: int(i.price) }); setPrice(o, p, int(i.price), o.why || 'سعر الصرف'); }
        S.batches.push({ id: o.id, t: o.t, items, rate: S.rate, why: o.why });
      },
      void(o) {
        const r = S.ops[o.ref]; if (!r || S.voided[o.ref]) throw Error('bad void');
        const j = S.entry[o.ref], e = {}; if (!j) throw Error('no entry');
        for (const k in j.e) e[k] = -j.e[k];
        if (r.k === 'sale') {
          const s = S.sales[r.id]; if (s.returned || s.lines.some(l => l.rq)) throw Error('has returns');
          let d = 0; for (const l of s.lines) { const p = P(l.pid); d += put(p, l.q, l.cost); p.sold -= l.q; }
          e.inv -= d; e.cogs += d;
        } else if (r.k === 'buy') {
          if (S.buys[r.id].returned) throw Error('has returns');
          let c = 0; for (const l of r.lines) c += take(P(l.pid), int(l.q), r.id);
          const total = S.buys[r.id].total; e.inv = -c; e.cogs = c - total;
        } else if (r.k === 'exp' && S.bills[r.id]) { if (S.bills[r.id].paid) throw Error('paid'); S.bills[r.id].gone = true; }
        else if (r.k === 'bill') S.bills[r.ref].paid = '';
        else if (!['pay', 'exp', 'draw', 'capital', 'debt', 'move'].includes(r.k)) throw Error('cannot void');
        const jv = { t: o.t, id: o.id, k: 'void' }; post(jv, e, j.party, -j.amt);
        S.journal[S.journal.length - 1].cat = j.cat; S.journal[S.journal.length - 1].misc = -j.misc || 0;
        S.voided[o.ref] = o;
      }
    };
    function cost(p, q, c, rate) { p.lastCost = c * 1000 / q; const r = Number(rate) || 0; if (r) { p.usd = p.lastCost / r; p.usdRate = r; basis(p, r); } }

    const run = o => {
      try { if (!Object.hasOwn(H, o.k)) throw Error('unknown'); H[o.k](o); S.ops[o.id] = o; S.list.push(o); S.lastT = o.t; return true; }
      catch (e) { S.skipped.push({ o, why: e.message }); S.list.push(o); return false; }
    };
    ops.forEach(run);
    // إضافة عملية جديدة دون إعادة الحساب من البداية؛ false يعني أن الحالة يجب إعادة بنائها
    S.apply = o => o.t >= S.lastT && !seen.has(o.id) && !!seen.add(o.id) && run(o);
    return S;
  }

  // الأرباح والخسائر لفترة [from, to)
  function profit(S, from, to) {
    const r = { sales: 0, disc: 0, returns: 0, cogs: 0, exp: 0, shrink: 0, cashdiff: 0, misc: 0, cats: {} };
    for (const j of S.journal) if (j.t >= from && j.t < to) {
      for (const k in r) if (k !== 'cats' && k !== 'misc' && j.e[k]) r[k] += j.e[k];
      r.misc += j.misc || 0;
      if (j.e.exp) r.cats[j.cat || 'أخرى'] = (r.cats[j.cat || 'أخرى'] || 0) + j.e.exp;
    }
    r.sales = -r.sales || 0; r.net = r.sales - r.disc - r.returns; r.gross = r.net - r.cogs;
    r.profit = r.gross - r.exp - r.shrink - r.cashdiff; return r;
  }

  function balance(S) {
    const a = S.acc, own = -a.capital - a.draw, kept = -(a.sales + a.disc + a.returns + a.cogs + a.exp + a.shrink + a.cashdiff);
    return { bank: a.bank, due: -a.due, cash: a.cash, inv: a.inv, ar: a.ar, ap: -a.ap, capital: -a.capital, draw: a.draw, kept, equity: own + kept, ok: a.cash + a.bank + a.inv + a.ar + a.ap + a.due === own + kept };
  }

  // السعر المقترح: تكلفة الاستبدال بالسعر المعتمد × نسبة السعر الأصلية (أو هامش محدد)
  function suggest(S, p, rate) {
    rate = rate || S.rate; if (!p.usd || !rate) return 0;
    const m = p.margin ? 1 + p.margin / 100 : p.mult; if (!m) return 0;
    const step = S.cfg.round || 1; return Math.max(step, Math.round(p.usd * rate * m / step) * step);
  }
  // توزيع مبلغ على بنود بنسبة قيمها دون ضياع أي قرش
  function spread(vals, total) {
    const s = vals.reduce((a, b) => a + b, 0); let cum = 0, done = 0;
    return vals.map((v, i) => { cum += v; const upto = i === vals.length - 1 ? total : s ? Math.round(total * cum / s) : 0, x = upto - done; done = upto; return x; });
  }
  root.Daftar = { replay, profit, balance, suggest, spread };
})(typeof window !== 'undefined' ? window : globalThis);
