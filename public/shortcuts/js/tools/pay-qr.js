import { h, icon, dropzone, readImage, canvasOf, toBlob, loadScript, store, blobs, esc, toast, copyText, fullscreen } from '../kit.js';

// يقص الصورة على الباركود إذا لكاه
async function autoCrop(img) {
  const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), hh = Math.round(img.naturalHeight * k);
  const c = canvasOf(w, hh), x = c.getContext('2d'); x.drawImage(img, 0, 0, w, hh);
  try {
    await loadScript('vendor/jsQR.js');
    const r = window.jsQR(x.getImageData(0, 0, w, hh).data, w, hh);
    if (r) {
      const L = r.location, xs = [L.topLeftCorner.x, L.topRightCorner.x, L.bottomLeftCorner.x, L.bottomRightCorner.x], ys = [L.topLeftCorner.y, L.topRightCorner.y, L.bottomLeftCorner.y, L.bottomRightCorner.y];
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), m = (x1 - x0) * 0.12;
      const X = Math.max(0, x0 - m), Y = Math.max(0, y0 - m), W = Math.min(w, x1 + m) - X, H = Math.min(hh, y1 + m) - Y;
      const o = canvasOf(W / k, H / k); o.getContext('2d').drawImage(img, X / k, Y / k, W / k, H / k, 0, 0, o.width, o.height);
      return { blob: await toBlob(o, 'image/png'), found: true };
    }
  } catch {}
  const o = canvasOf(img.naturalWidth, img.naturalHeight); o.getContext('2d').drawImage(img, 0, 0);
  return { blob: await toBlob(o, 'image/png'), found: false };
}

export default async function (root) {
  let list = store.get('payqr', []);
  const save = () => store.set('payqr', list);
  root.append(h(`<div class="panel col" id="cards"></div>`));
  const add = h(`<div class="panel col"><h4>${icon('plus')} أضف باركود</h4>
    <label class="field"><span>الاسم</span><input type="text" id="nm" placeholder="مثلاً: زين كاش، كي كارد، ماستر"></label>
    <label class="field"><span>رقم الحساب أو الهاتف (اختياري، للنسخ السريع)</span><input type="text" id="no" dir="ltr"></label>
    <div id="dz"></div>
    <div class="note">خذ لقطة شاشة للباركود من تطبيق البنك أو المحفظة واختارها هنا. الأداة تقصه تلقائياً، ويبقى محفوظ بجهازك بس.</div></div>`);
  root.append(add);
  const $ = (s) => root.querySelector(s);
  $('#dz').append(dropzone({ label: 'اختار صورة الباركود', onFiles: async ([f]) => {
    const nm = $('#nm').value.trim() || 'باركود الدفع';
    const img = await readImage(f); const { blob, found } = await autoCrop(img);
    const id = 'p' + Date.now(); await blobs.set('payqr-' + id, blob);
    list.push({ id, name: nm, no: $('#no').value.trim() }); save();
    $('#nm').value = ''; $('#no').value = ''; toast(found ? 'انحفظ وانقص على الباركود ✓' : 'انحفظ ✓'); draw();
  } }));

  async function draw() {
    const box = $('#cards');
    if (!list.length) { box.innerHTML = '<p class="muted" style="margin:0">ماكو باركود محفوظ بعد. أضف واحد من تحت 👇</p>'; return; }
    box.innerHTML = `<h4>باركوداتك — اضغط حتى يكبر</h4><div class="list">${list.map((p) => `<div class="item"><img data-show="${p.id}" style="width:64px;height:64px;object-fit:contain;background:#fff;border-radius:10px;cursor:pointer"><div class="grow" data-show="${p.id}" style="cursor:pointer"><b>${esc(p.name)}</b><small class="ltr" style="display:block;text-align:right">${esc(p.no || '')}</small></div>${p.no ? `<button class="icon-btn" data-cp="${p.id}" title="انسخ الرقم">${icon('copy')}</button>` : ''}<button class="icon-btn" data-rm="${p.id}" title="حذف">${icon('trash')}</button></div>`).join('')}</div>`;
    for (const p of list) { const b = await blobs.get('payqr-' + p.id); const im = box.querySelector(`img[data-show="${p.id}"]`); if (b && im) im.src = URL.createObjectURL(b); }
  }
  $('#cards').onclick = async (e) => {
    const s = e.target.closest('[data-show]'), c = e.target.closest('[data-cp]'), r = e.target.closest('[data-rm]');
    if (c) return copyText(list.find((p) => p.id === c.dataset.cp).no);
    if (r) { if (!confirm('أحذف هذا الباركود؟')) return; list = list.filter((p) => p.id !== r.dataset.rm); save(); blobs.del('payqr-' + r.dataset.rm); return draw(); }
    if (s) {
      const p = list.find((x) => x.id === s.dataset.show), b = await blobs.get('payqr-' + p.id);
      const v = h(`<div style="background:#fff;position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;color:#141416"><b style="font-size:1.6rem">${esc(p.name)}</b><img style="width:min(86vw,70vh);height:min(86vw,70vh);object-fit:contain;image-rendering:pixelated"><span class="ltr" style="font-size:1.3rem;font-weight:700">${esc(p.no || '')}</span><small style="color:#64646e">ارفع إضاءة الشاشة حتى ينقرا أسرع</small></div>`);
      v.querySelector('img').src = URL.createObjectURL(b);
      let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
      fullscreen(v, () => lock?.release?.());
    }
  };
  draw();
}
