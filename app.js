{
const D = window.Daftar, $ = s => document.querySelector(s), m = $('#m'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const H = Plat.hosted, IOS = !H && !Plat.native && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)), APP = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem('daftar.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('daftar.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const CATS = ['المعلبات والمواد المحفوظة', 'أغذية الأطفال', 'العصائر', 'المشروبات الباردة', 'المشروبات الساخنة', 'الزيوت والدهون', 'الشاي والقهوة', 'السكر', 'الأرز والحبوب', 'الطحين والمواد التموينية', 'الخبز والمخبوزات', 'الألبان والأجبان', 'اللحوم والمواد المبردة', 'المجمدات', 'الحلويات والسكاكر', 'البسكويت والوجبات الخفيفة', 'مواد التنظيف', 'العناية الشخصية', 'الورقيات والمناديل', 'مستلزمات المنزل', 'منتجات أخرى'];
const EXPS = ['إيجار', 'كهرباء', 'ماء', 'أجور العمال', 'نقل', 'شحن', 'صيانة', 'اتصالات وإنترنت', 'أكياس وتغليف', 'مصاريف إدارية', 'مصاريف أخرى'];
const UNITS = ['قطعة', 'كيلو', 'ليتر', 'باكيت', 'ربطة', 'عبوة', 'حبة'];
const REASONS = ['جرد', 'تالف', 'منتهي الصلاحية', 'ضياع', 'استهلاك شخصي', 'خطأ إدخال'];
const QUICK = ['قطعة', 'كيلو', 'ليتر'];
const IC = { cash: 'M3 6h18v12H3zM12 9a3 3 0 100 6 3 3 0 000-6M6 9v6M18 9v6', home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', sell: 'M3 4h3l2 12h11l2-9H7M10 20h.01M17 20h.01', stock: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', debts: 'M5 3h14v18H5zM9 3v18M12 8h4M12 12h4', more: 'M4 6h16M4 12h16M4 18h16' };

/* ---------- الحالة والحفظ ---------- */
let map = new Map((H ? LS.get('ops', []) || [] : []).map(o => [o.id, o])), saved = new Set(), pending = new Set(LS.get('pending', []));
let S = D.replay([...map.values()]), demo = false, view = LS.get('view', 'home'), sheet = null, find = '', dbState = 'wait';
let cart = LS.get('cart', null) || { lines: [], disc: 0, party: '' }, held = LS.get('held', []), buy = LS.get('buy', null) || { lines: [], party: '' };
let role = LS.get('role', { who: 'owner', name: '' }), pin = LS.get('pin', null), drv = LS.get('drive', { on: false, last: 0, n: 0 }), fileAt = LS.get('fileAt', 0);
if (pin && role.who === 'owner') role = { who: 'worker', name: LS.get('seller', 'البائع') };
let code = LS.get('code', ''); if (!code) { code = Math.random().toString(36).slice(2, 4).toUpperCase(); LS.set('code', code); }
const owner = () => role.who === 'owner';
let balAt = '', per = 'today', from = '', to = '', stockF = 'all', debtK = 'c';

function persist() {
  if (demo) { LS.set('demo', [...map.values()]); return; }
  if (!H) {
    const l = [...map.values()].filter(o => !saved.has(o.id)); if (!l.length) return; l.forEach(o => saved.add(o.id));
    Plat.local.put(l).then(() => navigator.storage?.persist?.()).catch(() => { l.forEach(o => saved.delete(o.id)); toast('انتبه: ما انحفظت على الجهاز. فضّي مساحة ونزّل نسخة احتياطية'); });
    return;
  }
  const ok = LS.set('ops', [...map.values()]) && LS.set('pending', [...pending]);
  if (!ok && dbState !== 'on') toast('ذاكرة المتصفح ما عم تحفظ. نزّل نسخة احتياطية من «المزيد»');
}
const drafts = () => { if (!demo) { LS.set('cart', cart); LS.set('held', held); LS.set('buy', buy); } };
const WORKER = ['sale', 'pay', 'shift', 'party'], NEED = { ret: 'ret', exp: 'exp', count: 'count', product: 'prod' };
const PERMS = [['disc', 'يعمل خصم'], ['ret', 'يرجّع بضاعة من زبون'], ['exp', 'يسجل مصروف'], ['count', 'يعدّل الكميات والجرد'], ['prod', 'يضيف منتج جديد']];
const can = p => { if (owner()) return true; const w = S.workers[role.id]; return !!w && !w.off && !!w.perms?.[p]; };
let bulk = false, countCat = '', counted = LS.get('counted', {}) || {}, draftPic = null;
function add(k, o) {
  if (!owner() && !WORKER.includes(k) && !(NEED[k] && can(NEED[k]))) { toast('هالعملية لصاحب المتجر بس'); return null; }
  const op = { id: uid(), k, t: Math.max(Date.now(), Math.min(S.lastT + 1, Date.now() + 6e4)), by: owner() ? 'صاحب المتجر' : role.name, ...o };
  if (S.apply(op)) map.set(op.id, op);
  else { const next = D.replay([...map.values(), op]); if (next.skipped.some(x => x.o.id === op.id)) { S = D.replay([...map.values()]); toast('ما قدرنا نسجل العملية. راجع البيانات'); return null; } map.set(op.id, op); S = next; }
  if (demo) { if (!bulk) persist(); } else { if (H) pending.add(op.id); if (!bulk) { persist(); H ? flush() : soon(); } }
  return op;
}

/* ---------- Google Drive صاحب المحل (النسخة المركّبة) ---------- */
let soonT, dBusy = false;
const soon = () => { clearTimeout(soonT); if (drv.on && (Plat.native || Plat.drive.live())) soonT = setTimeout(() => driveSync(true), 60000); status(); };
function mergeOps(l) { const t = demo ? real : map; let n = 0; for (const o of l) if (o && typeof o.id === 'string' && !t.has(o.id)) { t.set(o.id, o); n++; } if (n && !demo) { scrub(); S = D.replay([...map.values()]); persist(); } return n; }
// بعد حذف بيانات زبون: نمسح اسمه ورقمه من العمليات القديمة نفسها
function scrub() { const g = new Set([...map.values()].filter(o => o.k === 'forget').map(o => o.party)); if (g.size) for (const o of map.values()) if (o.k === 'party' && g.has(o.v?.id) && (o.v.name !== 'اسم محذوف' || o.v.phone)) { map.set(o.id, { ...o, v: { ...o.v, name: 'اسم محذوف', phone: '' } }); saved.delete(o.id); } }
async function driveSync(quiet) {
  if (dBusy || demo || !S.cfg.sid) return false; dBusy = true; status();
  try { if (!await Plat.drive.quiet()) throw Error('expired'); const n = await Plat.drive.sync({ sid: S.cfg.sid, name: S.cfg.name, device: code, merge: mergeOps, get: () => [...map.values()] }); drv = { on: true, last: Date.now(), n }; LS.set('drive', drv); if (!quiet) toast('انحفظت نسخة بـ Google Drive'); return true; }
  catch (e) { if (!quiet) toast(driveErr(e)); return false; } finally { dBusy = false; status(); if (!dlg.open && !m.contains(document.activeElement)) draw(); }
}
const driveErr = e => ({ offline: 'ما في نت، أو Google مو متاح من شبكتك. بياناتك محفوظة على الجهاز', denied: 'لازم توافق على صلاحية ملفات التطبيق', closed: 'تسكّرت نافذة Google قبل ما يكمل الربط', expired: 'خلصت الجلسة. اضغط مرة ثانية', full: 'مساحة Google Drive ممتلئة', setup: 'ربط Google لسا مو مجهّز للتطبيق. لازم يتسجّل بـ Google Cloud' })[e.message] || (/^google/.test(e.message) ? 'Google ما قبل الربط (' + e.message + ')' : '') || 'ما اكتمل النسخ. بياناتك محفوظة على الجهاز، جرّب بعد شوي';
const lastBackup = () => Math.max(drv.last, fileAt), stale = () => !demo && !H && S.list.length > 8 && Date.now() - lastBackup() > (drv.on ? 1 : 3) * 864e5;

/* ---------- المزامنة: كل جهاز يكتب بصفحاته الخاصة فقط، ومعرّف العملية يمنع التكرار ---------- */
let real = null, db, writer = '', chunkNo = 0, mine = [], busy = false, ready = false;
async function connect() {
  if (!H) { dbState = 'off'; return status(); }
  try { db = await window.claude?.use?.('db'); } catch { }
  if (!db) { dbState = 'off'; return status(); }
  writer = await new Promise(r => {
    const own = LS.get('writer', '') || uid(); LS.set('writer', own);
    if (!navigator.locks) return r(uid());
    navigator.locks.request('daftar-writer', { ifAvailable: true }, l => { r(l ? own : uid()); return l && new Promise(() => { }); }).catch(() => r(uid()));
  });
  db.collection('ops').limit(1000).onSnapshot(q => {
    const sure = !q.metadata.fromCache; let fresh = 0, top = -1, topList = [];
    for (const d of q.docs) {
      const list = d.data()?.list; if (!Array.isArray(list)) continue;
      for (const o of list) if (o && typeof o.id === 'string') { { const to = demo ? real : map; if (!to.has(o.id)) { to.set(o.id, structuredClone(o)); fresh++; } } if (sure && !d.metadata.hasPendingWrites) pending.delete(o.id); }
      const [w, n] = [d.id.slice(0, d.id.lastIndexOf('-')), +d.id.slice(d.id.lastIndexOf('-') + 1)];
      if (sure && w === writer && n > top) { top = n; topList = list; }
    }
    if (sure && !ready) { ready = true; dbState = 'on'; if (top >= 0) { chunkNo = top; mine = topList.slice(); } }
    if (!demo) { if (fresh) { S = D.replay([...map.values()]); persist(); if (!dlg.open && !m.contains(document.activeElement)) draw(); } else if (sure) persist(); if (sure && m.querySelector('.soft') && !nav.children.length) draw(); }
    status(); if (sure) flush();
  }, () => { dbState = 'off'; ready = false; status(); draw(); });
}
async function flush() {
  if (!ready || busy || demo || !pending.size) return status();
  busy = true;
  try {
    const have = new Set(mine.map(o => o.id)), todo = [...pending].filter(i => map.has(i) && !have.has(i)).map(i => map.get(i)).filter((n => o => (n += JSON.stringify(o).length) < 60000 || n === JSON.stringify(o).length)(0));
    if (mine.length + todo.length > 200 || JSON.stringify(mine).length > 60000) { chunkNo++; mine = []; }
    const list = mine.concat(todo); await db.doc('ops/' + writer + '-' + chunkNo).set({ list: JSON.parse(JSON.stringify(list)) });
    mine = list; list.forEach(o => pending.delete(o.id)); persist(); dbState = 'on';
  } catch (e) { dbState = e?.code === 'quota_exceeded' ? 'full' : e?.code === 'invalid_argument' ? 'deny' : 'late'; }
  busy = false; status(); if (pending.size && dbState === 'on') flush();
}
setInterval(() => pending.size && flush(), 20000); addEventListener('online', flush);
function status() {
  if (!H && !demo) { $('#sync').textContent = dBusy ? 'عم ينسخ…' : !owner() ? '' : drv.last ? (drv.last >= day() ? 'انحفظ اليوم' : 'آخر نسخة ' + new Date(drv.last).getDate() + '/' + (new Date(drv.last).getMonth() + 1)) : 'محفوظ عالجهاز'; return; }
  $('#sync').textContent = demo ? 'تجربة' : pending.size && !['on', 'off', 'wait'].includes(dbState) ? pending.size + ' بانتظار المزامنة' : { on: pending.size ? 'عم يحفظ…' : 'محفوظ', wait: '', off: 'محفوظ عالجهاز', late: 'بانتظار الاتصال', full: 'المساحة ممتلئة', deny: 'للمشاهدة فقط' }[dbState];
}

/* ---------- أرقام وتواريخ ---------- */
const K = () => S.cfg.cur === 'old' ? 1 : 100;
const num = v => { v = String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[,٬\s]/g, ''); const x = Number(v); return v !== '' && Number.isFinite(x) ? x : NaN; };
const q$ = v => { const x = num(v); return Number.isNaN(x) ? 0 : Math.max(0, Math.round(x * K())); };
const plain = q => String(q / K());
const M = q => `<span class="n${q < 0 ? ' red' : ''}">${txt(q)}</span>`, txt = q => ((Math.round(q) || 0) / K()).toLocaleString('en-US', { maximumFractionDigits: 2 });
const Q = q => (q / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 });
const cur = () => S.cfg.cur === 'old' ? 'ل.س قديمة' : 'ل.س';
const day = (d = new Date(), n = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
const when = t => new Date(t).toLocaleString('ar-SY-u-nu-latn', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const iso = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, 0) + '-' + String(d.getDate()).padStart(2, 0); };
const rateTxt = r => (r / K()).toLocaleString('en-US', { maximumFractionDigits: 2 });
function range() {
  const n = new Date();
  if (per === 'custom') { const p = s => { const [y, a, b] = s.split('-').map(Number); return new Date(y, a - 1, b); }; return [from ? day(p(from)) : 0, to ? day(p(to), 1) : 9e15]; }
  return { today: [day(), 9e15], yest: [day(n, -1), day()], week: [day(n, -6), 9e15], month: [new Date(n.getFullYear(), n.getMonth(), 1).getTime(), 9e15], year: [new Date(n.getFullYear(), 0, 1).getTime(), 9e15], all: [0, 9e15] }[per];
}
let tt; function toast(s) { const t = $('#toast'); t.textContent = s; t.hidden = false; try { t.hidePopover(); t.showPopover(); } catch { } clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; try { t.hidePopover(); } catch { } }, 3500); }

