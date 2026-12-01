/* Ooz Plans — printable plans. A page is drawn on a canvas (so Arabic is shaped by the browser), then each page goes into
   a PDF with pdf-lib. doc = {title, sub, right:[lines], logo (an image URL or data URL), columns:[{label, w}],
   groups:[{head, rows:[[cell]]}], foot, rtl}. A cell is a string (\n breaks a line) or {text, bold, color}. */
(function () {
'use strict';
const W = 1240, H = 1754, M = 70;                 // A4 at 150 dpi, margins
const INK = '#1C1846', MUTE = '#6E6A8C', PRI = '#3D2FA0', SOFT = '#EEEAFB', LINE = '#CFCAE6';
const font = (px, bold) => (bold ? '700 ' : '400 ') + px + 'px A, S, sans-serif';
const load = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function wrap(ctx, text, width) {
  const out = [];
  String(text == null ? '' : text).split('\n').forEach(par => {
    const words = par.split(/\s+/).filter(Boolean); let line = '';
    if (!words.length) { out.push(''); return; }
    for (const w of words) {
      const tryL = line ? line + ' ' + w : w;
      if (ctx.measureText(tryL).width <= width || !line) line = tryL;
      else { out.push(line); line = w; }
    }
    out.push(line);
  });
  return out;
}
const cellOf = c => (c && typeof c === 'object') ? c : { text: c == null ? '' : String(c) };
async function render(doc) {
  const rtl = doc.rtl !== false, logo = await load(doc.logo);
  const pages = []; let cv, ctx, y, used = false;   // used: something drawn on this page under the header
  const total = doc.columns.reduce((s, c) => s + c.w, 0), cw = doc.columns.map(c => c.w / total * (W - 2 * M));
  const xs = []; { let x = rtl ? W - M : M; for (const w of cw) { if (rtl) { xs.push(x - w); x -= w; } else { xs.push(x); x += w; } } }
  const LH = 25, PADX = 9, PADY = 8;
  function newPage() {
    cv = document.createElement('canvas'); cv.width = W; cv.height = H; ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textBaseline = 'top';
    const first = !pages.length; pages.push(cv); y = M; used = false;
    if (first) {
      let tx = rtl ? W - M : M;
      if (logo) { const h = 92, w = logo.width / logo.height * h; ctx.drawImage(logo, rtl ? W - M - w : M, y, w, h); tx = rtl ? W - M - w - 22 : M + w + 22; }
      ctx.textAlign = rtl ? 'right' : 'left'; ctx.fillStyle = INK; ctx.font = font(36, true); ctx.fillText(doc.title, tx, y + 6);
      ctx.fillStyle = MUTE; ctx.font = font(23); ctx.fillText(doc.sub || '', tx, y + 56);
      ctx.textAlign = rtl ? 'left' : 'right'; ctx.font = font(21); (doc.right || []).forEach((l, i) => ctx.fillText(l, rtl ? M : W - M, y + 10 + i * 30));
      y += 112; ctx.fillStyle = PRI; ctx.fillRect(M, y, W - 2 * M, 5); y += 24;
    } else { ctx.textAlign = rtl ? 'right' : 'left'; ctx.fillStyle = MUTE; ctx.font = font(20); ctx.fillText(doc.title + ' · ' + (doc.sub || ''), rtl ? W - M : M, y); y += 40; }
    header();
  }
  function header() {
    const h = 44; ctx.fillStyle = SOFT; ctx.fillRect(M, y, W - 2 * M, h); ctx.fillStyle = PRI; ctx.font = font(20, true); ctx.textAlign = rtl ? 'right' : 'left';
    doc.columns.forEach((c, i) => { ctx.fillText(c.label, rtl ? xs[i] + cw[i] - PADX : xs[i] + PADX, y + 11); });
    grid(h); y += h;
  }
  function grid(h) { ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; doc.columns.forEach((c, i) => ctx.strokeRect(xs[i], y, cw[i], h)); }
  const room = h => y + h <= H - M - 50;
  newPage();
  for (const g of doc.groups) {
    if (g.page && used) newPage();   // a group that starts its own page (a day of a class)
    used = true;
    if (g.head) {
      if (!room(48 + 60)) newPage();
      ctx.fillStyle = PRI; ctx.fillRect(M, y, W - 2 * M, 46); ctx.fillStyle = '#fff'; ctx.font = font(22, true); ctx.textAlign = rtl ? 'right' : 'left';
      ctx.fillText(g.head, rtl ? W - M - 14 : M + 14, y + 11); if (g.headSide) { ctx.textAlign = rtl ? 'left' : 'right'; ctx.font = font(19); ctx.fillText(g.headSide, rtl ? M + 14 : W - M - 14, y + 13); }
      y += 46;
    }
    for (const row of g.rows) {
      const cells = row.map(cellOf), lines = cells.map((c, i) => { ctx.font = font(19, c.bold); return wrap(ctx, c.text, cw[i] - 2 * PADX); });
      const h = Math.max(1, ...lines.map(l => l.length)) * LH + 2 * PADY;
      if (!room(h)) newPage();
      cells.forEach((c, i) => {
        if (c.bg) { ctx.fillStyle = c.bg; ctx.fillRect(xs[i], y, cw[i], h); }
        ctx.font = font(19, c.bold); ctx.fillStyle = c.color || INK; ctx.textAlign = rtl ? 'right' : 'left';
        ctx.direction = /[\u0600-\u06FF]/.test(c.text) ? 'rtl' : 'ltr';
        lines[i].forEach((l, k) => ctx.fillText(l, rtl ? xs[i] + cw[i] - PADX : xs[i] + PADX, y + PADY + k * LH));
        ctx.direction = rtl ? 'rtl' : 'ltr';
      });
      grid(h); y += h;
    }
    y += 14;
  }
  pages.forEach((p, i) => { const c = p.getContext('2d'); c.font = font(17); c.fillStyle = MUTE; c.textBaseline = 'top';
    c.textAlign = rtl ? 'right' : 'left'; c.fillText(doc.foot || '', rtl ? W - M : M, H - M - 10);
    c.textAlign = rtl ? 'left' : 'right'; c.fillText((i + 1) + ' / ' + pages.length, rtl ? M : W - M, H - M - 10); });
  return pages;
}
async function make(doc) {
  const pages = await render(doc), pdf = await PDFLib.PDFDocument.create();
  pdf.setTitle(doc.title); pdf.setCreator('Ooz Plans'); pdf.setProducer('Ooz Plans');
  for (const p of pages) {
    const url = p.toDataURL('image/jpeg', 0.9), bin = atob(url.split(',')[1]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const img = await pdf.embedJpg(u), pg = pdf.addPage([595.28, 841.89]); pg.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }
  return pdf.saveAsBase64();
}
window.OozPdf = { make, render };
})();
