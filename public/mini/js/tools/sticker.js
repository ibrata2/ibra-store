import { h, icon, dropzone, readImage, canvasOf, toBlob, saveOrShare, toast, seg, baseName } from '../kit.js';

const LIBS = [
  'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm',
  'https://esm.sh/@imgly/background-removal@1.7.0',
];
let lib = null;
async function getLib() {
  if (lib) return lib;
  for (const u of LIBS) { try { lib = await import(u); return lib; } catch (e) { console.warn(e); } }
  throw new Error('ما كدرت أحمّل أداة شيل الخلفية — تأكد من الإنترنت');
}

export default async function (root) {
  let file = null, cut = null; // صورة بدون خلفية
  const S = { border: 14, borderColor: '#ffffff', shadow: true, bg: 'none', size: 'orig' };
  root.append(h(`<div class="panel"><div id="dz"></div>
    <div class="note" style="margin-top:10px">أول مرة تحتاج إنترنت حتى تتحمّل أداة الذكاء (حوالي 40 ميغا)، بعدها تصير أسرع. الصورة نفسها ما تطلع من جهازك.</div></div>`));
  const work = h(`<div class="panel col hidden" id="work">
    <div class="progress hidden" id="pg"><i></i></div><div class="muted" id="st"></div>
    <div class="stage"><canvas id="cv"></canvas></div>
    <label class="field"><span>سمك الإطار <b id="bv"></b></span><input type="range" id="bd" min="0" max="40"></label>
    <div class="row"><label class="field" style="flex:0"><span>لون الإطار</span><input type="color" id="bc"></label>
    <label class="row" style="gap:8px;margin-top:20px"><input type="checkbox" id="sh"> ظل</label></div>
    <span class="muted" style="font-size:.85rem">الخلفية</span><div id="bgseg"></div>
    <span class="muted" style="font-size:.85rem">الحجم</span><div id="szseg"></div>
    <div class="row"><button class="btn primary" id="sv">${icon('download')} احفظ الستيكر</button></div>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  $('#dz').append(dropzone({ label: 'اختار صورة', onFiles: ([f]) => run(f) }));
  $('#bd').value = S.border; $('#bc').value = S.borderColor; $('#sh').checked = S.shadow;
  $('#bd').oninput = (e) => { S.border = +e.target.value; draw(); };
  $('#bc').oninput = (e) => { S.borderColor = e.target.value; draw(); };
  $('#sh').onchange = (e) => { S.shadow = e.target.checked; draw(); };
  $('#bgseg').append(seg([['none', 'شفافة'], ['#ffffff', 'بيضاء'], ['#e60012', 'حمراء'], ['#141416', 'سودة']], S.bg, (v) => { S.bg = v; draw(); }));
  $('#szseg').append(seg([['orig', 'الأصلي'], ['512', 'ستيكر واتساب 512']], S.size, (v) => { S.size = v; }));

  async function run(f) {
    file = f; cut = null; work.classList.remove('hidden');
    const pg = $('#pg'), st = $('#st');
    pg.classList.remove('hidden'); st.textContent = 'جاري التحميل…';
    try {
      const L = await getLib();
      const src = await readImage(f);
      const c0 = canvasOf(src.naturalWidth, src.naturalHeight); c0.getContext('2d').drawImage(src, 0, 0);
      const inBlob = await toBlob(c0, 'image/png');
      st.textContent = 'جاري شيل الخلفية…';
      const out = await L.removeBackground(inBlob, {
        progress: (key, cur, tot) => { if (tot) pg.firstElementChild.style.width = (cur / tot * 100) + '%'; st.textContent = key.startsWith('fetch') ? 'جاري تحميل الأداة… (أول مرة بس)' : 'جاري شيل الخلفية…'; },
        output: { format: 'image/png' },
      });
      cut = await readImage(out);
      st.textContent = ''; pg.classList.add('hidden');
      draw();
    } catch (e) { console.error(e); pg.classList.add('hidden'); st.textContent = ''; toast(e.message || 'صار خطأ', true); }
  }

  function render() {
    // نقص الحواف الفارغة
    const w = cut.naturalWidth, hh = cut.naturalHeight;
    const t = canvasOf(w, hh), tx = t.getContext('2d'); tx.drawImage(cut, 0, 0);
    const d = tx.getImageData(0, 0, w, hh).data;
    let x0 = w, y0 = hh, x1 = 0, y1 = 0;
    for (let y = 0; y < hh; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = hh - 1; }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, base = Math.max(cw, ch);
    const b = Math.round(base * S.border / 600), pad = b + Math.round(base * 0.04);
    const c = canvasOf(cw + pad * 2, ch + pad * 2), x = c.getContext('2d');
    if (S.bg !== 'none') { x.fillStyle = S.bg; x.fillRect(0, 0, c.width, c.height); }
    // الإطار: نرسم ظل الشكل بلون الإطار حول الدائرة
    if (b > 0) {
      const sil = canvasOf(cw, ch), sx = sil.getContext('2d');
      sx.drawImage(cut, x0, y0, cw, ch, 0, 0, cw, ch);
      sx.globalCompositeOperation = 'source-in'; sx.fillStyle = S.borderColor; sx.fillRect(0, 0, cw, ch);
      const ring = canvasOf(c.width, c.height), rx = ring.getContext('2d');
      const steps = Math.max(16, Math.min(48, b * 2));
      for (let r = b; r > 0; r -= Math.max(1, b / 3)) for (let i = 0; i < steps; i++) { const a = i / steps * Math.PI * 2; rx.drawImage(sil, pad + Math.cos(a) * r, pad + Math.sin(a) * r); }
      if (S.shadow) { x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = b * 1.2; x.shadowOffsetY = b * 0.4; x.drawImage(ring, 0, 0); x.restore(); } else x.drawImage(ring, 0, 0);
    } else if (S.shadow) { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = base * 0.02; x.shadowOffsetY = base * 0.008; }
    x.drawImage(cut, x0, y0, cw, ch, pad, pad, cw, ch);
    return c;
  }

  function draw() {
    $('#bv').textContent = S.border;
    if (!cut) return;
    const c = render(), cv = $('#cv'), k = Math.min(1, 900 / Math.max(c.width, c.height));
    cv.width = c.width * k; cv.height = c.height * k; cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height);
  }

  $('#sv').onclick = async () => {
    if (!cut) return toast('اختار صورة أول', true);
    let c = render();
    if (S.size === '512') {
      const s = canvasOf(512, 512), x = s.getContext('2d'), k = 496 / Math.max(c.width, c.height);
      x.drawImage(c, (512 - c.width * k) / 2, (512 - c.height * k) / 2, c.width * k, c.height * k); c = s;
      const webp = await toBlob(c, 'image/webp', 0.9);
      if (webp && webp.type === 'image/webp') return saveOrShare(webp, baseName(file) + '-ستيكر.webp');
    }
    saveOrShare(await toBlob(c, 'image/png'), baseName(file) + '-ستيكر.png');
  };
}