/* ---------- قطع الواجهة ---------- */
const prods = () => Object.values(S.products).filter(p => !p.off && !p.misc).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
const people = k => Object.values(S.parties).filter(p => p.kind === k && !p.gone).sort((a, b) => b.bal - a.bal || a.name.localeCompare(b.name, 'ar'));
const li = (t, sub, v, a, x) => `<${a ? 'button data-a="' + a + '" data-x="' + esc(x) + '"' : 'div'}><span class="g">${esc(t)}${sub ? `<small>${sub}</small>` : ''}</span>${v === '' ? '' : `<strong>${v}</strong>`}</${a ? 'button' : 'div'}>`;
const fld = (id, label, val = '', at = '') => `<label class="f" for="${id}">${label}<input id="${id}" value="${esc(val)}" ${at}></label>`;
const NUM = 'inputmode="decimal" autocomplete="off"';
const sel = (id, label, opts, v) => `<label class="f" for="${id}">${label}<select id="${id}">${opts.map(o => { const [k, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
const btn = (a, t, c = '', x = '') => `<button class="b ${c}" data-a="${a}" data-x="${esc(x)}">${t}</button>`;
const seg = (a, list, v) => `<div class="seg">${list.map(([k, t]) => `<button data-a="${a}" data-x="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
const empty = t => `<div><span class="g soft">${t}</span></div>`;
const back = t => `<div class="row" style="margin-bottom:12px"><button class="b" data-a="go" data-x="${['count', 'order'].includes(view) ? 'stock' : view === 'buy' ? 'home' : 'more'}">رجوع</button><h2 class="g">${t}</h2></div>`;
const pic = p => /^data:image\/jpeg;base64,[\w+/=]+$/.test(p.img || '') ? `<img src="${p.img}" alt="" loading="lazy">` : '';
const hits = f => { f = f.trim().toLowerCase(); const w = f.split(/\s+/); return prods().filter(p => !f || (p.codes || []).includes(f) || w.every(x => (p.name + ' ' + (p.cat || '')).toLowerCase().includes(x))); };
const same = (a, b) => { const f = z => /^0\d{12}$/.test(z) ? z.slice(1) : z; return !!a && f(a) === f(b); };
const byCode = c => { c = c.trim(); for (const p of prods()) { if (c && same(p.packCode, c) && p.pack) return [p, 'p']; if (c && (p.codes || []).some(z => same(z, c))) return [p, 'b']; } return null; };
const price = (p, u) => u === 'p' ? p.packPrice || Math.round(p.price * p.pack) : p.price;

/* ---------- الشاشات ---------- */
const V = {
  home() {
    const r = D.profit(S, day(), 9e15), a = S.acc, low = prods().filter(p => p.min && p.qty <= p.min * 1000), late = people('c').filter(p => p.limit && p.bal > p.limit), o = owner();
    const steps = [[prods().length > 0, 'ضيف أول منتج', 'prod', ''], [S.list.some(x => x.k === 'debt') || S.list.length > 40, 'انقل الديون القديمة من الدفتر الورقي', 'old', 'c'], [S.list.some(x => x.k === 'sale'), 'جرّب أول بيعة', 'go', 'sell'], ...(H ? [] : [[!!lastBackup(), 'فعّل النسخة الاحتياطية', 'go', 'safe']])], left = steps.filter(x => !x[0]);
    return `${demo ? `<div class="note" style="margin:0 0 14px"><b>هاي تجربة بأرقام وهمية.</b> بتضل محفوظة لحتى تطلع منها.<div class="sp"></div>${btn('enddemo', 'خلصت التجربة، افتح محلي', 'w')}</div>` : ''}<button class="huge" data-a="go" data-x="sell"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC.sell}"/></svg>بيع</button>
    <div class="tiles">${(o ? [['go', 'buy', 'وصلت بضاعة', IC.stock], ['go', 'debts', 'الديون', IC.debts], ['exp', '', 'مصروف', IC.cash]] : [['pay', 'c', 'قبض دين', IC.debts], ['go', 'stock', 'الأسعار', IC.stock], can('exp') ? ['exp', '', 'مصروف', IC.cash] : ['shift', '', 'إغلاق الوردية', IC.cash]]).map(([a, x, t, i]) => `<button data-a="${a}" data-x="${x}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${i}"/></svg>${t}</button>`).join('')}</div>
    ${o && left.length && !demo ? `<h3 class="sec">${left.length === steps.length ? 'ابدأ من هون' : 'باقي خطوات'}</h3><div class="led" style="margin-top:8px">${left.map(x => li(x[1], '', '‹', x[2], x[3])).join('')}</div>` : ''}
    ${o && stale() && (lastBackup() || demo) ? `<div class="note"><b>آخر نسخة احتياطية: ${lastBackup() ? when(lastBackup()) : 'ما في'}</b><div class="sp"></div>${btn(drv.on ? 'driveNow' : 'go', drv.on ? 'احفظ نسخة هلق' : 'احمِ بياناتك', 'p w', 'safe')}</div>` : ''}
    ${o ? `<div class="big sec">${[['المصاري', a.cash + a.bank, 'go', 'cash'], ['البضاعة', a.inv, 'go', 'stock'], [r.profit < 0 ? 'خسارة اليوم' : 'ربح اليوم', Math.abs(r.profit), 'go', 'profit'], ['ديون الناس إلنا', a.ar, 'debts', 'c']].map(([t, v, c, x]) => `<button data-a="${c}" data-x="${x}"><span>${t}</span><b>${txt(v)}</b></button>`).join('')}</div>
    ${r.misc ? `<p class="soft" style="margin-top:6px">الربح تقريبي: في بيع ${txt(r.misc)} بدون صنف، فتكلفته مو محسوبة.</p>` : ''}<div class="led" style="margin-top:14px">${li('بعنا اليوم', '', M(r.net), 'daysum', '')}${li('علينا للموردين', '', M(-a.ap), 'debts', 's')}${a.due ? li('فواتير لازم ندفعها', '', M(-a.due), 'go', 'cash') : ''}</div>` : `<div class="big sec" style="grid-template-columns:1fr"><div><span>بعت اليوم</span><b>${txt(mySales())}</b></div></div>`}
    ${o ? alerts() : ''}
    ${low.length ? `<h3 class="sec">قاربت تخلص</h3><div class="led" style="margin-top:8px">${low.slice(0, 6).map(p => li(p.name, '', `<span class="n red">${Q(p.qty)}</span> <span class="soft">${esc(p.unit)}</span>`, o ? 'prod' : '', p.id)).join('')}</div>` : ''}
    ${late.length && o ? `<h3 class="sec">زبائن تجاوزوا حد الدين</h3><div class="led" style="margin-top:8px">${late.map(p => li(p.name, 'الحد ' + txt(p.limit), M(p.bal), 'party', p.id)).join('')}</div>` : ''}`;
  },
  sell() {
    return `<div class="sell"><section><div class="row"><input class="q g" id="find" placeholder="اسم المنتج أو الباركود" aria-label="بحث" value="${esc(find)}" autocomplete="off">${btn('scan', 'مسح', '', 'sell')}</div><div style="margin-top:10px">${btn('amount', 'بيع مبلغ بدون صنف', 'w')}</div><div id="hits"></div></section><section class="cart" id="cart">${V.cart()}</section></div>`;
  },
  cart() {
    const t = totals();
    return `<div class="row"><h2 class="g">الفاتورة</h2>${cart.lines.length ? btn('hold', 'تعليق') : ''}${held.length ? btn('held', 'المعلّقة ' + held.length) : ''}</div>
    <div class="led" style="margin-top:8px">${cart.lines.map((l, i) => { const p = S.products[l.pid]; if (!p) return ''; const over = l.n * (l.u === 'p' ? p.pack : 1) * 1000 > p.qty && !p.misc;
      return `<div style="flex-wrap:wrap"><span class="g" style="flex-basis:55%">${esc(p.name)}<small>${p.pack ? `<button class="b" style="min-height:44px;padding:2px 10px" data-a="unit" data-x="${i}">${esc(l.u === 'p' ? p.packName : p.unit)} · تبديل</button> ` : ''}${txt(l.price)} ${over ? `<span class="red">· الموجود ${Q(p.qty)}</span>` : ''}${owner() && p.avg && l.price < p.avg * (l.u === 'p' ? p.pack : 1) ? '<span class="red"> · أقل من التكلفة</span>' : ''}</small></span><strong id="lt${i}">${M(Math.round(l.n * l.price))}</strong>
      <span class="row" style="width:100%"><span class="step g"><button data-a="dec" data-x="${i}" aria-label="تنقيص">−</button><input id="qty${i}" data-qty="${i}" value="${l.n}" ${NUM} aria-label="الكمية"><button data-a="inc" data-x="${i}" aria-label="زيادة">+</button></span>${owner() ? `<button class="b" style="min-height:44px" data-a="lprice" data-x="${i}">السعر</button>` : ''}<button class="x" data-a="rm" data-x="${i}" aria-label="حذف">✕</button></span></div>`; }).join('') || empty('اختر منتج ليبدأ البيع')}</div>
    ${cart.lines.length ? `<div class="pay"><div class="row"><span class="g">المجموع</span><strong style="font-size:34px" id="tot">${M(t.net)}</strong></div><div class="row" style="margin-top:8px">${btn('cashsale', 'دفع نقدي', 'p g')}${btn('checkout', 'دين أو شام كاش', 'g')}</div></div>` : ''}`;
  },
  stock() {
    const o = owner();
    return `<div class="row"><input class="q g" id="find" placeholder="دوّر على منتج" aria-label="بحث" value="${esc(find)}" autocomplete="off">${btn('scan', 'مسح', '', 'stock')}</div><div class="row wrap" style="margin-top:10px">${can('prod') ? btn('prod', 'منتج جديد', 'p') : ''}${can('count') ? btn('go', 'جرد', '', 'count') : ''}${o ? btn('go', 'شو لازم نشتري؟', '', 'order') : ''}</div>
    <div style="margin-top:8px">${seg('stockF', [['all', 'الكل'], ['low', 'قارب يخلص'], ['top', 'الأكثر مبيعاً'], ['exp', 'قربت تنتهي'], ['dead', 'راكد 30 يوم']], stockF)}</div><div class="led" id="hits" style="margin-top:8px"></div>`;
  },
  debts() {
    const k = owner() ? debtK : 'c', l = people(k), sum = l.reduce((a, p) => a + p.bal, 0);
    return `${owner() ? seg('debts', [['c', 'الزبائن'], ['s', 'الموردون']], k) : ''}<div class="row" style="margin:12px 0"><h2 class="g">${k === 'c' ? 'إلنا' : 'علينا'} ${M(sum)}</h2>${btn('partyEdit', k === 'c' ? 'زبون جديد' : 'مورد جديد', 'p', k)}</div>${owner() ? btn('old', 'دين قديم من الدفتر الورقي', 'w', k) + '<div class="sp"></div>' : ''}<div class="led">${l.map(p => li(p.name, p.bal > 0 && p.since && Date.now() - p.since > 864e5 ? 'من ' + Math.floor((Date.now() - p.since) / 864e5) + ' يوم' : esc(p.phone || ''), M(p.bal), 'party', p.id)).join('') || empty(k === 'c' ? 'ما في زبائن مسجلين' : 'ما في موردين مسجلين')}</div>`;
  },
  more() {
    const o = owner();
    const L = l => `<div class="led">${l.map(([k, t, s]) => li(t, s, '‹', 'go', k)).join('')}</div>`;
    if (!o) return L([['inv', 'فواتيري', ''], ['help', 'كيف بستعمله؟', '']]) + `<div class="sp"></div>${can('count') ? btn('go', 'جرد البضاعة', 'w', 'count') + '<div class="sp"></div>' : ''}${btn('role', 'تبديل المستخدم', 'p w')}`;
    return L([['cash', 'الصندوق', 'المصاري الداخلة والطالعة'], ['profit', 'الأرباح', 'ربحت ولا خسرت'], ['inv', 'الفواتير', 'مشاركة، إرجاع، إلغاء'], ['reports', 'شو أكتر شي بينباع؟', 'الأصناف والأرباح والعمال'], ['safe', 'حماية البيانات', 'النسخة الاحتياطية و Google Drive'], ['set', 'الإعدادات', ''], ['help', 'كيف بستعمله؟', '']]) + `<details class="sec"><summary>أدوات إضافية</summary>${L([['rate', 'الدولار والأسعار', 'اقتراح أسعار جديدة'], ['workers', 'العمال', 'رمز وصلاحيات لكل عامل'], ['balance', 'شو بيملك المحل', ''], ['log', 'سجل النشاط', 'مين عمل شو وإيمتى']])}</details>` + (demo ? `<div class="note">هاي بيانات تجريبية، والخروج منها بيمسحها.<div class="sp"></div>${btn('enddemo', 'خروج من التجربة', 'p')}</div>` : pin ? `<div class="sp"></div>${btn('lock', 'قفل: وضع البيع فقط', 'w')}` : '');
  },
  buy() {
    const sub = buy.lines.reduce((a, l) => a + l.c, 0), past = Object.values(S.buys).sort((a, b) => b.t - a.t).slice(0, 30);
    return back('شراء بضاعة') + `${sel('bparty', 'المورد', [['', 'بدون مورد (دفع كامل)'], ...people('s').map(p => [p.id, p.name])], buy.party)}<div class="row wrap" style="margin:12px 0">${btn('partyEdit', 'مورد جديد', '', 's')}${btn('bpick', 'إضافة صنف', 'p')}</div>
    <div class="led">${buy.lines.map((l, i) => { const p = S.products[l.pid]; return p ? `<div><span class="g">${esc(p.name)}<small>${l.n} ${esc(l.u === 'p' ? p.packName : p.unit)}${l.exp ? ' · صلاحية ' + esc(l.exp) : ''}</small></span><strong>${M(l.c)}</strong><button class="x" data-a="brm" data-x="${i}" aria-label="حذف">✕</button></div>` : ''; }).join('') || empty('ضيف الأصناف يلي اشتريتها')}</div>
    ${buy.lines.length ? `<div class="row" style="margin-top:12px"><h2 class="g">المجموع ${M(sub)}</h2>${btn('bsave', 'متابعة', 'p')}</div>` : ''}
    <h3 class="sec">آخر المشتريات</h3><div class="led" style="margin-top:8px">${past.map(b => li(S.parties[b.party]?.name || 'بدون مورد', when(b.t) + (S.voided[b.id] ? ' · ملغاة' : b.returned ? ' · رجع منها ' + txt(b.returned) : ''), M(b.total), 'bview', b.id)).join('') || empty('ما في مشتريات')}</div>`;
  },
  cash() {
    const l = S.journal.filter(j => j.e.cash || j.e.bank).slice(-60).reverse();
    if (!owner()) return back('إغلاق الوردية') + `<p>عدّ المصاري بالصندوق وسجل الرقم.</p><div class="sp"></div>${btn('shift', 'إغلاق الوردية', 'p w')}`;
    return back('الصندوق') + `<div class="big"><div><span>كاش بالصندوق</span><b>${txt(S.acc.cash)}</b></div><div><span>شام كاش وتحويل</span><b>${txt(S.acc.bank)}</b></div></div><div class="row wrap" style="margin-top:12px">${btn('exp', 'مصروف')}${btn('money', 'سحب شخصي', '', 'draw')}${btn('money', 'إضافة رأس مال', '', 'capital')}${btn('move', 'تحويل بينهم')}${btn('shift', 'إغلاق الوردية', 'p')}</div>
    ${bills().length ? `<h3 class="sec">فواتير لازم ندفعها</h3><div class="led" style="margin-top:8px">${bills().map(b => li(b.cat, (b.day ? inDays(left(b.day)) : '') + (b.note ? ' · ' + esc(b.note) : ''), M(b.amt), 'billv', b.id)).join('')}</div>` : ''}
    <h3 class="sec">آخر الحركات</h3><div class="led" style="margin-top:8px">${l.map(j => { const o = S.ops[j.id]; return li(opName(o), when(j.t) + (o.by ? ' · ' + esc(o.by) : '') + (j.e.bank ? ' · شام كاش' : ''), M(j.k === 'move' ? o.amt : (j.e.cash || 0) + (j.e.bank || 0)), ['exp', 'draw', 'capital', 'pay', 'move', 'bill'].includes(j.k) ? 'mview' : ['sale'].includes(j.k) ? 'inv' : '', j.id); }).join('') || empty('ما في حركات')}</div>
    <h3 class="sec">الورديات</h3><div class="led" style="margin-top:8px">${S.shifts.slice(-15).reverse().map(s => li(s.by, when(s.t) + ' · المتوقع ' + txt(s.expected) + (s.note ? ' · ' + esc(s.note) : ''), s.d ? (s.d < 0 ? 'نقص ' : 'زيادة ') + txt(Math.abs(s.d)) : 'مطابق')).join('') || empty('ما في ورديات مغلقة')}</div>`;
  },
  profit() {
    const [a, b] = range(), r = D.profit(S, a, b), cats = Object.entries(r.cats).filter(c => c[1]).sort((x, y) => y[1] - x[1]);
    return back('الأرباح والخسائر') + seg('per', [['today', 'اليوم'], ['yest', 'أمس'], ['week', '7 أيام'], ['month', 'الشهر'], ['year', 'السنة'], ['custom', 'فترة']], per) + (per === 'custom' ? `<div class="two">${fld('pfrom', 'من', from, 'type="date"')}${fld('pto', 'إلى', to, 'type="date"')}</div>` : '') +
      `<div class="big" style="margin:14px 0"><div><span>${r.profit < 0 ? 'صافي الخسارة' : 'صافي الربح'}</span><b>${txt(Math.abs(r.profit))}</b></div><div><span>صافي المبيعات</span><b>${txt(r.net)}</b></div></div>
      <div class="led">${li('إجمالي المبيعات', '', M(r.sales))}${li('الخصومات', '', M(-r.disc || 0))}${li('المرتجعات', '', M(-r.returns || 0))}${li('تكلفة البضاعة يلي انباعت', '', M(-r.cogs || 0))}<div class="t"><strong class="g">مجمل الربح</strong><strong>${M(r.gross)}</strong></div>${cats.map(c => li(c[0], 'مصروف', M(-c[1]))).join('')}${li('تالف وفروقات جرد', '', M(-r.shrink || 0))}${li('فروقات الصندوق', '', M(-r.cashdiff || 0))}<div class="t"><strong class="g">صافي الربح</strong><strong>${M(r.profit)}</strong></div></div><div class="sp"></div>${btn('xlsx', 'تنزيل تقرير Excel للفترة', 'w')}`;
  },
  balance() {
    const b = D.balance(balAt && balAt < iso(Date.now()) ? D.replay([...map.values()].filter(o => iso(o.t) <= balAt)) : S);
    return back('شو بيملك المحل') + `${fld('balat', 'بتاريخ', balAt || iso(Date.now()), 'type="date"')}<div class="sp"></div><h3>ما يملكه</h3><div class="led" style="margin:8px 0 20px">${li('الصندوق', '', M(b.cash))}${li('شام كاش وتحويل', '', M(b.bank))}${li('قيمة البضاعة', '', M(b.inv))}${li('ديون الزبائن', '', M(b.ar))}<div class="t"><strong class="g">المجموع</strong><strong>${M(b.cash + b.bank + b.inv + b.ar)}</strong></div></div><h3>ما عليه</h3><div class="led" style="margin:8px 0 20px">${li('ديون الموردين', '', M(b.ap))}${li('فواتير ما اندفعت', '', M(b.due))}</div><h3>حق صاحب المتجر</h3><div class="led" style="margin-top:8px">${li('رأس المال', '', M(b.capital))}${li('الأرباح المتراكمة', '', M(b.kept))}${li('السحوبات الشخصية', '', M(-b.draw || 0))}<div class="t"><strong class="g">المجموع</strong><strong>${M(b.equity)}</strong></div></div><p class="soft" style="margin-top:10px">${b.ok ? 'الحسابات متوازنة.' : 'في خلل بالتوازن، نزّل نسخة احتياطية وراجعها.'}</p>`;
  },
  rate() {
    const l = affected();
    return back('سعر الصرف والأسعار') + `<div class="big"><div><span>الدولار المعتمد (${cur()})</span><b>${S.rate ? rateTxt(S.rate) : 'لسا ما تحدد'}</b></div></div><div class="row wrap" style="margin-top:12px">${btn('rateEdit', 'سعر جديد', 'p')}</div><div style="margin-top:10px">${seg('basis', [['new', 'الدولار الجديد'], ['orig', 'سعر الشراء الأصلي']], basis)}</div><p class="soft" style="margin-top:8px">تغيير السعر ما بيمس الفواتير القديمة ولا أسعار البيع. الأسعار بتتغير بس لما توافق.</p>
    <h3 class="sec">أسعار مقترحة (${l.length})</h3>${l.length ? `<div class="led" style="margin:8px 0">${l.map(([p, n]) => `<label><input type="checkbox" id="pr-${esc(p.id)}" data-pr="${esc(p.id)}" checked style="width:24px;height:24px"><span class="g">${esc(p.name)}<small>الحالي ${txt(p.price)}</small></span><strong>${M(n)}</strong></label>`).join('')}</div>${btn('applyPrices', 'اعتماد الأسعار المحددة', 'p w')}` : '<p class="soft">ما في اقتراحات. بتظهر للمنتجات يلي انسجل سعر الدولار وقت شرائها.</p>'}
    <h3 class="sec">أسعار صرف سابقة</h3><div class="led" style="margin-top:8px">${S.rates.slice(-12).reverse().map((r, i) => `<div><span class="g"><span class="n">${rateTxt(r.to)}</span><small>${when(r.t)}</small></span>${i ? btn('rateBack', 'ارجع له', '', r.to) : '<strong>الحالي</strong>'}</div>`).join('') || empty('ما في سجل')}</div>
    <h3 class="sec">مجموعات الأسعار المعتمدة</h3><div class="led" style="margin-top:8px">${S.batches.slice(-12).reverse().map(b => `<div><span class="g">${b.items.length} منتج<small>${when(b.t)} · ${esc(b.why || 'سعر الصرف')}</small></span>${btn('undoBatch', 'رجّع ما قبلها', '', b.id)}</div>`).join('') || empty('ما في تغييرات')}</div>`;
  },
  inv() {
    const f = find.trim(), l = Object.values(S.sales).filter(s => (owner() || s.by === role.name) && (!f || (s.no + ' ' + (S.parties[s.party]?.name || '')).toLowerCase().includes(f.toLowerCase()))).sort((a, b) => b.t - a.t).slice(0, 100);
    return back('الفواتير') + `<input class="q" id="find" placeholder="رقم الفاتورة أو اسم الزبون" aria-label="بحث" value="${esc(find)}"><div class="led" id="hits" style="margin-top:12px">${l.map(s => li('فاتورة ' + s.no, when(s.t) + (s.party ? ' · ' + esc(S.parties[s.party]?.name) : '') + (S.voided[s.id] ? ' · <span class="red">ملغاة</span>' : s.returned ? ' · فيها مرتجع' : s.net > s.paid ? ' · دين' : ''), M(s.net), 'inv', s.id)).join('') || empty('ما في فواتير')}</div>`;
  },
  log() { return back('سجل النشاط') + `<div class="led">${S.list.slice(-200).reverse().map(o => li(opName(o), when(o.t) + ' · ' + esc(o.by || ''), opAmt(o))).join('') || empty('السجل فاضي')}</div>`; },
  set() {
    const c = S.cfg;
    return back('الإعدادات') + fld('cname', 'اسم المتجر', c.name) + fld('cphone', 'الهاتف', c.phone, 'inputmode="tel"') + sel('ccur', 'عرض المبالغ', [['new', 'الليرة الجديدة'], ['old', 'الليرة القديمة (×100)']], c.cur) + sel('cfont', 'حجم الخط', [['1', 'عادي'], ['1.15', 'كبير'], ['1.3', 'أكبر']], String(LS.get('font', '1'))) + sel('cround', 'تقريب الأسعار المقترحة', [['100', '1 ليرة جديدة = 100 قديمة'], ['500', '5 ليرات جديدة = 500 قديمة'], ['1000', '10 ليرات جديدة = 1,000 قديمة']], String(c.round)) + `<div class="sp"></div>${btn('saveCfg', 'حفظ', 'p w')}
    <h3 class="sec">رمز صاحب المحل</h3><p class="soft">بدون الرمز، أي حدا بيفتح التطبيق بيقدر يبيع ويقبض دين بس. ما بيشوف التكلفة ولا الأرباح.</p>${fld('sname', 'اسم البائع (اختياري)', LS.get('seller', ''))}<div class="sp"></div>${btn('pinNew', pin ? 'تغيير الرمز' : 'حط رمز', 'w')}
    <h3 class="sec">الخصوصية والقانون</h3><div class="led" style="margin-top:8px">${li('سياسة الخصوصية', '', '‹', 'legal', 'privacy')}${li('شروط الاستخدام', '', '‹', 'legal', 'terms')}</div>${H ? '' : `<div class="sp"></div>${btn('wipe', 'مسح كل البيانات عن هالجهاز', 'd w')}`}`;
  },
  count() {
    const cats = [...new Set(prods().map(p => p.cat))].filter(Boolean), l = prods().filter(p => !countCat || p.cat === countCat), n = Object.keys(counted).length;
    return back('جرد البضاعة') + `<p class="soft">عدّ واكتب الرقم. يلي بتتركه فاضي ما بيتغير، وفيك تكمّل بعدين.</p>${sel('ccat', 'القسم', [['', 'كل البضاعة'], ...cats], countCat)}<div class="led" style="margin-top:12px">${l.slice(0, 200).map(p => `<label><span class="g">${esc(p.name)}<small>المسجّل ${Q(p.qty)} ${esc(p.unit)}</small></span><input class="cnt" id="cnt-${esc(p.id)}" data-cnt="${esc(p.id)}" value="${esc(counted[p.id] ?? '')}" ${NUM} aria-label="الكمية الفعلية"></label>`).join('') || empty('ما في منتجات')}</div>${l.length > 200 ? '<p class="soft">اختار قسم لتشوف الباقي.</p>' : ''}<div class="pay">${btn('countDone', 'اعتماد الجرد' + (n ? ' (' + n + ')' : ''), 'p w')}</div>`;
  },
  order() {
    const l = toBuy();
    return back('شو لازم نشتري؟') + `<p class="soft">الاقتراح بيكفي أسبوع، حسب مبيعك بآخر 14 يوم والحد الأدنى يلي حطيته.</p><div class="led" style="margin:12px 0">${l.map(([p, n]) => li(p.name, 'الموجود ' + Q(p.qty), n + ' ' + esc(p.unit), 'prod', p.id)).join('') || empty('كل شي متوفر هلق')}</div>${l.length ? `<div class="row wrap"><a class="b p" style="text-align:center;text-decoration:none" href="https://wa.me/?text=${encodeURIComponent(orderText())}" target="_blank" rel="noopener">ابعته للمورد واتساب</a>${btn('copyOrder', 'نسخ')}</div>` : ''}`;
  },
  reports() {
    const [a, b] = range(), [m0, w] = itemSales(a, b), top = Object.entries(m0).filter(x => S.products[x[0]] && x[1].a).sort((x, y) => y[1].a - x[1].a), best = [...top].filter(x => x[0] !== 'misc').sort((x, y) => (y[1].a - y[1].c) - (x[1].a - x[1].c));
    return back('شو أكتر شي بينباع؟') + seg('per', [['today', 'اليوم'], ['week', '7 أيام'], ['month', 'الشهر'], ['year', 'السنة'], ['custom', 'فترة']], per) + (per === 'custom' ? `<div class="two">${fld('pfrom', 'من', from, 'type="date"')}${fld('pto', 'إلى', to, 'type="date"')}</div>` : '') + `<h3 class="sec">الأكثر مبيعاً</h3><div class="led" style="margin-top:8px">${top.slice(0, 15).map(([i, x]) => li(S.products[i].name, i === 'misc' ? '' : Q(x.q) + ' ' + esc(S.products[i].unit), M(x.a))).join('') || empty('ما في مبيعات بهالفترة')}</div>
    <h3 class="sec">الأكثر ربحاً</h3><div class="led" style="margin-top:8px">${best.slice(0, 15).map(([i, x]) => li(S.products[i].name, 'قبل المصاريف', M(x.a - x.c))).join('') || empty('ما في بيانات')}</div>
    <h3 class="sec">مين باع قديش؟</h3><div class="led" style="margin-top:8px">${Object.entries(w).sort((x, y) => y[1].a - x[1].a).map(([n, x]) => li(n, x.n + ' فاتورة', M(x.a))).join('') || empty('ما في بيانات')}</div>`;
  },
  workers() {
    return back('العمال') + `<p class="soft">كل عامل إله رمز، واسمه بيطلع على فواتيره. التكلفة والأرباح والموردين مخفية عنه دايماً.</p><div class="sp"></div>${btn('worker', 'عامل جديد', 'p w')}<div class="led" style="margin-top:14px">${Object.values(S.workers).filter(x => !x.off).map(x => li(x.name, esc(PERMS.filter(p => x.perms?.[p[0]]).map(p => p[1]).join('، ') || 'بيع وقبض ديون بس'), '‹', 'worker', x.id)).join('') || empty('ما في عمال مسجلين')}</div>`;
  },
  safe() {
    const d = Plat.drive;
    return back('حماية البيانات') + `<div class="big" style="grid-template-columns:1fr"><div><span>آخر نسخة احتياطية</span><b style="font-size:26px">${lastBackup() ? when(lastBackup()) : 'لسا ما في'}</b></div></div>
    ${H ? '<div class="note">هاي نسخة التجربة وبياناتها محفوظة بحساب Claude تبعك. ربط Google Drive بيشتغل بالنسخة المركّبة على الجهاز.</div>' : `<h3 class="sec">Google Drive</h3><p class="soft">${Plat.native ? 'بعد الربط بتنحفظ نسخة لحالها كل ما اشتغلت وفي نت. ' : ''}النسخة بتروح لحسابك إنت، بمجلد «دفتر - نسخة احتياطية». ما حدا غيرك بيشوفها.</p><div class="sp"></div>${!d.cid() ? '<div class="note">الربط لسا مو مجهّز: لازم مزوّد التطبيق يحط رقم Google بملف config.js.</div>' : drv.on ? btn('driveNow', 'احفظ نسخة هلق', 'p w') + `<div style="height:10px"></div>` + btn('driveOff', 'إلغاء الربط', 'w') : btn('driveNow', 'ربط حساب Google', 'p w')}`}
    <h3 class="sec">نسخة ملف</h3><p class="soft">احفظها على فلاشة أو كمبيوتر ثاني. الملف فيه كل حسابات المحل، فلا تبعته لحدا.</p><div class="row wrap" style="margin-top:10px">${btn('backup', 'تنزيل نسخة')}${btn('restore', 'استعادة نسخة')}</div>
    <h3 class="sec">انتبه لثلاث شغلات</h3><div class="led" style="margin-top:8px">${li('حط قفل على الجوال نفسه', 'الرمز بيخفي الحسابات، وقفل الجوال بيحميها', '')}${li('لا تعطي كلمة سر Google لحدا', 'ولا لمزوّد التطبيق', '')}${li('بدون نسخة ما في رجعة', 'إذا ضاع الجهاز، ما حدا بيقدر يرجع البيانات', '')}</div>`;
  },
  help() {
    return back('كيف بستعمله؟') + `<div class="qa">${[['بدي بيع', 'اضغط «بيع»، اختار الغرض أو امسح الباركود، وبعدها «دفع نقدي».'], ['الزبون بدو على الدفتر', 'بعد ما تختار الأغراض اضغط «دين»، اختار اسمه أو اكتب اسم جديد، واكتب قديش دفع.'], ['الزبون إجا يدفع دينه', 'من «الديون» افتح اسمه واضغط «قبض دفعة».'], ['وصلت بضاعة', 'اضغط «وصلت بضاعة»، ضيف الأصناف وسعرها، واكتب قديش دفعت للمورد. الكمية بتزيد لحالها.'], ['الغرض مو مسجّل وعندي زحمة', 'استعمل «بيع مبلغ بدون صنف». بتنحسب المصاري، بس الربح بيصير تقريبي.'], ['غلطت بفاتورة', 'من «الفواتير» افتحها واعمل إلغاء أو إرجاع. ما في شي بينحذف من السجل.'], ['عندي ديون بالدفتر الورقي', 'من «الديون» اضغط «دين قديم من الدفتر الورقي»، واكتبهم واحد واحد.'], ['الزبون دفع شام كاش', 'اضغط «دين أو شام كاش»، واكتب المبلغ بخانة شام كاش.'], ['إجت فاتورة كهرباء وما دفعتها', 'من «مصروف» اختار «لسا ما دفعتها» وحط الموعد. بيذكّرك فيها.'], ['آخر النهار', 'من «الصندوق» اضغط «إغلاق الوردية»، عدّ المصاري واكتب الرقم.']].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
  }
};
const mySales = () => Object.values(S.sales).filter(x => x.t >= day() && !S.voided[x.id] && x.by === role.name).reduce((t, x) => t + x.net - x.returned, 0);
const left = d => { const [y, a, b] = d.split('-').map(Number); return Math.round((new Date(y, a - 1, b) - day()) / 864e5); };
const inDays = n => n < 0 ? 'انتهى من ' + -n + ' يوم' : n === 0 ? 'اليوم' : 'باقي ' + n + ' يوم';
const expiring = n => prods().filter(p => p.lots?.length && left(p.lots[0].exp) <= n).sort((a, b) => a.lots[0].exp < b.lots[0].exp ? -1 : 1);
const bills = () => Object.values(S.bills).filter(b => !b.paid && !b.gone).sort((a, b) => (a.day || '9') < (b.day || '9') ? -1 : 1);
function alerts() {
  const l = [], e = expiring(14), b = bills().filter(x => x.day && left(x.day) <= 3), n = S.rate ? affected().length : 0, old = people('c').filter(p => p.bal > 0 && Date.now() - p.since > 30 * 864e5);
  if (e.length) l.push(li('بضاعة قربت تنتهي صلاحيتها', esc(e.slice(0, 3).map(p => p.name).join('، ')), `<span class="red">${e.length}</span>`, 'showExp', ''));
  if (b.length) l.push(li('فواتير موعدها قرّب', esc(b.map(x => x.cat).join('، ')), `<span class="red">${b.length}</span>`, 'go', 'cash'));
  if (old.length) l.push(li('ديون إلها أكتر من شهر', esc(old.slice(0, 3).map(p => p.name).join('، ')), String(old.length), 'debts', 'c'));
  if (n) l.push(li('أسعار بدها مراجعة بعد تغيّر الدولار', '', String(n), 'go', 'rate'));
  return l.length ? `<h3 class="sec">انتبه</h3><div class="led" style="margin-top:8px">${l.join('')}</div>` : '';
}
/* مبيعات الأصناف لفترة: بعد الخصم والمرتجع، بدون الفواتير الملغاة */
function itemSales(a, b) {
  const m = {}, w = {};
  for (const s of Object.values(S.sales)) if (s.t >= a && s.t < b && !S.voided[s.id]) {
    const x = w[s.by] ??= { n: 0, a: 0 }; x.n++; x.a += s.net - s.returned;
    for (const l of s.lines) { const i = m[l.pid] ??= { q: 0, a: 0, c: 0 }; i.q += l.q - l.rq; i.a += Math.round(l.a - (s.sub ? s.disc * l.a / s.sub : 0)) - l.ra; i.c += l.cost - l.rc; }
  } return [m, w];
}
/* اقتراح الشراء: كفاية 7 أيام حسب مبيع آخر 14 يوم، أو الوصول للحد الأدنى */
function toBuy() {
  const first = Object.values(S.sales).reduce((x, s) => Math.min(x, s.t), Date.now()), days = Math.min(14, Math.max(1, Math.ceil((Date.now() - first) / 864e5))), [m] = itemSales(day(new Date(), -14), 9e15);
  return prods().map(p => { const sold = Math.max(0, m[p.id]?.q || 0) / 1000 / days, need = Math.max(sold * 7, p.min || 0) - Math.max(0, p.qty) / 1000; return [p, p.unit === 'كيلو' || p.unit === 'ليتر' ? Math.ceil(need * 2) / 2 : Math.ceil(need)]; }).filter(x => x[1] > 0).sort((a, b) => a[0].qty - b[0].qty);
}
const orderText = () => [S.cfg.name, 'طلب بضاعة:', ...toBuy().map(([p, n]) => '- ' + p.name + ': ' + n + ' ' + p.unit)].join('\n');
function dayText() { const r = D.profit(S, day(), 9e15), [m] = itemSales(day(), 9e15), top = Object.entries(m).filter(x => x[0] !== 'misc').sort((a, b) => b[1].a - a[1].a).slice(0, 3); return [S.cfg.name + ' — ' + new Date().toLocaleDateString('ar-SY-u-nu-latn'), 'المبيعات: ' + txt(r.net), 'المصاريف: ' + txt(r.exp), (r.profit < 0 ? 'الخسارة: ' : 'الربح: ') + txt(Math.abs(r.profit)), 'بالصندوق: ' + txt(S.acc.cash), S.acc.bank ? 'شام كاش وتحويل: ' + txt(S.acc.bank) : '', 'إلنا عند الناس: ' + txt(S.acc.ar), 'علينا للموردين: ' + txt(-S.acc.ap), top.length ? 'الأكثر مبيعاً: ' + top.map(x => S.products[x[0]].name).join('، ') : ''].filter(Boolean).join('\n'); }
const VIA = [['cash', 'كاش من الصندوق'], ['bank', 'شام كاش أو تحويل']];
const opName = o => ({ sale: 'بيع ' + (o.no || ''), buy: 'شراء بضاعة', pay: (S.parties[o.party]?.kind === 's' ? 'دفع لـ ' : 'قبض من ') + (S.parties[o.party]?.name || ''), exp: o.cat || 'مصروف', draw: 'سحب شخصي', capital: 'رأس مال', ret: 'مرتجع', void: 'إلغاء: ' + (S.ops[o.ref] && S.ops[o.ref].k !== 'void' ? opName(S.ops[o.ref]) : '') + (o.why ? ' (' + o.why + ')' : ''), count: 'تعديل كمية: ' + (o.lines?.length > 1 ? o.lines.length + ' صنف' : S.products[o.lines?.[0]?.pid]?.name || '') + ' (' + (o.why || '') + ')', open: 'رصيد أول: ' + (S.products[o.pid]?.name || ''), product: 'حفظ منتج: ' + (o.v?.name || ''), party: 'حفظ اسم: ' + (o.v?.name || ''), rate: 'سعر صرف جديد', prices: 'تغيير أسعار', cfg: 'إعدادات', shift: 'إغلاق وردية', forget: 'حذف بيانات زبون', debt: 'دين قديم: ' + (S.parties[o.party]?.name || ''), bill: 'دفع فاتورة: ' + (S.bills[o.ref]?.cat || ''), move: o.to === 'bank' ? 'تحويل من الصندوق لشام كاش' : 'سحب من شام كاش للصندوق', worker: 'حفظ عامل: ' + (o.v?.name || ''), bret: 'إرجاع لمورد' })[o.k] || o.k;
const opAmt = o => { if (o.k === 'rate') return `<span class="n">${rateTxt(o.rate)}</span>`; if (o.k === 'sale') return M(S.sales[o.id]?.net || 0); if (o.k === 'buy') return M(S.buys[o.id]?.total || 0); return o.amt ? M(o.amt) : ''; };
let basis = 'new';
const affected = () => prods().map(p => [p, D.suggest(S, p, basis === 'orig' ? p.usdRate : 0)]).filter(([p, n]) => n && n !== p.price && Math.abs(n - p.price) / (p.price || 1) >= .005);
function totals() { const sub = cart.lines.reduce((a, l) => a + Math.round(l.n * l.price), 0); return { sub, net: Math.max(0, sub - (cart.disc || 0)) }; }

