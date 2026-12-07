import { h, icon, readImage, canvasOf, toBlob, saveOrShare, loadScript, seg, dropzone, toast } from '../kit.js';

export async function makeQR(text, ec = 'M') {
  await loadScript('vendor/qrcode.js');
  const q = window.qrcode; q.stringToBytes = q.stringToBytesFuncs['UTF-8'];
  const qr = q(0, ec); qr.addData(text, 'Byte'); qr.make(); return qr;
}

export default async function (root) {
  const S = { type: 'url', fg: '#141416', bg: '#ffffff', dots: 'square', caption: '' };
  let logo = null;
  root.append(h(`<div class="panel col"><div id="ts"></div><div id="fields" class="col"></div></div>`));
  const look = h(`<div class="panel col"><h4>الشكل</h4>
    <div class="row"><label class="field" style="flex:0"><span>اللون</span><input type="color" id="fg"></label><label class="field" style="flex:0"><span>الخلفية</span><input type="color" id="bg"></label><div style="margin-top:20px" id="ds"></div></div>
    <label class="field"><span>كتابة تحت الباركود (اختياري)</span><input type="text" id="cap" placeholder="مثلاً: امسح وتواصل ويانا"></label>
    <div id="ldz"></div><div class="row" id="lp"></div></div>`);
  root.append(look);
  const out = h(`<div class="panel col" style="align-items:center"><canvas id="cv" style="width:min(320px,100%);border-radius:14px;box-shadow:var(--shadow)"></canvas><div class="row"><button class="btn primary" id="sv">${icon('download')} احفظ الباركود</button></div></div>`);
  root.append(out);
  const $ = (s) => root.querySelector(s);
  const F = {
    url: `<label class="field"><span>الرابط</span><input type="url" id="v1" dir="ltr" placeholder="https://"></label>`,
    text: `<label class="field"><span>النص</span><textarea id="v1" dir="auto"></textarea></label>`,
    wifi: `<label class="field"><span>اسم الشبكة</span><input type="text" id="v1" dir="auto"></label><label class="field"><span>الرمز</span><input type="text" id="v2" dir="ltr"></label><label class="field"><span>الحماية</span><select id="v3"><option value="WPA">WPA/WPA2</option><option value="WEP">WEP</option><option value="nopass">بدون رمز</option></select></label>`,
    wa: `<label class="field"><span>رقم الواتساب</span><input type="tel" id="v1" dir="ltr" placeholder="07xxxxxxxxx"></label><label class="field"><span>رسالة جاهزة (اختياري)</span><input type="text" id="v2" dir="auto"></label>`,
    tel: `<label class="field"><span>رقم الهاتف</span><input type="tel" id="v1" dir="ltr" placeholder="07xxxxxxxxx"></label>`,
    map: `<label class="field"><span>رابط موقعك من كوكل ماب، أو الإحداثيات</span><input type="text" id="v1" dir="ltr" placeholder="33.3152, 44.3661"></label>`,
  };
  $('#ts').append(seg([['url', 'رابط'], ['text', 'نص'], ['wifi', 'واي فاي'], ['wa', 'واتساب'], ['tel', 'اتصال'], ['map', 'موقع']], S.type, (v) => { S.type = v; fields(); }));
  function fields() { $('#fields').innerHTML = F[S.type]; $('#fields').querySelectorAll('input,textarea,select').forEach((i) => (i.oninput = i.onchange = later)); draw(); }
  const iq = (n) => { n = n.replace(/[^\d+]/g, ''); if (n.startsWith('00')) n = n.slice(2); if (n.startsWith('+')) n = n.slice(1); if (n.startsWith('07')) n = '964' + n.slice(1); return n; };
  function value() {
    const v = (id) => ($('#' + id)?.value || '').trim();
    switch (S.type) {
      case 'url': { const u = v('v1'); return u && !/^\w+:/.test(u) ? 'https://' + u : u; }
      case 'text': return v('v1');
      case 'wifi': { const e = (s) => s.replace(/([\\;,:"])/g, '\\$1'); return v('v1') ? `WIFI:T:${v('v3')};S:${e(v('v1'))};P:${v('v3') === 'nopass' ? '' : e(v('v2'))};;` : ''; }
      case 'wa': return v('v1') ? `https://wa.me/${iq(v('v1'))}${v('v2') ? '?text=' + encodeURIComponent(v('v2')) : ''}` : '';
      case 'tel': return v('v1') ? 'tel:+' + iq(v('v1')) : '';
      case 'map': { const m = v('v1'); const c = m.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/); return c ? `https://www.google.com/maps/search/?api=1&query=${c[1]},${c[2]}` : m; }
    }
  }
  $('#fg').value = S.fg; $('#bg').value = S.bg;
  $('#fg').oninput = (e) => { S.fg = e.target.value; draw(); }; $('#bg').oninput = (e) => { S.bg = e.target.value; draw(); };
  $('#cap').oninput = (e) => { S.caption = e.target.value; later(); };
  $('#ds').append(seg([['square', 'مربعات'], ['round', 'نقاط']], S.dots, (v) => { S.dots = v; draw(); }));
  $('#ldz').append(dropzone({ label: 'لوغو بالوسط (اختياري)', hint: '', onFiles: async ([f]) => { logo = await readImage(f); lp(); draw(); } }));
  const lp = () => { $('#lp').innerHTML = logo ? `<img src="${logo.src}" style="height:44px;border-radius:8px"><button class="btn sm" id="rm">${icon('trash')} شيل اللوغو</button>` : ''; const r = $('#rm'); if (r) r.onclick = () => { logo = null; lp(); draw(); }; };
  let tm; function later() { clearTimeout(tm); tm = setTimeout(draw, 150); }

  let last = null;
  async function render() {
    const text = value() || 'https://ibraprogram.netlify.app/shortcuts/';
    const qr = await makeQR(text, logo ? 'H' : 'M'), n = qr.getModuleCount();
    const cell = Math.max(8, Math.floor(1000 / (n + 8))), q = cell * 4, size = n * cell + q * 2, capH = S.caption ? cell * 7 : 0;
    const c = canvasOf(size, size + capH), x = c.getContext('2d');
    x.fillStyle = S.bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = S.fg;
    const finder = (r, k) => (r < 7 && k < 7) || (r < 7 && k >= n - 7) || (r >= n - 7 && k < 7);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
      if (!qr.isDark(r, k)) continue;
      const X = q + k * cell, Y = q + r * cell;
      if (S.dots === 'round' && !finder(r, k)) { x.beginPath(); x.arc(X + cell / 2, Y + cell / 2, cell * 0.46, 0, Math.PI * 2); x.fill(); }
      else x.fillRect(X, Y, cell + 0.5, cell + 0.5);
    }
    if (logo) {
      const L = size * 0.22, X = (size - L) / 2, p = cell * 0.8;
      x.fillStyle = S.bg; x.beginPath(); x.roundRect ? x.roundRect(X - p, X - p, L + p * 2, L + p * 2, cell * 2) : x.rect(X - p, X - p, L + p * 2, L + p * 2); x.fill();
      const k = Math.min(L / logo.naturalWidth, L / logo.naturalHeight), lw = logo.naturalWidth * k, lh = logo.naturalHeight * k;
      x.drawImage(logo, (size - lw) / 2, (size - lh) / 2, lw, lh);
    }
    if (S.caption) { await document.fonts.load('700 20px Cairo', 'أب ab').catch(() => {}); x.fillStyle = S.fg; x.font = `700 ${cell * 3}px Cairo, Tahoma`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText(S.caption, size / 2, size + capH / 2 - cell * 1.5, size - q * 2); }
    return c;
  }
  async function draw() {
    try { last = await render(); const cv = $('#cv'); cv.width = last.width; cv.height = last.height; cv.getContext('2d').drawImage(last, 0, 0); }
    catch (e) { toast('النص طويل كلش على باركود واحد', true); }
  }
  $('#sv').onclick = async () => { if (!value()) return toast('اكتب المحتوى أول', true); await draw(); saveOrShare(await toBlob(last, 'image/png'), 'باركود.png'); };
  fields();
}
