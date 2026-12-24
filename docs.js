/* المستندات: صورة فاتورة، صفحة طباعة، وملف Excel حقيقي. بدون مكتبات خارجية */
{
  const G = '#173f32', O = '#f2d592', I = '#14251f', S = '#5b6d65', R = '#b3261e', FONT = 'system-ui,"Segoe UI","Noto Sans Arabic",Tahoma,sans-serif';
  /* وثيقة = {shop, phone, title, no, date, meta:[[اسم,قيمة]], head:[..], rows:[[اسم,تفصيل,مبلغ]], sums:[[اسم,مبلغ,نوع]], stamp:[نص,جيد؟], foot} */
  function draw(d) {
    const W = 1080, P = 64, c = document.createElement('canvas'), x = c.getContext('2d'); let y = 0;
    const f = (s, b) => x.font = `${b ? 700 : 400} ${s}px ${FONT}`;
    const wrap = (t, w) => { const o = []; let l = ''; for (const k of String(t).split(' ')) { const n = l ? l + ' ' + k : k; if (x.measureText(n).width > w && l) { o.push(l); l = k; } else l = n; } o.push(l); return o; };
    const T = (t, px, py, col, al = 'right', dir = 'rtl') => { x.fillStyle = col; x.textAlign = al; x.direction = dir; x.fillText(t, px, py); };
    const line = col => { x.fillStyle = col; x.fillRect(P, y, W - 2 * P, 2); };
    const go = real => {
      y = 0; if (real) { x.fillStyle = '#fff'; x.fillRect(0, 0, W, c.height); } x.textBaseline = 'alphabetic';
      f(64, 1); const n = wrap(d.shop, W - 2 * P), hh = 96 + n.length * 78 + (d.phone ? 48 : 0); x.fillStyle = G; x.fillRect(0, 0, W, hh); x.fillStyle = O; x.fillRect(0, hh, W, 10);
      y = 116; for (const l of n) { T(l, W / 2, y, O, 'center'); y += 78; } if (d.phone) { f(34); T(d.phone, W / 2, y - 22, '#fff', 'center', 'ltr'); } y = hh + 88;
      f(46, 1); T(d.title, W - P, y, I); if (d.no) { f(40, 1); T(d.no, P, y, G, 'left', 'ltr'); } y += 56; f(32); T(d.date, W - P, y, S);
      if (d.stamp) { f(34, 1); const w = x.measureText(d.stamp[0]).width + 48; x.fillStyle = d.stamp[1] ? G : R; x.beginPath(); x.roundRect ? x.roundRect(P, y - 40, w, 58, 29) : x.rect(P, y - 40, w, 58); x.fill(); T(d.stamp[0], P + w / 2, y, '#fff', 'center'); } y += 26;
      for (const [k, v] of d.meta || []) if (v) { y += 48; f(34); T(k, W - P, y, S); f(34, 1); const kw = 190; T(String(v), W - P - kw, y, I); }
      y += 44; x.fillStyle = '#eef4f0'; x.fillRect(P, y, W - 2 * P, 68); f(32, 1); T(d.head[0], W - P - 20, y + 45, G); T(d.head[1], P + 20, y + 45, G, 'left'); y += 68;
      for (const [a, b, v] of d.rows) { f(38, 1); const L = wrap(a, W - 2 * P - 280); y += 58; T(String(v), P + 20, y, I, 'left', 'ltr'); for (const l of L) { f(38, 1); T(l, W - P - 20, y, I); y += 50; } y -= 50; if (b) { y += 44; f(30); T(b, W - P - 20, y, S); } y += 26; line('#dbe5df'); }
      y += 22; for (const [a, v, k] of d.sums) if (k === 'big') { x.fillStyle = G; x.fillRect(P, y, W - 2 * P, 112); f(42, 1); T(a, W - P - 28, y + 72, '#fff'); f(56, 1); T(String(v), P + 28, y + 76, O, 'left', 'ltr'); y += 126; } else { y += 46; f(36, k === 'red'); T(a, W - P - 20, y, k === 'red' ? R : S); f(38, 1); T(String(v), P + 20, y, k === 'red' ? R : I, 'left', 'ltr'); y += 18; }
      y += 72; f(32); for (const l of wrap(d.foot || '', W - 2 * P)) { T(l, W / 2, y, S, 'center'); y += 44; } y += 30;
    };
    c.width = W; c.height = 10; go(); c.height = Math.ceil(y); go(true); return c;
  }
  const png = d => new Promise((ok, no) => draw(d).toBlob(b => b ? ok(b) : no(Error('image')), 'image/png'));
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), n = v => `<bdi dir="ltr">${e(v)}</bdi>`;
  const html = d => `<div class="ph"><b>${e(d.shop)}</b>${d.phone ? `<span>${n(d.phone)}</span>` : ''}</div><div class="pt"><b>${e(d.title)}</b>${d.no ? n(d.no) : ''}</div><div class="pd"><span>${e(d.date)}</span>${d.stamp ? `<b>${e(d.stamp[0])}</b>` : ''}</div>${(d.meta || []).filter(m => m[1]).map(m => `<div class="pd"><span>${e(m[0])}</span><b>${e(m[1])}</b></div>`).join('')}<table><thead><tr><th>${e(d.head[0])}</th><th>${e(d.head[1])}</th></tr></thead><tbody>${d.rows.map(r => `<tr><td>${e(r[0])}${r[1] ? `<small>${e(r[1])}</small>` : ''}</td><td>${n(r[2])}</td></tr>`).join('')}</tbody></table>${d.sums.map(s => `<div class="ps ${s[2] === 'big' ? 'tot' : s[2] || ''}"><span>${e(s[0])}</span><b>${n(s[1])}</b></div>`).join('')}<p>${e(d.foot || '')}</p>`;

  /* ---- xlsx: ملف zip فيه XML، حسب معيار OOXML ---- */
  const te = new TextEncoder(), tab = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ i >>> 1 : i >>> 1; return i >>> 0; });
  const crc = b => { let c = ~0; for (const v of b) c = tab[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
  function zip(files) {
    const out = [], dir = []; let off = 0;
    for (const [name, text] of files) {
      const nb = te.encode(name), b = te.encode(text), h = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46)), k = crc(b);
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [12, 0x5c21, 2], [14, k, 4], [18, b.length, 4], [22, b.length, 4], [26, nb.length, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [14, 0x5c21, 2], [16, k, 4], [20, b.length, 4], [24, b.length, 4], [28, nb.length, 2], [42, off, 4]].forEach(([o, v, s]) => s === 4 ? d.setUint32(o, v, true) : d.setUint16(o, v, true));
      out.push(new Uint8Array(h.buffer), nb, b); dir.push(new Uint8Array(d.buffer), nb); off += 30 + nb.length + b.length;
    }
    const ds = dir.reduce((a, b) => a + b.length, 0), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, ds, true); z.setUint32(16, off, true);
    return new Blob([...out, ...dir, new Uint8Array(z.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const X = s => String(s ?? '').replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const serial = t => { const d = new Date(t); return (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) - Date.UTC(1899, 11, 30)) / 864e5; };
  /* sheets: [{name, title, cols:[[عنوان, عرض, نوع: t|m|q|d]], rows, total:[أعمدة تُجمع]}] */
  function xlsx(sheets) {
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', RN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', st = { t: 3, m: 4, q: 5, d: 6 };
    const cell = (r, c, v, s) => { const a = col(c) + r; return v === '' || v == null ? `<c r="${a}" s="${s}"/>` : typeof v === 'number' ? `<c r="${a}" s="${s}"><v>${v}</v></c>` : v.f ? `<c r="${a}" s="${s}"><f>${v.f}</f><v>${v.v}</v></c>` : `<c r="${a}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`; };
    const sh = s => {
      const L = s.cols.length, last = 3 + s.rows.length; let r = `<row r="1" ht="30" customHeight="1">${s.cols.map((_, i) => cell(1, i, i ? '' : s.title, 1)).join('')}</row><row r="2" ht="8" customHeight="1"/><row r="3" ht="24" customHeight="1">${s.cols.map((c, i) => cell(3, i, c[0], 2)).join('')}</row>`;
      s.rows.forEach((w, i) => r += `<row r="${i + 4}" ht="20" customHeight="1">${w.map((v, c) => cell(i + 4, c, s.cols[c][2] === 'd' && v ? serial(v) : v, st[s.cols[c][2]])).join('')}</row>`);
      if (s.total && s.rows.length) r += `<row r="${last + 1}" ht="24" customHeight="1">${s.cols.map((c, i) => cell(last + 1, i, i === 0 ? 'المجموع' : s.total.includes(i) ? { f: `SUM(${col(i)}4:${col(i)}${last})`, v: s.rows.reduce((a, w) => a + (Number(w[i]) || 0), 0) } : '', 7)).join('')}</row>`;
      return `${H}<worksheet ${NS}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView rightToLeft="1" showGridLines="0" workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join('')}</cols><sheetData>${r}</sheetData>${s.rows.length ? `<autoFilter ref="A3:${col(L - 1)}${last}"/>` : ''}${L > 1 ? `<mergeCells count="1"><mergeCell ref="A1:${col(L - 1)}1"/></mergeCells>` : ''}<pageSetup paperSize="9" orientation="${L > 6 ? 'landscape' : 'portrait'}" fitToHeight="0"/></worksheet>`;
    };
    const fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`, bd = '<border><left/><right/><top/><bottom style="thin"><color rgb="FFDBE5DF"/></bottom><diagonal/></border>';
    const xf = (n, f, l, b, h) => `<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="center" readingOrder="2"/></xf>`;
    const styles = `${H}<styleSheet ${NS}><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.##"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/><numFmt numFmtId="166" formatCode="0.###"/></numFmts><fonts count="4"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="16"/><color rgb="FFF2D592"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FF173F32"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('173F32')}${fill('F2D592')}${fill('EEF4F0')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${bd}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8">${xf(0, 0, 0, 0, 'right')}${xf(0, 1, 2, 0, 'right')}${xf(0, 2, 3, 1, 'center')}${xf(0, 0, 0, 1, 'right')}${xf(4, 0, 0, 1, 'center').replace('numFmtId="4"', 'numFmtId="4"')}${xf(166, 0, 0, 1, 'center')}${xf(165, 0, 0, 1, 'center')}${xf(4, 2, 4, 1, 'center')}</cellXfs></styleSheet>`;
    return zip([['[Content_Types].xml', `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RN}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook ${NS} xmlns:r="${RN}"><sheets>${sheets.map((s, i) => `<sheet name="${X(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RN}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${RN}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles], ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sh(s)])]);
  }
  window.Docs = { png, html, xlsx };
}