function drawHits() {
  const h = $('#hits'); if (!h) return; let l = hits(find);
  if (view === 'sell') {
    if (!find) l.sort((a, b) => b.sold - a.sold);
    h.innerHTML = `<div class="grid">${l.slice(0, innerWidth < 760 ? 9 : 60).map(p => `<button data-a="pick" data-x="${esc(p.id)}">${pic(p)}<b>${esc(p.name)}</b><span>${txt(p.price)}</span></button>`).join('')}</div>${l.length ? '' : `<p class="soft" style="margin-top:14px">ما لقينا منتج بهالاسم.</p>${can('prod') ? btn('prod', 'إضافة منتج جديد', '', '') : ''}`}`;
  } else if (view === 'stock') {
    if (stockF === 'low') l = l.filter(p => p.qty <= (p.min || 0) * 1000);
    if (stockF === 'top') l = l.filter(p => p.sold > 0).sort((a, b) => b.sold - a.sold);
    if (stockF === 'exp') { const e = new Set(expiring(30)); l = [...e].filter(p => l.includes(p)); }
    if (stockF === 'dead') l = l.filter(p => p.qty > 0 && p.last < day(new Date(), -30));
    h.innerHTML = l.slice(0, 200).map(p => li(p.name, `${stockF === 'exp' ? `<span class="red">${inDays(left(p.lots[0].exp))}</span> · ${Q(p.lots[0].q)} تقريباً` : esc(p.cat || '')} · بيع ${txt(p.price)}${owner() && p.avg ? ' · تكلفة ' + txt(p.avg) : ''}`, `<span class="n${p.qty <= (p.min || 0) * 1000 ? ' red' : ''}">${Q(stockF === 'top' ? p.sold : p.qty)}</span> <span class="soft">${esc(p.unit)}</span>`, owner() ? 'prod' : '', p.id)).join('') || empty('ما في منتجات هون');
  } else if (view === 'inv') { const t = document.createElement('div'); t.innerHTML = V.inv(); h.innerHTML = t.querySelector('#hits').innerHTML; }
}
function draw() {
  status(); const started = !!S.cfg.name; const nav = $('#nav');
  $('#ttl').textContent = started ? S.cfg.name : 'دَفْتَر'; $('#role').hidden = owner() || !started; $('#role').textContent = role.id ? role.name : 'دخول'; nav.hidden = !started;
  if (!started) { nav.innerHTML = ''; m.innerHTML = dbState === 'wait' && window.claude?.use ? '<p class="soft">عم نفتح الدفتر…</p>' : hello(); return; }
  if (!V[view] || (!owner() && !['home', 'sell', 'stock', 'debts', 'more', 'inv', 'cash', 'help', ...(can('count') ? ['count'] : [])].includes(view))) view = 'home';
  const main = ['home', 'sell', 'stock', 'debts'].includes(view) ? view : 'more';
  nav.innerHTML = [['home', 'الرئيسية'], ['sell', 'البيع'], ['stock', 'البضاعة'], ['debts', 'الديون'], ['more', 'المزيد']].map(([k, t]) => `<button data-a="go" data-x="${k}"${k === main ? ' aria-current="page"' : ''}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>${t}</button>`).join('');
  m.innerHTML = V[view](); drawHits(); if (view === 'safe' && !H && Plat.drive.cid()) Plat.drive.loadGis().catch(() => { }); if (view === 'sell' && matchMedia('(pointer:fine)').matches && !dlg.open) $('#find').focus({ preventScroll: true });
}
const install = () => `<div class="hello"><div class="cover"><strong>دَفْتَر | DAFTAR</strong><p>إدارة متجرك أصبحت أسهل</p></div><h2>ركّبه على الآيفون أول</h2><div class="led" style="margin:12px 0">${li('1. افتح هالصفحة بـ Safari', 'إذا فاتح من واتساب أو تطبيق ثاني، انسخ الرابط والصقه بـ Safari', '')}${li('2. اضغط زر المشاركة', 'مربع فيه سهم لفوق', '')}${li('3. اختار «إضافة إلى الشاشة الرئيسية»', 'إذا ظهر خيار «فتح كتطبيق ويب» خليه شغّال', '')}${li('4. افتح دفتر من الأيقونة الخضرا', 'وسكّر Safari', '')}</div><p class="note">ابدأ من الأيقونة مو من هون: بيانات Safari ما بتنتقل للتطبيق.</p><div class="sp"></div>${btn('demo', 'بس بدي أتفرّج', 'w')}</div>`;
const hello = () => IOS && !APP ? install() : `<div class="hello"><div class="cover"><div class="row"><strong class="g">دَفْتَر | DAFTAR</strong><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18H5zM8 7h8M8.5 12h.01M12 12h.01M15.5 12v5M8.5 16.500h.01M12 16.500h.01"/></svg></div><p>إدارة متجرك أصبحت أسهل</p><small>المخزون · المبيعات · المشتريات · الحسابات · الأرباح</small></div>${fld('hname', 'اسم المحل')}${fld('hcash', 'قديش بالصندوق هلق؟ (بالليرة الجديدة)', '', NUM)}${fld('hpin', 'اختار رمز من 4 أرقام لصاحب المحل', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"')}
  <div class="note">${H ? 'هاي نسخة التجربة: بياناتها بتنحفظ بحساب Claude تبعك.' : LEGAL.short.join('<br>')}</div><label class="ok"><input type="checkbox" id="hok"><span>قرأت وموافق على سياسة الخصوصية وشروط الاستخدام</span></label><div class="row wrap">${btn('legal', 'سياسة الخصوصية', '', 'privacy')}${btn('legal', 'الشروط', '', 'terms')}</div>
  <div class="sp"></div>${btn('start', 'افتح الدفتر', 'p w')}<div class="row wrap" style="margin-top:10px">${btn('demo', 'جرّبه أول')}${H ? '' : btn('join', 'عندي نسخة قديمة')}</div></div>`;
