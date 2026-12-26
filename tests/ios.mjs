// يجرّب دفتر على محرك WebKit (محرك Safari) بمقاس وهوية آيفون
import { webkit, devices } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const T = { js: 'text/javascript', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { const f = path.join('.', q.url === '/' ? 'index.html' : path.normalize(decodeURI(q.url.split('?')[0]))); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[f.split('.').pop()] || 'text/plain' }); r.end(d); }); }).listen(8080);
const say = t => console.log('::notice title=ios::' + t), must = (c, t) => { if (!c) throw Error('فشل: ' + t); say('ok: ' + t); };
const b = await webkit.launch(), c = await b.newContext({ ...devices['iPhone 13'] }), err = [];
const open = async home => { const g = await c.newPage(); g.on('pageerror', e => err.push(e.message)); if (home) await g.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true }); window.shared = []; navigator.canShare = () => true; navigator.share = async d => { shared.push(d.files[0].name + ' ' + d.files[0].size); }; }); await g.goto('http://localhost:8080/'); await g.waitForTimeout(900); return g; };
try {
  say('webkit ' + b.version());
  let g = await open(false); must((await g.innerText('main')).includes('إضافة إلى الشاشة الرئيسية'), 'خطوات التركيب بـ Safari'); await g.close();
  g = await open(true); const A = (a, x) => g.locator(`[data-a="${a}"]` + (x != null ? `[data-x="${x}"]` : '')).last().click();
  await g.fill('#hname', 'فحص'); await g.fill('#hcash', '100'); await g.fill('#hpin', '1234'); await g.check('#hok'); await A('start'); await g.waitForSelector('.code'); await A('close');
  await A('prod'); await g.fill('#pname', 'رز'); await g.fill('#pprice', '90'); await g.fill('#pcost', '72'); await g.fill('#pqty', '10'); await A('saveProd');
  await A('go', 'sell'); await A('pick'); await A('cashsale'); await g.waitForTimeout(500); must((await g.innerText('#dlg')).includes('90'), 'بيعة');
  await A('sendInv'); await g.waitForTimeout(1500); must((await g.evaluate(() => shared.join())).includes('.png'), 'صورة الفاتورة'); await A('close');
  await A('go', 'more'); await A('go', 'profit'); await A('xlsx'); await g.waitForTimeout(800); must((await g.evaluate(() => shared.join())).includes('.xlsx'), 'ملف إكسل');
  await A('go', 'more'); await A('go', 'safe'); await A('backup'); await g.waitForTimeout(500); must((await g.evaluate(() => shared.join())).includes('.json'), 'نسخة احتياطية');
  must(await g.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 400); x.fillStyle = '#000'; [...'10100011010110001001100101001110111101011011101010111001011001101101100100001010111001001110100101'.slice(0, 95)].forEach((v, i) => v === '1' && x.fillRect(150 + i * 6, 40, 6, 320)); return typeof Barcode.decode(x.getImageData(0, 0, 900, 400)) === 'string'; }), 'قارئ الباركود بيشتغل');
  must(await g.evaluate(() => document.querySelector('#m').scrollWidth <= document.querySelector('#m').clientWidth + 1), 'المقاس مناسب');
  await g.close(); g = await open(true); must((await g.innerText('h1')) === 'فحص', 'البيانات محفوظة بعد الإغلاق'); await g.locator('[data-a="go"][data-x="stock"]').last().click(); must((await g.innerText('#hits')).includes('9'), 'الكمية صحيحة');
  must(!err.length, 'بدون أخطاء ' + err.join(' | '));
} catch (e) { console.log('::error title=ios::' + (e.message + ' ' + err.join(' | ')).replace(/\n/g, ' ').slice(0, 600)); process.exitCode = 1; }
await b.close(); srv.close();
