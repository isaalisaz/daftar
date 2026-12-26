// يفتح التطبيق على محاكي أندرويد، يعمل محل وبيعة، يقطع النت ويقتل التطبيق، ويتأكد إن كل شي ضل محفوظ
import { execSync } from 'node:child_process';
const P = 'io.github.isaalisaz.daftar.debug', sh = c => execSync('adb ' + c, { encoding: 'utf8' }), nap = t => new Promise(r => setTimeout(r, t)), say = t => console.log('::notice title=smoke::' + t);
async function connect() {
  sh(`shell am start -W -n ${P}/io.github.isaalisaz.daftar.MainActivity`);
  for (let i = 0; i < 40; i++) { await nap(1500); try { const pid = sh('shell pidof ' + P).trim(); sh('forward tcp:9333 localabstract:webview_devtools_remote_' + pid); const l = await (await fetch('http://127.0.0.1:9333/json')).json(); const t = l.find(x => x.url.includes('index.html')); if (t) { const w = new WebSocket(t.webSocketDebuggerUrl.replace(/ws:\/\/[^/]*/, 'ws://127.0.0.1:9333')); await new Promise((a, b) => { w.onopen = a; w.onerror = b; }); let n = 0; const q = {}; w.onmessage = m => { const d = JSON.parse(m.data); q[d.id]?.(d); }; const js = s => new Promise(r => { const id = ++n; q[id] = d => { if (d.result?.exceptionDetails) throw Error(JSON.stringify(d.result.exceptionDetails).slice(0, 400)); r(d.result.result.value); }; w.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: s, awaitPromise: true, returnByValue: true, userGesture: true } })); }); await nap(1500); return js; } } catch (e) { if (i === 39) throw e; } }
}
const must = (c, t) => { if (!c) throw Error('فشل: ' + t); say('ok: ' + t); };
let js = await connect();
say('webview ' + await js('navigator.userAgent.match(/Chrome\\/[\\d.]+/)[0]'));
await js(`(async()=>{const $=s=>document.querySelector(s),nap=t=>new Promise(r=>setTimeout(r,t)),A=(a,x)=>[...document.querySelectorAll('[data-a="'+a+'"]')].filter(e=>x==null||e.dataset.x===x).pop().click();
$('#hname').value='فحص';$('#hcash').value='100';$('#hpin').value='1234';$('#hok').checked=true;A('start');await nap(3000);A('close');A('prod');$('#pname').value='رز';$('#pprice').value='90';$('#pcost').value='72';$('#pqty').value='10';A('saveProd');A('go','sell');A('pick');A('cashsale');await nap(1500);})()`);
must(await js(`document.querySelector('#dlg').innerText.includes('90')`), 'بيعة');
must(await js(`getComputedStyle(document.querySelector('header')).backgroundColor`) === 'rgb(23, 63, 50)', 'ألوان');
await js(`document.querySelector('[data-a=sendInv]').click()`); await nap(5000);
must(/Chooser|Resolver/i.test(sh('shell dumpsys activity activities')), 'نافذة مشاركة صورة الفاتورة'); sh('shell input keyevent 4'); await nap(1500);
must(await js(`Plat.native.save('t.xlsx',Docs.xlsx([{name:'a',title:'b',cols:[['c',10,'t']],rows:[['d']]}])).then(()=>true)`), 'حفظ ملف بالتنزيلات');
must(sh('shell ls /sdcard/Download').includes('t.xlsx'), 'الملف موجود');
say('google بدون حساب: ' + await js(`Plat.native.token(false).then(()=>'token',e=>e.message)`));
js(`Plat.native.scan()`); await nap(5000); must(/ScanActivity|GrantPermissions/.test(sh('shell dumpsys activity activities')), 'فتح الكاميرا للباركود'); sh('shell input keyevent 4'); await nap(1000); sh('shell input keyevent 4'); await nap(1000);
// الكاميرا نفسها: بتوصل الصور للقارئ، والرجوع بيرجّع عالتطبيق
sh(`shell pm grant ${P} android.permission.CAMERA`); sh('logcat -c'); js(`Plat.native.scan().then(c=>window.sc='['+c+']')`); await nap(9000);
const cl = sh('logcat -d -s DaftarScan'); must(/frames \d+x\d+/.test(cl), 'الكاميرا شغّالة: ' + cl.match(/frames \d+x\d+/)?.[0]);
import('node:fs').then(f => f.writeFileSync('scan.png', execSync('adb exec-out screencap -p', { maxBuffer: 3e7 }))); await nap(2500); sh('shell input keyevent 4'); await nap(1500); must(await js('window.sc') === '[]', 'الرجوع بدون مسح');
// صور باركود صعبة: مايلة، مقلوبة، باهتة، مغبّشة، بعيدة عن النص
sh('root'); await nap(4000);
const F = '/data/data/' + P + '/files'; let bad = [], res = [];
for (const f of (await import('node:fs')).readdirSync('bc')) { sh(`push bc/${f} /data/local/tmp/${f}`); sh(`shell "chmod 644 /data/local/tmp/${f}; run-as ${P} mkdir -p files; run-as ${P} cp /data/local/tmp/${f} files/${f}"`); sh('logcat -c'); sh(`shell am start -n ${P}/io.github.isaalisaz.daftar.ScanActivity --es test ${F}/${f}`); await nap(3000); const lg = sh('logcat -d -s DaftarScan ActivityTaskManager:W ActivityManager:W'), q = lg.match(/test \S+ (\S+) (\S+)/), r = q ? q.slice(1).join(' / ') : lg.trim().split('\n').pop().slice(-160), want = f.split('_')[0]; res.push(f.split('_')[1] + ' ' + r); if (!q || !q.slice(1).includes(want) || q.slice(1).some(v => v !== want && v !== 'none')) bad.push(f + '=' + r); }
say(res.join(' | ')); must(!bad.length, 'قراءة كل الصور الصعبة ' + bad.join(' ')); js = await connect();
sh('shell svc wifi disable'); sh('shell svc data disable'); sh('shell am force-stop ' + P); await nap(1500);
js = await connect();
must(await js(`document.querySelector('h1').innerText==='فحص'`), 'فتح بدون نت بعد الإغلاق');
must(await js(`(document.querySelector('[data-a=go][data-x=stock]').click(),document.querySelector('#hits').innerText.includes('9'))`), 'الكمية محفوظة');
must(!/FATAL EXCEPTION/.test(sh('logcat -d -s AndroidRuntime:E')), 'بدون انهيار');
process.exit(0);