const drawCart = () => { drafts(); const c = $('#cart'); if (c) c.innerHTML = V.cart(); };

/* ---------- النوافذ ---------- */
const sheets = {
  prod(id) {
    const p = S.products[id] || {}, n = !p.id;
    return [n ? 'منتج جديد' : p.name, `${!n ? `<div class="led">${li('الموجود', '', `<span class="n">${Q(p.qty)}</span> ${esc(p.unit)}`)}${li('متوسط التكلفة', '', M(p.avg))}</div><div class="row wrap" style="margin-top:10px">${btn('count', 'جرد أو تالف', '', p.id)}${btn('phist', 'سجل السعر', '', p.id)}</div>` : ''}
    ${p.lots?.length ? `<p class="note">الصلاحية: ${p.lots.slice(0, 3).map(l => esc(l.exp) + ' (' + Q(l.q) + ' تقريباً)').join('، ')}</p>` : ''}${fld('pname', 'الاسم', p.name)}<div class="two">${fld('pprice', 'سعر البيع', p.id ? plain(p.price) : '', NUM)}${sel('punit', 'بتبيعه بـ', [...new Set([...QUICK, ...UNITS, p.unit].filter(Boolean))], p.unit || 'قطعة')}${n && owner() ? `${fld('pcost', 'بكم اشتريته؟ (الوحدة)', '', NUM)}${fld('pqty', 'كم عندك منه؟', '', NUM)}` : ''}</div>${fld('pcode', 'الباركود (اختياري)', (p.codes || []).join(' '), 'autocomplete="off" dir="ltr"')}
    <details style="margin-top:14px"${p.pack ? ' open' : ''}><summary>صورة وخيارات إضافية</summary><div class="row"><span id="ppic">${pic(p)}</span>${btn('picPick', p.img ? 'تغيير الصورة' : 'إضافة صورة')}</div>${n && owner() ? fld('pexp', 'تاريخ انتهاء الصلاحية', '', 'type="date"') : ''}${sel('pcat', 'التصنيف', [...new Set([...CATS, ...prods().map(x => x.cat).filter(Boolean)])], p.cat || 'منتجات أخرى')}<div class="two">${fld('pmin', 'نبّهني إذا نزل عن', p.min || '', NUM)}${fld('pmar', 'هامش الربح %', p.margin || '', NUM)}${fld('ppn', 'اسم العبوة الكبيرة', p.packName || 'كرتونة')}${fld('ppk', 'كم وحدة فيها', p.pack || '', NUM)}${fld('ppp', 'سعر بيعها', p.packPrice ? plain(p.packPrice) : '', NUM)}${fld('ppc', 'باركودها', p.packCode, 'dir="ltr"')}</div></details>
    <div class="sp"></div>${btn('saveProd', 'حفظ', 'p w', p.id)}${n && owner() ? `<div style="height:10px"></div>${btn('paste', 'عندي أصناف كتير', 'w')}` : ''}${!n ? `<div style="height:10px"></div>${btn('offProd', 'إيقاف المنتج', 'd w', p.id)}` : ''}`];
  },
  count(id) { const p = S.products[id]; return ['تعديل كمية ' + p.name, `<p>المسجّل: <b class="n">${Q(p.qty)}</b> ${esc(p.unit)}</p>${fld('act', 'الكمية الفعلية بعد العد', '', NUM)}${sel('why', 'السبب', REASONS, 'جرد')}<div class="sp"></div>${btn('saveCount', 'تسجيل', 'p w', id)}`]; },
  phist(id) { return ['سجل سعر ' + S.products[id].name, `<div class="led">${S.prices.filter(x => x.pid === id).reverse().map(x => li(txt(x.from) + ' ← ' + txt(x.to), when(x.t) + ' · ' + esc(x.why), '')).join('') || empty('ما تغيّر السعر')}</div>`]; },
  checkout() {
    const t = totals();
    return ['إتمام البيع', `<div class="row"><span class="g">المجموع قبل الخصم</span><strong>${M(t.sub)}</strong></div>${can('disc') ? fld('cdisc', 'خصم', cart.disc ? plain(cart.disc) : '', NUM) : ''}${sel('cparty', 'الزبون', [['', 'بدون اسم'], ...people('c').map(p => [p.id, p.name + (p.bal > 0 ? ' (عليه ' + txt(p.bal) + ')' : '')])], cart.party)}${fld('cnew', 'أو زبون جديد', '', 'placeholder="الاسم"')}<div class="two">${fld('cpaid', 'دفع كاش', '0', NUM)}${fld('cbank', 'شام كاش أو تحويل', '0', NUM)}</div><p class="note" id="due"></p><div class="sp"></div>${btn('finish', 'سجل البيع', 'p w')}`];
  },
  inv(id) {
    const s = S.sales[id], v = S.voided[id], t = invText(s);
    return ['فاتورة ' + s.no, `<p class="soft">${when(s.t)} · ${esc(s.by)}${s.party ? ' · ' + esc(S.parties[s.party]?.name) : ''}</p>${v ? `<p class="red">ملغاة: ${esc(v.why)}</p>` : ''}<div class="led" style="margin-top:10px">${s.lines.map(l => li(S.products[l.pid]?.name, `${l.n} ${esc(l.un)} × ${txt(l.price)}${l.rq ? ` · رجع ${Q(l.rq)}` : ''}`, M(l.a))).join('')}${s.disc ? li('خصم', '', M(-s.disc)) : ''}<div class="t"><strong class="g">الإجمالي</strong><strong>${M(s.net)}</strong></div>${li('المدفوع', s.bank ? 'منها شام كاش ' + txt(s.bank) : '', M(s.paid))}${s.net > s.paid ? li('الباقي دين', '', M(s.net - s.paid)) : ''}</div>
    <div class="sp"></div>${btn('sendInv', 'إرسال الفاتورة', 'p w', id)}<div class="row wrap" style="margin-top:10px"><a class="b" style="text-align:center;text-decoration:none" href="https://wa.me/${wa(S.parties[s.party]?.phone)}?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">واتساب نص</a>${H ? btn('copy', 'نسخ', '', id) : btn('print', 'طباعة أو PDF', '', id)}</div>${!v && can('ret') ? `<div class="row wrap" style="margin-top:10px">${s.returned < s.net || s.lines.some(l => l.rq < l.q) ? btn('ret', 'إرجاع بضاعة', '', id) : ''}${owner() && !s.lines.some(l => l.rq) ? btn('voidS', 'إلغاء الفاتورة', 'd', id) : ''}</div>` : ''}`];
  },
  ret(id) { const s = S.sales[id]; return ['إرجاع من فاتورة ' + s.no, `${s.lines.map((l, i) => fld('rq' + i, `${esc(S.products[l.pid]?.name)} — الباقي ${Q(l.q - l.rq)} ${esc(S.products[l.pid]?.unit)}`, '0', NUM)).join('')}${sel('rok', 'حالة البضاعة', [['1', 'صالحة، ترجع للرف'], ['', 'تالفة']], '1')}${sel('rvia', 'المبلغ', s.party ? [['debt', 'ينقص من دين الزبون'], ['cash', 'يرجع نقدي']] : [['cash', 'يرجع نقدي']], s.party ? 'debt' : 'cash')}${fld('rwhy', 'سبب الإرجاع')}<div class="sp"></div>${btn('saveRet', 'تسجيل الإرجاع', 'p w', id)}`]; },
  why(x) { return ['تأكيد الإلغاء', `<p>العملية بتضل بالسجل وبينعكس أثرها على الصندوق والبضاعة والديون.</p>${fld('vwhy', 'سبب الإلغاء')}<div class="sp"></div>${btn('doVoid', 'إلغاء العملية', 'd w', x)}`]; },
  party(id) {
    const p = S.parties[id], l = S.journal.filter(j => j.party === id && j.amt).slice(-80).reverse(), c = p.kind === 'c';
    return [p.name, `<p class="soft"><span dir="ltr">${esc(p.phone)}</span>${p.limit ? ' · حد الدين ' + txt(p.limit) : ''}</p><div class="big" style="margin-top:8px"><div><span>${p.bal < 0 ? 'رصيد زائد' : c ? 'عليه' : 'إله عنا'}</span><b>${txt(Math.abs(p.bal))}</b></div></div><div class="row wrap" style="margin-top:12px">${btn('payTo', c ? 'قبض دفعة' : 'دفع للمورد', 'p', id)}${btn('sendStmt', 'إرسال كشف الحساب', '', id)}${btn('editP', 'تعديل', '', id)}${!H && !p.bal && owner() ? btn('forgetP', 'حذف بياناته', 'd', id) : ''}</div><h3 class="sec">الحساب</h3><div class="led" style="margin-top:8px">${l.map(j => li(opName(S.ops[j.id]), when(j.t), M(j.amt), j.k === 'sale' ? 'inv' : '', j.id)).join('') || empty('ما في حركات')}</div>`];
  },
  partyEdit(x) { const p = S.parties[x], k = p ? p.kind : x; return [p ? 'تعديل ' + p.name : k === 'c' ? 'زبون جديد' : 'مورد جديد', `${fld('nname', 'الاسم', p?.name)}${fld('nphone', 'الهاتف', p?.phone, 'inputmode="tel" dir="ltr"')}${k === 'c' && owner() ? fld('nlimit', 'أعلى دين مسموح (اختياري)', p?.limit ? plain(p.limit) : '', NUM) : ''}<div class="sp"></div>${btn('saveParty', 'حفظ', 'p w', x)}`]; },
  pay(x) { const one = S.parties[x], k = one ? one.kind : x; return [k === 'c' ? 'قبض من زبون' : 'دفع لمورد', `${one ? `<p>${esc(one.name)}: ${M(one.bal)}</p><input type="hidden" id="payp" value="${esc(one.id)}">` : sel('payp', 'الاسم', people(k).map(p => [p.id, p.name + ' — ' + txt(p.bal)]), '')}${fld('payamt', 'المبلغ', one && one.bal > 0 ? plain(one.bal) : '', NUM)}${sel('via', 'كيف؟', [['cash', 'كاش'], ['bank', 'شام كاش أو تحويل']], 'cash')}<div class="sp"></div>${btn('savePay', 'تسجيل', 'p w')}`]; },
  exp() { return ['مصروف', `${sel('ecat', 'النوع', EXPS, 'كهرباء')}${fld('eamt', 'المبلغ', '', NUM)}${sel('via', 'الدفع', [...VIA, ...(owner() ? [['due', 'لسا ما دفعتها']] : [])], 'cash')}${owner() ? fld('eday', 'موعد الدفع (إذا لسا)', '', 'type="date"') : ''}${fld('enote', 'ملاحظة')}<div class="sp"></div>${btn('saveExp', 'تسجيل', 'p w')}`]; },
  money(k) { return [k === 'draw' ? 'سحب شخصي' : 'إضافة رأس مال', `<p class="soft">${k === 'draw' ? 'ما بينحسب من مصاريف المتجر ولا بينقص الربح.' : 'ما بينحسب ربح.'}</p>${fld('mamt', 'المبلغ', '', NUM)}${sel('via', 'من وين / لوين؟', VIA, 'cash')}${fld('mnote', 'ملاحظة')}<div class="sp"></div>${btn('saveMoney', 'تسجيل', 'p w', k)}`]; },
  shift() { return ['إغلاق الوردية', `${owner() ? `<p>المتوقع بالصندوق: <b>${M(S.acc.cash)}</b></p>` : ''}${fld('sact', 'المصاري الموجودة فعلياً', '', NUM)}${fld('snote', 'ملاحظة إذا في فرق')}<div class="sp"></div>${btn('saveShift', 'إغلاق', 'p w')}`]; },
  bpick(id) {
    const p = S.products[id]; if (!p) return ['اختر الصنف', `<input class="q" id="bfind" placeholder="اسم المنتج أو الباركود" aria-label="بحث"><div class="led" id="bhits" style="margin-top:10px">${bhits('')}</div><div class="sp"></div>${btn('prod', 'منتج جديد')}`];
    return [p.name, `${sel('bu', 'الوحدة', [...(p.pack ? [['p', p.packName + ' (' + p.pack + ')']] : []), ['b', p.unit]], p.pack ? 'p' : 'b')}<div class="two">${fld('bn', 'الكمية', '1', NUM)}${fld('bc', 'سعر الوحدة', '', NUM)}</div>${p.lastCost ? `<p class="soft" style="margin-top:8px">آخر تكلفة لل${esc(p.unit)}: ${txt(p.lastCost)}</p>` : ''}${fld('bexp', 'تاريخ انتهاء الصلاحية (اختياري)', '', 'type="date"')}<div class="sp"></div>${btn('badd', 'إضافة للفاتورة', 'p w', id)}`];
  },
  bsave() { const sub = buy.lines.reduce((a, l) => a + l.c, 0); return ['اعتماد الشراء', `<p>المجموع ${M(sub)}</p><div class="two">${fld('bdisc', 'خصم', '', NUM)}${fld('bextra', 'نقل ومصاريف ضمن الفاتورة', '', NUM)}</div>${fld('bpaid', 'دفعت هلق', plain(sub), NUM)}${sel('via', 'من وين دفعت؟', VIA, 'cash')}${fld('brate', 'سعر الدولار وقت الشراء (لاقتراح الأسعار)', S.rate ? plain(S.rate) : '', NUM)}${fld('bno', 'رقم فاتورة المورد (اختياري)')}<p class="note" id="bdue"></p><div class="sp"></div>${btn('bpost', 'اعتماد', 'p w')}`]; },
  bview(id) { const b = S.buys[id]; return ['فاتورة شراء ' + (b.no || ''), `<p class="soft">${when(b.t)} · ${esc(S.parties[b.party]?.name || 'بدون مورد')}</p><div class="led" style="margin-top:10px">${b.lines.map(l => li(S.products[l.pid]?.name, `${Q(l.q)} ${esc(S.products[l.pid]?.unit)}`, M(l.c))).join('')}<div class="t"><strong class="g">الإجمالي</strong><strong>${M(b.total)}</strong></div>${li('المدفوع', '', M(b.paid))}</div><div class="sp"></div>${S.voided[id] ? '<p class="red">ملغاة</p>' : `<div class="row wrap">${btn('bret', 'إرجاع للمورد', '', id)}${b.returned ? '' : btn('voidS', 'إلغاء الفاتورة', 'd', id)}</div>`}`]; },
  mview(id) { const o = S.ops[id]; return [opName(o), `<p>${M(o.amt)}</p><p class="soft">${when(o.t)} · ${esc(o.by)} ${o.note ? '· ' + esc(o.note) : ''}</p><div class="sp"></div>${S.voided[id] ? '<p class="red">ملغاة</p>' : btn('voidS', 'إلغاء العملية', 'd', id)}`]; },
  held() { return ['الفواتير المعلّقة', `<div class="led">${held.map((h, i) => li(h.lines.length + ' صنف', when(h.t), 'فتح', 'unhold', i)).join('') || empty('ما في فواتير معلّقة')}</div>`]; },
  lprice(i) { const l = cart.lines[i]; return ['سعر خاص لهالفاتورة', `${fld('lp', S.products[l.pid].name, plain(l.price), NUM)}<div class="sp"></div>${btn('saveLp', 'اعتماد', 'p w', i)}`]; },
  rateEdit() { return ['سعر الدولار الجديد', `<p class="soft">اكتب سعر السوق يلي بدك تعتمده. ما في جلب تلقائي بهالنسخة.</p>${fld('nrate', 'كم ' + cur() + ' للدولار', '', NUM)}<div class="sp"></div>${btn('saveRate', 'اعتماد', 'p w')}`]; },
  old(k) { return [k === 'c' ? 'دين قديم على زبون' : 'دين قديم لمورد', `<p class="soft">للديون المكتوبة بالدفتر الورقي قبل ما تبلّش بالتطبيق. ما بتنحسب بيع ولا ربح.</p>${people(k).length ? sel('oparty', 'الاسم', [['', 'اسم جديد'], ...people(k).map(p => [p.id, p.name])], '') : ''}${fld('oname', 'الاسم الجديد')}${fld('ophone', 'الهاتف (اختياري)', '', 'inputmode="tel" dir="ltr"')}${fld('oamt', k === 'c' ? 'قديش عليه؟' : 'قديش إله؟', '', NUM)}<div class="sp"></div>${btn('saveOld', 'تسجيل، وبعده غيره', 'p w', k)}`]; },
  move() { return ['تحويل', `<p class="soft">تحويل مصاريك بين الصندوق وشام كاش. مو مصروف ولا ربح.</p>${sel('mto', 'التحويل', [['bank', 'من الصندوق لشام كاش'], ['cash', 'من شام كاش للصندوق']], 'bank')}${fld('mvamt', 'المبلغ', '', NUM)}<div class="sp"></div>${btn('saveMove', 'تسجيل', 'p w')}`]; },
  billv(id) { const b = S.bills[id]; return [b.cat, `<div class="big" style="grid-template-columns:1fr"><div><span>${b.day ? inDays(left(b.day)) : 'بدون موعد'}</span><b>${txt(b.amt)}</b></div></div>${sel('via', 'من وين الدفع؟', VIA, 'cash')}<div class="sp"></div>${btn('payBill', 'اندفعت', 'p w', id)}<div style="height:10px"></div>${btn('voidS', 'إلغاء الفاتورة', 'd w', id)}`]; },
  daysum() { return ['ملخص اليوم', `<pre class="sum">${esc(dayText())}</pre><div class="row wrap"><a class="b p" style="text-align:center;text-decoration:none" href="https://wa.me/?text=${encodeURIComponent(dayText())}" target="_blank" rel="noopener">واتساب</a>${btn('copyDay', 'نسخ')}</div><p class="soft" style="margin-top:10px">فيه أرباحك، فانتبه لمين بتبعته.</p>`]; },
  bret(id) { const b = S.buys[id]; return ['إرجاع للمورد', `${b.lines.map((l, i) => fld('bq' + i, `${esc(S.products[l.pid]?.name)} — فيك ترجّع ${Q(l.q - l.rq)}`, '0', NUM)).join('')}${sel('bvia', 'المبلغ', b.party ? [['debt', 'ينقص من ديننا إله'], ['cash', 'رجّعه كاش']] : [['cash', 'رجّعه كاش']], b.party ? 'debt' : 'cash')}<div class="sp"></div>${btn('saveBret', 'تسجيل الإرجاع', 'p w', id)}`]; },
  worker(id) { const w = S.workers[id] || {}; return [w.id ? w.name : 'عامل جديد', `${fld('wkn', 'اسم العامل', w.name)}${fld('wkp', w.id ? 'رمز جديد (اتركه فاضي ليضل نفسه)' : 'رمز من 4 أرقام', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"')}<h3 class="sec">شو مسموح إله غير البيع؟</h3>${PERMS.map(([k, t]) => `<label class="ok"><input type="checkbox" id="pm-${k}"${w.perms?.[k] ? ' checked' : ''}><span>${t}</span></label>`).join('')}${fld('wkm', 'أعلى خصم % (إذا مسموح)', w.max ?? 5, NUM)}<div class="sp"></div>${btn('saveWorker', 'حفظ', 'p w', id)}${w.id ? `<div style="height:10px"></div>${btn('offWorker', 'إيقاف العامل', 'd w', id)}` : ''}`]; },
  paste() { return ['إدخال أصناف كتير', `<p class="soft">انسخ الجدول من Excel والصقه هون. كل صنف بسطر، والأعمدة بالترتيب: الاسم، سعر البيع، التكلفة، الكمية، الباركود.</p><label class="f" for="ptxt">الأصناف<textarea id="ptxt" rows="7" placeholder="سكر&#9;75&#9;63&#9;50"></textarea></label><div class="sp"></div>${btn('savePaste', 'إضافة الأصناف', 'p w')}`]; },
  scan(x) { if (Plat.native) return ['مسح باركود', `<p class="soft">الكاميرا بتفتح لحالها. إذا سكّرتها، اكتب الرقم أو امسح بقارئ خارجي.</p>${fld('code', 'رقم الباركود', '', 'inputmode="numeric" autocomplete="off" dir="ltr"')}<div class="row wrap" style="margin-top:14px">${btn('rescan', 'افتح الكاميرا', 'p', x)}${btn('useCode', 'بحث', '', x)}</div>`]; const cam = !H && !!navigator.mediaDevices?.getUserMedia; return ['مسح باركود', `${cam ? '<video id="cam" playsinline muted></video>' : ''}<p class="soft">${cam ? 'وجّه الكاميرا على الباركود.' : H ? 'صوّر الباركود من قريب، أو اكتب الرقم.' : 'امسح بقارئ الباركود أو اكتب الرقم.'}</p>${fld('code', 'رقم الباركود', '', 'inputmode="numeric" autocomplete="off" dir="ltr"')}<div class="row wrap" style="margin-top:14px">${H ? btn('shot', 'صوّر الباركود', 'p') : ''}${btn('useCode', 'بحث', '', x)}</div><p class="note" id="scanmsg" hidden></p>`]; },
  role() { const w = Object.values(S.workers).filter(x => !x.off); return ['مين عم يشتغل؟', `${w.length ? sel('who', 'الاسم', [['', 'صاحب المحل'], ...w.map(x => [x.id, x.name])], '') : ''}${fld('pin', 'الرمز', '', 'type="password" inputmode="numeric" maxlength="8" autocomplete="off"')}<div class="sp"></div>${btn('unlock', 'دخول', 'p w')}<p class="soft" style="margin-top:12px">نسيت الرمز؟ اكتب رمز الاسترجاع يلي حفظته أول مرة.</p>`]; },
  pinNew() { return ['رمز جديد', `${fld('np', '4 أرقام', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"')}<div class="sp"></div>${btn('savePin', 'حفظ', 'p w')}`]; },
  rescue(x) { return ['اكتب هالرمز على ورقة', `<p>إذا نسيت رمزك، هاد بيفتحلك التطبيق. ما بيظهر مرة ثانية، وما حدا بيقدر يطلعه غيرك.</p><p class="code n">${esc(x)}</p>${btn('close', 'كتبته', 'p w')}`]; },
  legal(x) { return [x === 'terms' ? 'شروط الاستخدام' : 'سياسة الخصوصية', `${H ? '<p class="note">هالنص للنسخة المركّبة. نسخة التجربة بتحفظ بحساب Claude تبعك.</p>' : ''}<div class="law">${LEGAL[x === 'terms' ? 'terms' : 'privacy']}</div><p class="soft">آخر تحديث: ${LEGAL.date}</p>`]; },
  amount() { return ['بيع مبلغ', `${fld('am', 'المبلغ', '', NUM)}<div class="sp"></div>${btn('addAmount', 'ضيفه للفاتورة', 'p w')}`]; },
  join() { return ['استرجاع نسخة', `${Plat.drive.cid() ? `<p>بترجع بياناتك من حساب Google يلي ربطته قبل.</p><div class="sp"></div>${btn('joinDrive', 'من Google Drive', 'p w')}<div class="sp"></div>` : ''}${btn('restore', 'من ملف محفوظ', 'w')}`]; },
  shopsPick() { return ['اختار المحل', `<div class="led">${found2.map((s, i) => li(s.name, s.ops.length + ' عملية', 'استرجاع', 'joinPick', i)).join('')}</div>`]; },
  forgetP(id) { return ['حذف بيانات ' + S.parties[id].name, `<p>بينمسح الاسم والرقم نهائياً، وبتضل المبالغ بدون اسم حتى تضل حساباتك صحيحة.</p><div class="sp"></div>${btn('doForget', 'حذف نهائي', 'd w', id)}`]; },
  wipe() { return ['مسح كل البيانات', `<p>بينمسح كل شي عن هالجهاز وما بيرجع إلا من نسخة احتياطية. نسخة Google Drive بتضل بحسابك.</p>${fld('wn', 'اكتب اسم المحل للتأكيد')}<div class="sp"></div>${btn('doWipe', 'مسح نهائي', 'd w')}`]; }
};
function bhits(f) { return hits(f).slice(0, 40).map(p => li(p.name, 'الموجود ' + Q(p.qty), '‹', 'bpick', p.id)).join('') || empty('ما في نتائج'); }
function open(n, x) {
  sheet = [n, x]; const [t, h] = sheets[n](x);
  dlg.innerHTML = `<div class="hd"><h2 id="dt">${esc(t)}</h2><button class="x" data-a="close" aria-label="إغلاق">✕</button></div>${h}`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; live(); if (n === 'scan') camera(x); else stopCam();
}
let cam = null, camRun = 0;
const stopCam = () => { camRun++; cam?.getTracks().forEach(t => t.stop()); cam = null; };
/* قارئ المتصفح إذا موجود، وإلا القارئ يلي جوّا دفتر */
async function reader(v) {
  try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) { const d = new BarcodeDetector(); return async () => (await d.detect(v).catch(() => []))[0]?.rawValue || ''; } } catch { }
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  return async () => { if (!v.videoWidth) return ''; const k = Math.min(1, 1100 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); g.drawImage(v, 0, 0, c.width, c.height); return Barcode.decode(g.getImageData(0, 0, c.width, c.height)); };
}
async function camera(x) {
  stopCam(); if (Plat.native) { const run = camRun; for (;;) { let c = ''; try { c = await Plat.native.scan(); } catch { } if (!c || run !== camRun) return; found(c, x, true); if (x !== 'sell' || sheet?.[0] !== 'scan') return; } } const v = $('#cam'); if (!v) return; const run = camRun; let last = '', at = 0;
  try { const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }); if (run !== camRun) return st.getTracks().forEach(t => t.stop()); cam = st; v.srcObject = st; await v.play(); const see = await reader(v);
    while (run === camRun && v.isConnected) { const c = await see(); if (c && (c !== last || Date.now() - at > 2000)) { last = c; at = Date.now(); navigator.vibrate?.(60); found(c, x, true); } await new Promise(r => setTimeout(r, 150)); }
  } catch { if (run === camRun) { v.remove(); toast('الكاميرا مو متاحة. اكتب الرقم'); } }
}
const close = () => { sheet = null; if (dlg.open) dlg.close(); };
dlg.addEventListener('close', () => { sheet = null; stopCam(); });
function live() {
  if ($('#due')) { const d = $('#cdisc') ? q$($('#cdisc').value) : 0, net = Math.max(0, totals().sub - d), p = q$($('#cpaid').value) + q$($('#cbank').value); $('#due').textContent = p > net ? 'رجّع للزبون ' + txt(p - net) : p < net ? 'دين عليه ' + txt(net - p) : 'مدفوع بالكامل'; }
  if ($('#bdue')) { const n = buySum(), p = q$($('#bpaid').value); $('#bdue').textContent = 'الصافي ' + txt(n) + (p < n ? '، ويبقى للمورد ' + txt(n - p) : p > n ? '، المدفوع أكبر من الفاتورة' : '، مدفوعة بالكامل'); }
}
const buySum = () => Math.max(0, buy.lines.reduce((a, l) => a + l.c, 0) - q$($('#bdisc').value) + q$($('#bextra').value));
const wa = p => { p = String(p || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '').replace(/^00/, ''); return /^09\d{8}$/.test(p) ? '963' + p.slice(1) : p.length > 10 ? p : ''; };
const invText = s => [S.cfg.name, S.cfg.phone, 'فاتورة ' + s.no + ' — ' + when(s.t), ...s.lines.map(l => `${S.products[l.pid]?.name}: ${l.n} ${l.un} × ${txt(l.price)} = ${txt(l.a)}`), s.disc ? 'خصم: ' + txt(s.disc) : '', `الإجمالي: ${txt(s.net)} ${cur()}`, `المدفوع: ${txt(s.paid)}`, s.net > s.paid ? 'الباقي: ' + txt(s.net - s.paid) : ''].filter(Boolean).join('\n');
const invDoc = s => { const v = S.voided[s.id], due = s.net - s.paid; return { shop: S.cfg.name, phone: S.cfg.phone, title: 'فاتورة بيع', no: s.no, date: when(s.t), stamp: v ? ['ملغاة', 0] : due > 0 ? ['باقي دين', 0] : ['مدفوعة', 1], meta: [['الزبون', S.parties[s.party]?.name], ['البائع', s.by]], head: ['الصنف', 'المبلغ (' + cur() + ')'], rows: s.lines.map(l => [S.products[l.pid]?.name || '', l.n + ' ' + l.un + ' × ' + txt(l.price) + (l.rq ? ' · رجع ' + Q(l.rq) : ''), txt(l.a)]), sums: [...(s.disc ? [['المجموع', txt(s.sub)], ['خصم', '-' + txt(s.disc)]] : []), ['الإجمالي', txt(s.net), 'big'], ['المدفوع', txt(s.paid)], ...(due > 0 ? [['الباقي عليه', txt(due), 'red']] : [])], foot: 'شكراً لزيارتكم' }; };
const stmtDoc = p => { const l = S.journal.filter(j => j.party === p.id && j.amt); return { shop: S.cfg.name, phone: S.cfg.phone, title: 'كشف حساب', no: '', date: when(Date.now()), meta: [[p.kind === 'c' ? 'الزبون' : 'المورد', p.name]], head: ['الحركة', 'المبلغ (' + cur() + ')'], rows: l.slice(-60).map(j => [opName(S.ops[j.id]), when(j.t), txt(j.amt)]), sums: [...(l.length > 60 ? [['رصيد قبلها', txt(l.slice(0, -60).reduce((a, j) => a + j.amt, 0))]] : []), [p.bal < 0 ? 'رصيد زائد' : 'الباقي', txt(Math.abs(p.bal)), 'big']], foot: '' }; };
async function shareImg(d, name, text) {
  let b; try { b = await Docs.png(d); } catch { return toast('ما قدرنا نجهز الصورة'); }
  if (Plat.native) return Plat.native.share(name, b, text).catch(() => toast('ما انفتحت المشاركة'));
  const f = new File([b], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') save(name, b); } } else save(name, b);
}
const copy = async t => { if (Plat.native) { Plat.native.copy(t); return toast('انتسخ'); } try { await navigator.clipboard.writeText(t); toast('انتسخ'); } catch { toast('المتصفح ما سمح بالنسخ'); } };
function put(p, u = 'b') { const l = cart.lines.find(x => x.pid === p.id && x.u === u); if (l) l.n = +(l.n + 1).toFixed(3); else cart.lines.push({ pid: p.id, u, n: 1, price: price(p, u) }); drawCart(); }
function sell(paid, party, disc, bank) {
  const lines = cart.lines.filter(l => l.n > 0 && S.products[l.pid]).map(l => { const p = S.products[l.pid]; return { pid: l.pid, q: Math.round(l.n * (l.u === 'p' ? p.pack : 1) * 1000), a: Math.round(l.n * l.price), n: l.n, un: l.u === 'p' ? p.packName : p.unit, price: l.price }; });
  if (!lines.length || lines.some(l => l.q <= 0)) return toast('راجع الكميات');
  const no = code + '-' + (Object.values(S.sales).filter(s => String(s.no).startsWith(code + '-')).length + 1);
  const o = add('sale', { lines, disc, paid, bank: bank || undefined, party: party || undefined, no }); if (!o) return;
  cart = { lines: [], disc: 0, party: '' }; find = ''; drafts(); draw(); open('inv', o.id);
}
async function save(name, data) {
  if (Plat.native) return Plat.native.save(name, data instanceof Blob ? data : new Blob([data])).then(() => toast('انحفظ بمجلد التنزيلات'), () => { toast('ما انحفظ الملف'); return false; });
  if (IOS) { const f = new File([data], name, { type: data.type || 'application/json' }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } } }
  if (!H) { const u = URL.createObjectURL(new Blob([data])), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); return toast('نزل الملف'); }
  let d; try { d = await window.claude?.use?.('downloads'); } catch { }
  if (!d) return data instanceof Blob ? toast('التنزيل مو متاح هون') : copy(data).then(() => toast('التنزيل مو متاح هون، فنسخنا المحتوى'));
  try { await d.save({ filename: name, data }); toast('تم'); } catch { toast('ما اكتمل التنزيل'); }
}
const oldHash = async s => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('daftar' + code + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, 0)).join(''); };
function found(c, x, keepOpen) {
  const r = byCode(c); if (!c.trim()) return;
  if (!r) { if (!owner()) return toast('الباركود مو مسجّل'); open('prod', ''); $('#pcode').value = c.trim(); return toast('باركود جديد: عبّي بيانات المنتج'); }
  if (x === 'sell') { put(...r); if (!keepOpen) close(); toast('انضاف ' + r[0].name); } else if (owner()) open('prod', r[0].id); else { find = r[0].name; close(); draw(); }
}

