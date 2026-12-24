/* الحفظ على الجهاز، الرمز، والنسخ إلى Google Drive صاحب المحل */
{
  const te = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  /* ---- تطبيق أندرويد: الجسر مع الجهاز ---- */
  const N = window.DaftarNative || null, wait = {}; let seq = 0;
  window.__daftar = (id, ok, v) => { const w = wait[id]; delete wait[id]; if (w) ok ? w[0](v) : w[1](Error(v || 'failed')); };
  const ask = (f, ...a) => new Promise((ok, no) => { const id = String(++seq); wait[id] = [ok, no]; N[f](id, ...a); });
  const b64 = async b => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const native = N && { scan: () => ask('scan'), save: async (n, b) => ask('save', n, b.type || 'application/octet-stream', await b64(b)), share: async (n, b, t) => ask('share', n, b.type, await b64(b), t || ''), print: t => N.print(t), copy: t => N.copy(t), token: i => ask('token', !!i), stale: t => N.stale(t), revoke: t => ask('revoke', t) };
  /* ---- قاعدة الجهاز ---- */
  let dbp;
  const dbo = () => dbp ??= new Promise((ok, no) => { const r = indexedDB.open('daftar', 1); r.onupgradeneeded = () => r.result.createObjectStore('ops', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, f) => { const d = await dbo(); return new Promise((ok, no) => { const t = d.transaction('ops', mode, { durability: 'strict' }), r = f(t.objectStore('ops')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
  const local = { load: () => tx('readonly', s => s.getAll()), put: l => tx('readwrite', s => { for (const o of l) s.put(o); }), clear: () => tx('readwrite', s => s.clear()) };

  /* ---- الرمز ---- */
  const salt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = async (pin, s) => { const k = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(s), iterations: 210000 }, k, 256)); };

  /* ---- ضغط ---- */
  const pipe = async (blob, s) => new Uint8Array(await new Response(blob.stream().pipeThrough(s)).arrayBuffer());
  const pack = o => pipe(new Blob([JSON.stringify(o)]), new CompressionStream('gzip'));
  const unpack = async buf => { const u = new Uint8Array(buf), gz = u[0] === 31 && u[1] === 139; return JSON.parse(new TextDecoder().decode(gz ? await pipe(new Blob([u]), new DecompressionStream('gzip')) : u)); };

  /* ---- Google Drive ---- */
  const SCOPE = 'https://www.googleapis.com/auth/drive.file', API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files', FOLDER = 'دفتر - نسخة احتياطية';
  let token = '', until = 0, gis;
  const cid = () => native ? 'native' : window.DAFTAR_CONFIG?.googleClientId || '';
  const loadGis = () => native ? Promise.resolve() : gis ??= new Promise((ok, no) => { if (window.google?.accounts?.oauth2) return ok(); const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => { gis = null; s.remove(); no(Error('offline')); }; document.head.append(s); });
  const live = () => !!token && Date.now() < until;
  // تُستدعى من ضغطة زر فقط: Google قد يفتح نافذة الموافقة
  const nativeToken = async i => { token = await native.token(i); until = Date.now() + 45 * 60000; };
  const quiet = async () => { if (live()) return true; if (!native) return false; try { await nativeToken(false); return true; } catch { return false; } };
  const signIn = () => native ? nativeToken(true) : new Promise((ok, no) => {
    if (!window.google?.accounts?.oauth2) return no(Error('offline'));
    google.accounts.oauth2.initTokenClient({ client_id: cid(), scope: SCOPE, callback: r => { if (!r.access_token || !google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return no(Error('denied')); token = r.access_token; until = Date.now() + (Number(r.expires_in) - 60) * 1000; ok(); }, error_callback: () => no(Error('closed')) }).requestAccessToken();
  });
  async function call(url, o = {}) {
    const r = await fetch(url, { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + token } });
    if (r.status === 401) { native?.stale(token); token = ''; throw Error('expired'); }
    if (r.status === 403 && /storageQuota/.test(await r.clone().text())) throw Error('full');
    if (!r.ok) throw Error('drive ' + r.status); return r;
  }
  async function list(q, fields) {
    let out = [], page = '';
    do { const r = await (await call(API + '?' + new URLSearchParams({ q, pageSize: '100', fields: `nextPageToken,files(${fields})`, ...(page && { pageToken: page }) }))).json(); out = out.concat(r.files || []); page = r.nextPageToken || ''; } while (page);
    return out;
  }
  const files = () => list("appProperties has { key='daftar' and value='ops' } and trashed=false", 'id,modifiedTime,appProperties,size');
  const read = async f => { const d = await unpack(await (await call(`${API}/${f.id}?alt=media`)).arrayBuffer()); if (d.app !== 'daftar' || !Array.isArray(d.ops)) throw Error('bad file'); return d; };
  const seen = {}; // الملف ← آخر تعديل قرأناه
  async function folder() {
    const f = (await list("mimeType='application/vnd.google-apps.folder' and appProperties has { key='daftar' and value='folder' } and trashed=false", 'id'))[0]; if (f) return f.id;
    return (await (await call(API + '?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder', appProperties: { daftar: 'folder' } }) })).json()).id;
  }
  /* كل جهاز يكتب ملفه فقط، ويقرأ ملفات الأجهزة الثانية ويدمجها قبل الكتابة */
  async function sync({ sid, name, device, merge, get }) {
    const all = (await files()).filter(f => f.appProperties?.sid === sid);
    for (const f of all) if (seen[f.id] !== f.modifiedTime) { merge((await read(f)).ops); seen[f.id] = f.modifiedTime; }
    const mine = all.find(f => f.appProperties.device === device), ops = get(), body = await pack({ app: 'daftar', v: 2, sid, name, ops });
    let r;
    if (mine) r = await (await call(`${UP}/${mine.id}?uploadType=media&fields=id,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': 'application/gzip' }, body })).json();
    else {
      const meta = { name: `${name} - ${device}.json.gz`, parents: [await folder()], appProperties: { daftar: 'ops', sid, device } }, b = 'daftar' + salt();
      r = await (await call(UP + '?uploadType=multipart&fields=id,modifiedTime', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/gzip\r\n\r\n`, body, `\r\n--${b}--`]) })).json();
    }
    seen[r.id] = r.modifiedTime; return ops.length;
  }
  // محلات موجودة بحساب Google، لاسترجاعها على جهاز جديد
  async function shops() { const m = {}; for (const f of await files()) { const d = await read(f), s = m[d.sid] ??= { sid: d.sid, name: d.name, ops: [] }; s.ops.push(...d.ops); } return Object.values(m); }
  const unlink = () => new Promise(ok => { const t = token; token = ''; until = 0; if (native) return t ? native.revoke(t).then(ok, ok) : ok(); if (t && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(t, ok); else ok(); setTimeout(ok, 4000); });
  window.Plat = { native, hosted: !!window.claude, local, salt, hash, pack, unpack, drive: { cid, loadGis, signIn, live, quiet, sync, shops, unlink } };
}
