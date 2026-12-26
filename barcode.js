/* قارئ باركود المنتجات (EAN-13 / UPC-A / EAN-8) للأجهزة يلي متصفحها ما فيه قارئ، متل آيفون. بيشتغل على الجهاز بدون نت */
(function (root) {
  const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number)), GP = L.map(p => [...p].reverse());
  const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const digit = (r, i, g) => { // أقرب رقم لأربع خطوط متتالية، أو -1 إذا مو واضح
    const t = r[i] + r[i + 1] + r[i + 2] + r[i + 3]; let best = -1, e1 = 9, e2 = 9;
    for (const [set, add] of g ? [[L, 0], [GP, 10]] : [[L, 0]]) set.forEach((p, d) => { let e = 0; for (let k = 0; k < 4; k++) e += Math.abs(r[i + k] * 7 / t - p[k]); if (e < e1) { e2 = e1; e1 = e; best = d + add; } else if (e < e2) e2 = e; });
    return e1 < 1.6 && e2 - e1 > .25 ? best : -1;
  };
  const check = s => { let t = 0; for (let i = s.length - 2, w = 3; i >= 0; i--, w = 4 - w) t += s[i] * w; return (10 - t % 10) % 10 === +s[s.length - 1]; };
  const even = (r, i, n, m) => { for (let k = 0; k < n; k++) if (r[i + k] < m * .4 || r[i + k] > m * 1.9) return false; return true; };
  function runs(r) { // r يبدأ بأبيض: المواقع الفردية سوداء
    for (const n of [6, 4]) for (let i = 1; i + 6 + n * 8 + 5 <= r.length; i += 2) {
      const m = (r[i] + r[i + 1] + r[i + 2]) / 3, len = n * 14 + 11, a = i + 3, c = a + n * 4, b = c + 5, z = b + n * 4;
      if (r[i - 1] < m * 4 || !even(r, i, 3, m)) continue;
      let w = 0; for (let k = i; k < z + 3; k++) w += r[k]; const u = w / len; if (u < m * .6 || u > m * 1.6 || !even(r, c, 5, u) || !even(r, z, 3, u)) continue;
      let s = '', par = '', ok = true;
      for (let k = 0; k < n && ok; k++) { const d = digit(r, a + k * 4, n === 6); if (d < 0) ok = false; else { s += d % 10; par += d > 9 ? 'G' : 'L'; } }
      for (let k = 0; k < n && ok; k++) { const d = digit(r, b + k * 4, false); if (d < 0) ok = false; else s += d; }
      if (!ok) continue; if (n === 6) { const f = FIRST.indexOf(par); if (f < 0) continue; s = f + s; }
      if (check(s) && /[1-9]/.test(s)) return s;
    } return '';
  }
  function line(v) {
    const n = v.length, W = Math.max(12, n >> 4), sum = new Float64Array(n + 1); for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + v[i];
    const r = []; let dark = false, at = 0;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - W), b = Math.min(n, i + W + 1), d = v[i] < (sum[b] - sum[a]) / (b - a) - 5; if (d !== dark) { r.push(i - at); at = i; dark = d; } } r.push(n - at);
    // حواف أدق: نصف الفرق بين قيمتي النقطتين يصحّح عرض الخط
    if (r.length < 40) return ''; return runs(r) || runs((r.length % 2 ? r : [...r, 0]).slice().reverse());
  }
  /* يحتاج قراءتين متطابقتين من سطرين مختلفين حتى ما يعطي رقم غلط */
  function decode(img) {
    const { data: D, width: w, height: h } = img, g = new Uint8Array(w * h), seen = {}; for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (D[j] * 77 + D[j + 1] * 150 + D[j + 2] * 29) >> 8;
    const hit = v => { const s = line(v); return s && (seen[s] = (seen[s] || 0) + 1) > 1 ? s : ''; };
    for (const [n, m, sx, sy] of [[w, h, 1, w], [h, w, w, 1]]) for (let k = 0; k < 30; k++) {
      const y = Math.round(m * (.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .03)); if (y < 1 || y > m - 2) continue;
      const v = new Float32Array(n); for (let x = 0; x < n; x++) { const o = x * sx + y * sy; v[x] = (g[o - sy] + g[o] + g[o + sy]) / 3; } const s = hit(v); if (s) return s;
    } return '';
  }
  root.Barcode = { decode, check };
})(typeof window !== 'undefined' ? window : globalThis);