let found2 = [];
async function setPin(p) { const s = Plat.salt(), r = String(crypto.getRandomValues(new Uint32Array(1))[0] % 90000000 + 10000000); pin = { s, h: await Plat.hash(p, s), r: await Plat.hash(r, s) }; LS.set('pin', pin); return r; }
/* ---------- الأوامر ---------- */
const val = id => ($('#' + id)?.value || '').trim();
const done = (o, t) => { if (o) { close(); draw(); toast(t || 'تسجّل'); } };
const A = {
  go(x) { view = x; find = ''; LS.set('view', x); draw(); m.scrollTop = 0; }, close, 
  debts(x) { debtK = x; A.go('debts'); }, stockF(x) { stockF = x; draw(); }, per(x) { per = x; if (x === 'custom' && !from) from = to = iso(Date.now()); draw(); },
  async start() {
    const n = val('hname'), p = num(val('hpin')), ps = val('hpin').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), c = q$(val('hcash')); if (!n) return toast('اكتب اسم المحل'); if (!/^\d{4}$/.test(ps)) return toast('الرمز لازم يكون 4 أرقام'); if (!$('#hok').checked) return toast('اقرأ سياسة الخصوصية ووافق عليها أول');
    const code8 = await setPin(ps); role = { who: 'owner', name: '' };
    add('cfg', { v: { name: n, cur: 'new', round: 100, sid: uid(), agreed: LEGAL.date } }); if (c) add('capital', { amt: c, note: 'رصيد البداية' }); A.go('home'); open('rescue', code8);
  },
  async savePin() { const p = val('np').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); if (!/^\d{4}$/.test(p)) return toast('الرمز لازم يكون 4 أرقام'); if (!owner() || demo) return toast('مو متاح هلق'); if ($('#sname')) LS.set('seller', val('sname') || 'البائع'); const c = await setPin(p); draw(); open('rescue', c); },
  lock() { if (!pin) return open('pinNew'); role = { who: 'worker', name: LS.get('seller', 'البائع') }; close(); A.go('sell'); },
  basis(x) { basis = x; draw(); }, showExp() { stockF = 'exp'; A.go('stock'); }, copyOrder() { copy(orderText()); }, copyDay() { copy(dayText()); },
  picPick() { $('#pic').click(); },
  saveOld(k) {
    const a = q$(val('oamt')); let id = val('oparty'); const n = val('oname'); if (!id && !n) return toast('اكتب الاسم'); if (!a) return toast('اكتب المبلغ');
    if (!id) { const same = people(k).find(p => p.name === n); if (same) return toast('الاسم موجود. اختاره من القائمة'); id = uid(); if (!add('party', { v: { id, kind: k, name: n, phone: val('ophone') } })) return; }
    if (add('debt', { party: id, amt: a })) { draw(); open('old', k); toast('تسجّل: ' + S.parties[id].name + ' ' + txt(a)); }
  },
  saveMove() { const a = q$(val('mvamt')); if (!a) return toast('اكتب المبلغ'); done(add('move', { amt: a, to: val('mto') })); },
  payBill(id) { done(add('bill', { ref: id, via: val('via') }), 'تسجل الدفع'); },
  saveBret(id) { const b = S.buys[id], l = b.lines.map((l, i) => ({ i, q: Math.min(l.q - l.rq, Math.round((num(val('bq' + i)) || 0) * 1000)) })).filter(l => l.q > 0); if (!l.length) return toast('حدد الكمية'); if (l.some(x => x.q > S.products[b.lines[x.i].pid].qty)) return toast('الكمية أكبر من الموجود بالمحل'); done(add('bret', { ref: id, lines: l, via: val('bvia') }), 'تسجل الإرجاع'); },
  countDone() {
    const lines = Object.entries(counted).filter(([i]) => S.products[i]).map(([i, v]) => ({ pid: i, d: Math.round(num(v) * 1000) - S.products[i].qty })), n = lines.length, ch = lines.filter(l => l.d); if (!n) return toast('اكتب كمية صنف واحد على الأقل');
    if (ch.length && !add('count', { lines: ch, why: 'جرد' })) return; const v = ch.reduce((t, l) => t + l.d * S.products[l.pid].avg / 1000, 0); counted = {}; LS.set('counted', counted); draw(); toast('انعدّ ' + n + ' صنف' + (ch.length ? '، وفي فرق بـ ' + ch.length + (owner() ? '، قيمته ' + txt(v) : '') : '، وكله مطابق'));
  },
  async saveWorker(id) {
    const w = S.workers[id], n = val('wkn'), p = val('wkp').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); if (!n) return toast('اكتب اسم العامل'); if ((!w || p) && !/^\d{4}$/.test(p)) return toast('الرمز لازم يكون 4 أرقام'); if (Object.values(S.workers).some(x => !x.off && x.name === n && x.id !== id)) return toast('الاسم موجود');
    if (!pin && !demo) return toast('حط رمز لصاحب المحل أول، من الإعدادات');
    const v = { id: id || uid(), name: n, perms: Object.fromEntries(PERMS.map(([k]) => [k, $('#pm-' + k).checked])), max: Math.min(100, Math.max(0, num(val('wkm')) || 0)) }; if (p) { v.s = Plat.salt(); v.h = await Plat.hash(p, v.s); } done(add('worker', { v }), 'انحفظ العامل');
  },
  offWorker(id) { done(add('worker', { v: { id, off: true } }), 'توقف العامل. فواتيره القديمة محفوظة'); },
  savePaste() {
    const rows = $('#ptxt').value.split(/\r?\n/).map(l => l.split(l.includes('\t') ? '\t' : /[;؛]/).map(x => x.trim())).filter(x => x[0]); let ok = 0; const bad = [], names = new Set(prods().map(p => p.name)); bulk = true;
    try { for (const [n, pr, co, q, bc] of rows.slice(0, 2000)) { const price = num(pr), cost = q$(co), qty = num(q) || 0; if (Number.isNaN(price) || names.has(n) || (bc && byCode(bc))) { bad.push(n); continue; } const id = uid(); if (add('product', { v: { id, name: n, cat: 'منتجات أخرى', unit: 'قطعة', price: q$(pr), min: 0, codes: bc ? [bc] : [] } })) { names.add(n); ok++; if (qty > 0) add('open', { pid: id, q: Math.round(qty * 1000), c: Math.round(qty * cost), rate: S.rate || undefined }); } } } finally { bulk = false; persist(); if (H) flush(); else soon(); }
    draw(); if (bad.length) { $('#ptxt').value = rows.filter(x => bad.includes(x[0])).map(x => x.join('\t')).join('\n'); toast('انضاف ' + ok + '. ضل ' + bad.length + ' سطر مكرر أو بدون سعر'); } else { close(); toast('انضاف ' + ok + ' صنف'); }
  },
  addAmount() { const a = q$(val('am')); if (!a) return toast('اكتب المبلغ'); if (!S.products.misc) { const o = { id: uid(), k: 'product', t: Date.now(), by: 'النظام', v: { id: 'misc', name: 'بيع متفرق', unit: 'مرة', price: 0, misc: true, codes: [] } }; map.set(o.id, o); S = D.replay([...map.values()]); if (!demo) { if (H) pending.add(o.id); persist(); if (H) flush(); } } cart.lines.push({ pid: 'misc', u: 'b', n: 1, price: a }); close(); drawCart(); },
  async driveNow() { const d = Plat.drive; try { if (!d.live()) await d.signIn(); } catch (e) { d.loadGis().catch(() => { }); return toast(driveErr(e)); } if (!S.cfg.sid) add('cfg', { v: { sid: uid() } }); await driveSync(); draw(); },
  async driveOff() { await Plat.drive.unlink(); drv = { on: false, last: drv.last, n: 0 }; LS.set('drive', drv); draw(); toast('انلغى الربط. النسخة القديمة ضلت بحسابك'); },
  async joinDrive() { const d = Plat.drive; try { if (!d.live()) await d.signIn(); toast('عم ندوّر على نسختك…'); found2 = await d.shops(); } catch (e) { return toast(driveErr(e)); } if (!found2.length) return toast('ما لقينا نسخة بهالحساب'); open('shopsPick'); },
  async joinPick(i) { mergeOps(found2[i].ops); found2 = []; drv = { on: true, last: Date.now(), n: map.size }; LS.set('drive', drv); role = { who: 'owner', name: '' }; close(); A.go('home'); open('pinNew'); toast('رجعت بياناتك. حط رمز لهالجهاز'); },
  doForget(id) { const o = add('forget', { party: id }); if (o) { scrub(); S = D.replay([...map.values()]); persist(); soon(); } done(o, 'انحذفت بياناته'); },
  async doWipe() { if (val('wn') !== S.cfg.name) return toast('الاسم مو مطابق'); await Plat.local.clear(); try { for (const k of Object.keys(localStorage)) if (k.startsWith('daftar.')) localStorage.removeItem(k); } catch { } location.reload(); },
  print(id) { const s = S.sales[id]; $('#paper').innerHTML = Docs.html(invDoc(s)); if (Plat.native) Plat.native.print('فاتورة ' + s.no); else window.print(); },
  demo(x, saved) { const l = saved || sample(); real ??= map; demo = true; map = new Map(l.map(o => [o.id, o])); S = D.replay([...map.values()]); cart = { lines: saved ? [] : [{ pid: 'p1', u: 'b', n: 2, price: 9000 }], disc: 0, party: '' }; held = []; persist(); buy = { lines: [], party: '' }; A.go('home'); },
  enddemo() { demo = false; try { localStorage.removeItem('daftar.demo'); } catch { } cart = LS.get('cart', null) || { lines: [], disc: 0, party: '' }; held = LS.get('held', []); buy = LS.get('buy', null) || { lines: [], party: '' }; map = real; real = null; S = D.replay([...map.values()]); persist(); A.go('home'); flush(); },
  pick(x) { put(S.products[x]); }, inc(i) { const l = cart.lines[i]; l.n = +(l.n + 1).toFixed(3); drawCart(); }, dec(i) { const l = cart.lines[i]; l.n = +(l.n - 1).toFixed(3); if (l.n <= 0) cart.lines.splice(i, 1); drawCart(); }, rm(i) { cart.lines.splice(i, 1); drawCart(); },
  unit(i) { const l = cart.lines[i], p = S.products[l.pid]; l.u = l.u === 'p' ? 'b' : 'p'; l.price = price(p, l.u); drawCart(); },
  saveLp(i) { cart.lines[i].price = q$(val('lp')); close(); drawCart(); },
  hold() { held.push({ ...cart, t: Date.now() }); cart = { lines: [], disc: 0, party: '' }; drawCart(); }, unhold(i) { const h = held.splice(i, 1)[0]; if (cart.lines.length) held.push({ ...cart, t: Date.now() }); cart = h; close(); drawCart(); },
  cashsale() { sell(totals().sub, '', 0); },
  finish() {
    const disc = can('disc') ? q$(val('cdisc')) : 0, sub = totals().sub; if (disc > sub) return toast('الخصم أكبر من الفاتورة'); if (!owner() && disc > sub * (S.workers[role.id]?.max || 0) / 100) return toast('أعلى خصم مسموح إلك ' + (S.workers[role.id]?.max || 0) + '%');
    const net = sub - disc, bank = q$(val('cbank')); if (bank > net) return toast('مبلغ شام كاش أكبر من الفاتورة'); const paid = Math.min(net, q$(val('cpaid')) + bank); let party = val('cparty'); const nw = val('cnew');
    if (paid < net && !party && !nw) return toast('اختر الزبون لتسجيل الدين');
    if (nw) { party = uid(); if (!add('party', { v: { id: party, kind: 'c', name: nw } })) return; }
    const p = S.parties[party]; if (p?.limit && p.bal + net - paid > p.limit && A.finish.warn !== party) { A.finish.warn = party; return toast('رح يتجاوز حد الدين. اضغط مرة ثانية للموافقة'); }
    A.finish.warn = 0; sell(paid, party, disc, bank);
  },
  saveProd(id) {
    const o = S.products[id], n = val('pname'); if (!n) return toast('اكتب اسم المنتج'); if (Number.isNaN(num(val('pprice')))) return toast('اكتب سعر البيع');
    const codes = val('pcode').split(/\s+/).filter(Boolean), pc = val('ppc'), taken = [...codes, pc].map(c => c && byCode(c)?.[0]).find(p => p && p.id !== id); if (taken) return toast('الباركود مسجّل لـ ' + taken.name);
    const v = { id: id || uid(), name: n, cat: val('pcat'), unit: val('punit'), price: q$(val('pprice')), min: Math.max(0, num(val('pmin')) || 0), codes, packName: val('ppn') || 'كرتونة', pack: Math.max(0, num(val('ppk')) || 0), packPrice: q$(val('ppp')), packCode: pc, margin: Math.max(0, num(val('pmar')) || 0) }; if (draftPic) v.img = draftPic; if (o && !owner()) return toast('هالعملية لصاحب المتجر بس');
    const qn = num(val('pqty')) || 0, cn = q$(val('pcost')); if (!o && owner() && qn > 0 && !cn && !A.saveProd.w) { A.saveProd.w = 1; return toast('بدون تكلفة الربح بيطلع غلط. اضغط حفظ مرة ثانية للمتابعة'); } A.saveProd.w = 0;
    const r = add('product', { v }); if (r && !o && qn > 0) add('open', { pid: v.id, q: Math.round(qn * 1000), c: Math.round(qn * cn), rate: S.rate || undefined, exp: val('pexp') || undefined });
    if (r && buy.back) { buy.back = 0; draw(); open('bpick', v.id); return; } done(r, 'انحفظ المنتج');
  },
  prod(x) { draftPic = null; if (sheet?.[0] === 'bpick') buy.back = 1; else buy.back = 0; open('prod', x); },
  offProd(id) { done(add('product', { v: { id, off: true } }), 'توقف المنتج، وسجله محفوظ'); },
  saveCount(id) { const a = num(val('act')); if (!(a >= 0)) return toast('اكتب الكمية الفعلية'); const d = Math.round(a * 1000) - S.products[id].qty; if (!d) { close(); return toast('الكمية مطابقة'); } done(add('count', { lines: [{ pid: id, d }], why: val('why') }), 'تعدلت الكمية'); },
  copy(id) { copy(invText(S.sales[id])); },
  sendInv(id) { const s = S.sales[id]; return shareImg(invDoc(s), 'فاتورة ' + s.no + '.png', ''); },
  sendStmt(id) { const p = S.parties[id]; return shareImg(stmtDoc(p), 'كشف حساب ' + p.name.replace(/[^\p{L}\p{N} ]/gu, '') + '.png', ''); },
  stmt(id) { const p = S.parties[id]; copy([S.cfg.name, 'كشف حساب ' + p.name, ...S.journal.filter(j => j.party === id && j.amt).map(j => when(j.t) + ' | ' + opName(S.ops[j.id]) + ' | ' + txt(j.amt)), 'الرصيد: ' + txt(p.bal) + ' ' + cur()].join('\n')); },
  saveRet(id) { const s = S.sales[id], l = s.lines.map((l, i) => ({ i, q: Math.min(l.q - l.rq, Math.round((num(val('rq' + i)) || 0) * 1000)), ok: val('rok') ? 1 : 0 })).filter(l => l.q > 0); if (!l.length) return toast('حدد الكمية المرتجعة'); done(add('ret', { ref: id, lines: l, via: val('rvia'), why: val('rwhy') }), 'تسجّل الإرجاع'); },
  voidS(id) { open('why', id); }, doVoid(id) { if (!val('vwhy')) return toast('اكتب السبب'); done(add('void', { ref: id, why: val('vwhy') }), 'انلغت العملية وضلّت بالسجل'); },
  editP(id) { open('partyEdit', id); }, payTo(id) { open('pay', id); }, 
  saveParty(x) { const p = S.parties[x], n = val('nname'); if (!n) return toast('اكتب الاسم'); const v = { id: p ? x : uid(), kind: p ? p.kind : x, name: n, phone: val('nphone') }; if ($('#nlimit')) v.limit = q$(val('nlimit')); const r = add('party', { v }); if (r && v.kind === 's' && view === 'buy') { buy.party = v.id; drafts(); } done(r, 'انحفظ'); },
  savePay() { const a = q$(val('payamt')), p = val('payp'); if (!p) return toast('سجل الاسم أولاً من الديون'); if (!a) return toast('اكتب المبلغ'); done(add('pay', { party: p, amt: a, via: val('via') }), 'تسجلت الدفعة'); },
  saveExp() { const a = q$(val('eamt')); if (!a) return toast('اكتب المبلغ'); done(add('exp', { cat: val('ecat'), amt: a, note: val('enote'), ...(val('via') === 'due' ? { due: true, day: val('eday') } : { via: val('via') }) }), 'تسجل المصروف'); },
  saveMoney(k) { const a = q$(val('mamt')); if (!a) return toast('اكتب المبلغ'); done(add(k, { amt: a, note: val('mnote'), via: val('via') })); },
  saveShift() { if (Number.isNaN(num(val('sact')))) return toast('اكتب المبلغ الموجود'); const actual = q$(val('sact')), expected = S.acc.cash, d = actual - expected; if (d && owner() && !val('snote')) return toast('في فرق ' + txt(d) + '. اكتب ملاحظة'); done(add('shift', { actual, expected, note: val('snote') }), 'تسكّرت الوردية'); },
  badd(id) { const p = S.products[id], n = num(val('bn')), u = val('bu'); if (!(n > 0)) return toast('اكتب الكمية'); if (Number.isNaN(num(val('bc')))) return toast('اكتب السعر'); buy.lines.push({ pid: id, u, n, q: Math.round(n * (u === 'p' ? p.pack : 1) * 1000), c: Math.round(n * q$(val('bc'))), exp: val('bexp') || undefined }); drafts(); done(1, 'انضاف الصنف'); },
  brm(i) { buy.lines.splice(i, 1); drafts(); draw(); },
  bpost() {
    const net = buySum(), paid = q$(val('bpaid')); if (paid > net) return toast('المدفوع أكبر من الفاتورة'); if (paid < net && !buy.party) return toast('اختر المورد لتسجيل الباقي دين');
    const c = D.spread(buy.lines.map(l => l.c), net); const o = add('buy', { lines: buy.lines.map((l, i) => ({ pid: l.pid, q: l.q, c: c[i], exp: l.exp })), paid, party: buy.party || undefined, rate: q$(val('brate')) || undefined, no: val('bno'), via: val('via') });
    if (o) { buy = { lines: [], party: '' }; drafts(); } done(o, 'زادت البضاعة وتحدثت التكلفة');
  },
  saveRate() { const r = q$(val('nrate')); if (!r) return toast('اكتب السعر'); done(add('rate', { rate: r }), 'اعتمد السعر. راجع الأسعار المقترحة'); }, rateBack(r) { done(add('rate', { rate: +r }), 'رجع سعر الصرف. راجع الأسعار المقترحة'); },
  applyPrices() { const on = new Set([...m.querySelectorAll('[data-pr]:checked')].map(e => e.dataset.pr)), items = affected().filter(([p]) => on.has(p.id)).map(([p, n]) => ({ pid: p.id, price: n })); if (!items.length) return toast('ما حددت شي'); done(add('prices', { items }), 'تعدلت أسعار ' + items.length + ' منتج'); },
  undoBatch(id) { const b = S.batches.find(x => x.id === id); done(add('prices', { items: b.items.map(i => ({ pid: i.pid, price: i.from })), why: 'رجوع لأسعار سابقة' }), 'رجعت الأسعار السابقة'); },
  saveCfg() { LS.set('font', val('cfont')); font(); const n = val('cname'); if (!n) return toast('اكتب اسم المتجر'); done(add('cfg', { v: { name: n, phone: val('cphone'), cur: val('ccur'), round: +val('cround') } }), 'انحفظت الإعدادات'); },
  async unlock() {
    const p = val('pin').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), t = LS.get('tries', { n: 0, at: 0 }), wait = t.n >= 5 ? Math.min(900, 30 * 2 ** (t.n - 5)) * 1000 - (Date.now() - t.at) : 0; if (wait > 0) return toast('محاولات كثيرة. استنى ' + Math.ceil(wait / 1000) + ' ثانية');
    const wk = S.workers[val('who')]; if (wk) { if (await Plat.hash(p, wk.s) !== wk.h) { LS.set('tries', { n: t.n + 1, at: Date.now() }); return toast('الرمز غلط'); } LS.set('tries', { n: 0, at: 0 }); role = { who: 'worker', id: wk.id, name: wk.name }; LS.set('role', role); close(); return A.go('sell'); }
    const ok = pin ? await Plat.hash(p, pin.s) === pin.h : role.h ? await oldHash(p) === role.h : true, res = !ok && pin && await Plat.hash(p, pin.s) === pin.r;
    if (!ok && !res) { LS.set('tries', { n: t.n + 1, at: Date.now() }); return toast('الرمز غلط'); }
    LS.set('tries', { n: 0, at: 0 }); role = { who: 'owner', name: '' }; LS.set('role', role); close(); A.go('home'); if (res) open('pinNew');
  },
  rescan(x) { camera(x); }, shot() { $('#shot').click(); }, useCode(x) { found(val('code'), x); },
  backup() { save('daftar-' + iso(Date.now()) + '.json', JSON.stringify({ app: 'daftar', v: 2, sid: S.cfg.sid, name: S.cfg.name, ops: [...map.values()] })).then(ok => { if (demo || ok === false) return; fileAt = Date.now(); LS.set('fileAt', fileAt); draw(); });  }, restore() { $('#restore').click(); },
  xlsx() {
    const [a, b] = range(), k = v => Math.round(v) / K(), r = D.profit(S, a, b), [m0] = itemSales(a, b), name = i => S.products[i]?.name || '', sales = Object.values(S.sales).filter(s => s.t >= a && s.t < b).sort((x, y) => x.t - y.t), T = t => S.cfg.name + ' — ' + t, c = cur();
    const f = Docs.xlsx([
      { name: 'الملخص', title: T('ملخص الأرباح'), cols: [['البند', 34, 't'], ['المبلغ (' + c + ')', 22, 'm']], rows: [['إجمالي المبيعات', k(r.sales)], ['الخصومات', -k(r.disc)], ['المرتجعات', -k(r.returns)], ['صافي المبيعات', k(r.net)], ['تكلفة البضاعة يلي انباعت', -k(r.cogs)], ['مجمل الربح', k(r.gross)], ...Object.entries(r.cats).filter(x => x[1]).map(x => ['مصروف: ' + x[0], -k(x[1])]), ['تالف وفروقات جرد', -k(r.shrink)], ['فروقات الصندوق', -k(r.cashdiff)], ['صافي الربح', k(r.profit)]] },
      { name: 'الفواتير', title: T('فواتير البيع'), cols: [['رقم الفاتورة', 16, 't'], ['التاريخ', 20, 'd'], ['البائع', 18, 't'], ['الزبون', 20, 't'], ['الإجمالي', 16, 'm'], ['المدفوع', 16, 'm'], ['الباقي', 16, 'm'], ['المرتجع', 14, 'm'], ['الحالة', 12, 't']], rows: sales.map(s => [s.no, s.t, s.by, S.parties[s.party]?.name || '', k(s.net), k(s.paid), k(s.net - s.paid), k(s.returned), S.voided[s.id] ? 'ملغاة' : 'صحيحة']) },
      { name: 'تفاصيل البيع', title: T('الأصناف بكل فاتورة'), cols: [['رقم الفاتورة', 16, 't'], ['التاريخ', 20, 'd'], ['الصنف', 28, 't'], ['الكمية', 12, 'q'], ['الوحدة', 12, 't'], ['السعر', 14, 'm'], ['المبلغ', 16, 'm'], ['التكلفة', 16, 'm'], ['الحالة', 12, 't']], rows: sales.flatMap(s => s.lines.map(l => [s.no, s.t, name(l.pid), l.n, l.un, k(l.price), k(l.a), k(l.cost), S.voided[s.id] ? 'ملغاة' : 'صحيحة'])) },
      { name: 'أرباح الأصناف', title: T('أرباح الأصناف'), cols: [['الصنف', 28, 't'], ['الكمية', 14, 'q'], ['المبيعات', 18, 'm'], ['التكلفة', 18, 'm'], ['الربح', 18, 'm']], rows: Object.entries(m0).sort((x, y) => y[1].a - x[1].a).map(([i, x]) => [name(i), x.q / 1000, k(x.a), k(x.c), k(x.a - x.c)]), total: [2, 3, 4] },
      { name: 'البضاعة', title: T('البضاعة الموجودة هلق'), cols: [['الصنف', 28, 't'], ['القسم', 26, 't'], ['الكمية', 14, 'q'], ['الوحدة', 12, 't'], ['سعر البيع', 16, 'm'], ['متوسط التكلفة', 18, 'm'], ['القيمة', 18, 'm']], rows: prods().map(p => [p.name, p.cat || '', p.qty / 1000, p.unit, k(p.price), k(p.avg), k(p.val)]), total: [6] },
      { name: 'الديون', title: T('الديون هلق'), cols: [['الاسم', 26, 't'], ['النوع', 14, 't'], ['الهاتف', 20, 't'], ['المبلغ', 18, 'm']], rows: [...people('c').map(p => [p.name, 'إلنا عنده', p.phone || '', k(p.bal)]), ...people('s').map(p => [p.name, 'إله عنا', p.phone || '', k(p.bal)])].filter(x => x[3]) }
    ]);
    save('daftar-' + iso(Date.now()) + '.xlsx', f);
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const { a, x = '' } = b.dataset; if (Object.hasOwn(A, a)) A[a](x); else if (Object.hasOwn(sheets, a)) open(a, x); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'find') { find = t.value; drawHits(); } else if (t.id === 'bfind') $('#bhits').innerHTML = bhits(t.value);
  else if (t.dataset.cnt) { const v = num(t.value); if (v >= 0) counted[t.dataset.cnt] = t.value; else delete counted[t.dataset.cnt]; if (!demo) LS.set('counted', counted); $('[data-a=countDone]').textContent = 'اعتماد الجرد' + (Object.keys(counted).length ? ' (' + Object.keys(counted).length + ')' : ''); }
  else if (t.dataset.qty) { const l = cart.lines[t.dataset.qty], n = num(t.value); l.n = n > 0 ? n : 0; $('#lt' + t.dataset.qty).innerHTML = M(Math.round(l.n * l.price)); $('#tot').innerHTML = M(totals().net); drafts(); }
  if (t.id === 'bdisc' || t.id === 'bextra') $('#bpaid').value = plain(buySum()); live();
});
document.addEventListener('change', e => { const t = e.target; if (t.id === 'bparty') { buy.party = t.value; drafts(); } if (t.id === 'balat') { balAt = t.value; draw(); } if (t.id === 'ccat') { countCat = t.value; draw(); } if (t.id === 'pfrom') { from = t.value; draw(); } if (t.id === 'pto') { to = t.value; draw(); } });
/* بعد 15 دقيقة بدون لمس، منرجع لوضع البيع */
let touched = Date.now(); for (const x of ['pointerdown', 'keydown']) addEventListener(x, () => touched = Date.now(), true);
setInterval(() => { if (pin && owner() && !demo && S.cfg.name && Date.now() - touched > 9e5) { drafts(); A.lock(); } }, 30000);
document.addEventListener('visibilitychange', async () => { if (!H && !document.hidden && !demo) { try { const l = await Plat.local.load(); l.forEach(o => saved.add(o.id)); if (mergeOps(l) && !dlg.open) draw(); } catch { } } });
document.addEventListener('keydown', e => {
  const t = e.target; if (view === 'sell' && !dlg.open && /^\d$/.test(e.key) && !/INPUT|SELECT|TEXTAREA/.test(t.tagName)) $('#find')?.focus();
  if (e.key !== 'Enter') return;
  if (t.id === 'find' && view === 'sell') { const r = byCode(t.value); const h = hits(t.value); if (r || h.length === 1) { find = t.value = ''; put(...(r || [h[0], 'b'])); drawHits(); } }
  else if (t.id === 'bfind') { const r = byCode(t.value); if (r) open('bpick', r[0].id); } else if (t.id === 'code') found(t.value, sheet[1]); else if (t.id === 'pin') A.unlock();
});
$('#shot').addEventListener('change', async e => {
  const f = e.target.files[0], x = sheet?.[1]; e.target.value = ''; if (!f) return; const say = s => { const n = $('#scanmsg'); if (n) { n.hidden = false; n.textContent = s; } }; say('عم نقرأ الصورة…'); let c = '';
  try { if ('BarcodeDetector' in window) c = (await new BarcodeDetector().detect(await createImageBitmap(f)))[0]?.rawValue || ''; } catch { }
  if (!c) try {
    if (!window.ZXing) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    const u = URL.createObjectURL(f); try { c = (await new ZXing.BrowserMultiFormatReader().decodeFromImageUrl(u)).getText(); } finally { URL.revokeObjectURL(u); }
  } catch { }
  if (c) found(c, x); else say('ما انقرأ الباركود. قرّب الصورة وخليها واضحة، أو اكتب الرقم.');
});
$('#pic').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const b = await createImageBitmap(f), k = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(b, (b.width - k) / 2, (b.height - k) / 2, k, k, 0, 0, 128, 128); draftPic = c.toDataURL('image/jpeg', .6); $('#ppic').innerHTML = pic({ img: draftPic }); } catch { toast('ما قدرنا نفتح الصورة'); }
});
$('#restore').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const d = await Plat.unpack(await f.arrayBuffer()); if (d.app !== 'daftar' || !Array.isArray(d.ops)) throw 0; if (demo) return toast('اخرج من التجربة أولاً'); if (S.cfg.name && !owner()) return toast('هالعملية لصاحب المتجر بس'); if (S.cfg.sid && d.sid && d.sid !== S.cfg.sid) return toast('هالنسخة لمحل ثاني'); const fresh = !S.cfg.name; let n = 0; for (const o of d.ops) if (o && typeof o.id === 'string' && !map.has(o.id)) { map.set(o.id, o); if (H) pending.add(o.id); n++; } scrub(); S = D.replay([...map.values()]); persist(); if (H) flush(); else soon(); close(); draw(); if (fresh) open('pinNew'); toast('رجعت ' + n + ' عملية ناقصة'); } catch { toast('هالملف مو نسخة احتياطية من دفتر'); }
});

/* بيانات التجربة: وهمية بالكامل ولا تُحفظ */
function sample() {
  let i = 0, sn = 0; const n = Date.now(), L = [], T = (d, k, o) => L.push({ id: 'd' + (++i), k, t: Math.min(n - 1000 + i, day(new Date(), -d) + 32400000 + i * 60000), by: 'صاحب المتجر', ...o });
  T(20, 'cfg', { v: { name: 'بقالة التجربة', cur: 'new', round: 100 } }); T(20, 'capital', { amt: 3000000 }); T(20, 'rate', { rate: 15000 });
  T(20, 'party', { v: { id: 's1', kind: 's', name: 'مورد الجملة' } }); T(20, 'party', { v: { id: 'c1', kind: 'c', name: 'أبو محمد', limit: 100000 } }); T(20, 'party', { v: { id: 'c2', kind: 'c', name: 'أم خالد' } });
  const P = [['p1', 'رز 1 كيلو', 'الأرز والحبوب', 'كيلو', 9000, 7200, 40], ['p2', 'سكر', 'السكر', 'كيلو', 7500, 6300, 50], ['p3', 'زيت 1 ليتر', 'الزيوت والدهون', 'عبوة', 21000, 17500, 24], ['p4', 'شاي 500 غرام', 'الشاي والقهوة', 'باكيت', 32000, 26500, 12], ['p5', 'عصير', 'العصائر', 'قطعة', 2500, 1800, 72], ['p6', 'معكرونة', 'الأرز والحبوب', 'باكيت', 5500, 4300, 30], ['p7', 'صابون', 'مواد التنظيف', 'قطعة', 4000, 3000, 6], ['p8', 'جبنة بيضا', 'الألبان والأجبان', 'كيلو', 38000, 31000, 8]];
  for (const p of P) T(19, 'product', { v: { id: p[0], name: p[1], cat: p[2], unit: p[3], price: p[4], min: 5, codes: [], ...(p[0] === 'p5' ? { pack: 12, packName: 'كرتونة', packPrice: 28000 } : {}) } });
  const tot = P.reduce((a, p) => a + p[5] * p[6], 0); T(18, 'buy', { lines: P.map(p => ({ pid: p[0], q: p[6] * 1000, c: p[5] * p[6], exp: p[0] === 'p8' ? iso(day(new Date(), 6)) : p[0] === 'p5' ? iso(day(new Date(), 25)) : undefined })), paid: tot - 400000, party: 's1', rate: 15000 });
  const s = (d, ls, paid, party) => { const lines = ls.map(([k, q]) => { const p = P[k - 1]; return { pid: p[0], q: q * 1000, n: q, un: p[3], price: p[4], a: Math.round(p[4] * q) }; }), net = lines.reduce((a, l) => a + l.a, 0); T(d, 'sale', { lines, disc: 0, paid: paid ?? net, party, no: 'T-' + ++sn }); };
  s(5, [[1, 5], [2, 3], [3, 2]]); s(3, [[4, 2], [5, 12]], 40000, 'c1'); s(2, [[8, 1.5], [6, 4]]); T(1, 'exp', { cat: 'كهرباء', amt: 45000 }); T(1, 'pay', { party: 's1', amt: 150000 }); s(1, [[1, 4], [7, 2]], 0, 'c2');
  T(1, 'exp', { cat: 'إيجار', amt: 300000, due: true, day: iso(day(new Date(), 3)) }); T(0, 'rate', { rate: 15700 }); s(0, [[1, 3], [2, 2], [5, 6]]); s(0, [[3, 2], [4, 1]]); s(0, [[8, 0.75], [6, 3]], 20000, 'c1'); return L;
}

const font = () => { const z = LS.get('font', '1'); m.style.zoom = dlg.style.zoom = z; };
font();
/* الصفحة تتحدث وهي مفتوحة: نحفظ النافذة المفتوحة وما كُتب فيها */
const hot = window.claude?.hot;
const keep = () => ({ sheet, demo, f: [...document.querySelectorAll('#m input[id],#m select[id],#dlg input[id],#dlg select[id]')].filter(e => e.type !== 'password' && e.type !== 'checkbox' && !e.dataset.cnt).map(e => [e.id, e.value]) });
addEventListener('input', () => hot?.snapshot(keep), true);
const boot = d => { draw(); const old = LS.get('demo', null); if (!S.cfg.name && (d?.demo || old)) A.demo('', Array.isArray(old) && old.length ? old : null); if (d?.sheet && S.cfg.name) try { open(...d.sheet); } catch { } for (const [i, v] of d?.f || []) { const e = document.getElementById(i); if (e) e.value = v; } };
if (H) hot?.ready ? hot.ready(boot) : boot(hot?.data);
else Plat.local.load().then(l => { l.forEach(o => { map.set(o.id, o); saved.add(o.id); }); S = D.replay([...map.values()]); }, () => toast('المتصفح ما سمح بالحفظ. لا تستعمل نافذة خاصة')).then(() => { boot(); if (drv.on) Plat.drive.loadGis().catch(() => { }); });
if (Plat.native) { window.appBack = () => { if (dlg.open) { close(); return true; } if (S.cfg.name && view !== 'home') { A.go('home'); return true; } return false; }; setTimeout(() => { if (drv.on && !demo) driveSync(true); }, 3000); }
if (!H && !Plat.native && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
connect().then(() => { if (!S.cfg.name) draw(); }); setTimeout(() => { if (dbState === 'wait') { dbState = 'late'; if (!S.cfg.name) draw(); } }, 10000);
}
