import { h, icon, dropzone, readImage, canvasOf, toBlob, saveOrShare, seg, baseName, toast } from '../kit.js';

// تكبير مرحلي بجودة عالية
function upscale(img, k) {
  let c = canvasOf(img.naturalWidth || img.width, img.naturalHeight || img.height); c.getContext('2d').drawImage(img, 0, 0);
  let cur = 1;
  while (cur < k) {
    const step = Math.min(2, k / cur); const n = canvasOf(c.width * step, c.height * step), x = n.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); c = n; cur *= step;
  }
  return c;
}
// تمويه صندوقي سريع (أفقي + عمودي) على قناة واحدة
function boxBlur(src, w, h2, r) {
  const tmp = new Float32Array(w * h2), out = new Float32Array(w * h2), d = 2 * r + 1;
  for (let y = 0; y < h2; y++) { let s = 0; const o = y * w; for (let i = -r; i <= r; i++) s += src[o + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { tmp[o + x] = s / d; s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += tmp[Math.min(h2 - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h2; y++) { out[y * w + x] = s / d; s += tmp[Math.min(h2 - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
  return out;
}
export function sharpenCanvas(c, amount, radius, clarity) {
  const x = c.getContext('2d'), W = c.width, H = c.height, id = x.getImageData(0, 0, W, H), d = id.data, n = W * H;
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const b1 = boxBlur(L, W, H, radius);
  const b2 = clarity ? boxBlur(L, W, H, Math.max(8, Math.round(Math.max(W, H) / 60))) : null;
  for (let i = 0; i < n; i++) {
    let delta = (L[i] - b1[i]) * amount;
    if (b2) delta += (L[i] - b2[i]) * clarity;
    const j = i * 4; d[j] = d[j] + delta; d[j + 1] = d[j + 1] + delta; d[j + 2] = d[j + 2] + delta;
  }
  x.putImageData(id, 0, 0); return c;
}

export default async function (root) {
  let img = null, file = null, result = null;
  const S = { scale: '2', amount: 1.2, clarity: 0.3 };
  root.append(h(`<div class="panel"><div id="dz"></div></div>`));
  const work = h(`<div class="panel col hidden">
    <span class="muted" style="font-size:.85rem">التكبير</span><div id="scs"></div>
    <label class="field"><span>قوة التوضيح</span><input type="range" id="am" min="0" max="3" step="0.1"></label>
    <label class="field"><span>وضوح التفاصيل</span><input type="range" id="cl" min="0" max="1" step="0.05"></label>
    <button class="btn primary" id="run">${icon('bolt')} وضّح الصورة</button>
    <div class="stage" id="stg" style="position:relative"><canvas id="cv"></canvas></div>
    <label class="field hidden" id="cmpf"><span>قبل ↔ بعد</span><input type="range" id="cmp" min="0" max="100" value="50"></label>
    <div class="row"><button class="btn primary hidden" id="sv">${icon('download')} احفظ</button><span class="muted" id="info"></span></div>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  $('#dz').append(dropzone({ label: 'اختار الصورة', onFiles: async ([f]) => { file = f; img = await readImage(f); result = null; work.classList.remove('hidden'); $('#sv').classList.add('hidden'); $('#cmpf').classList.add('hidden'); show(); } }));
  $('#scs').append(seg([['1', 'بدون'], ['2', '×2'], ['3', '×3'], ['4', '×4']], S.scale, (v) => (S.scale = v)));
  $('#am').value = S.amount; $('#cl').value = S.clarity;
  $('#am').oninput = (e) => (S.amount = +e.target.value); $('#cl').oninput = (e) => (S.clarity = +e.target.value);

  function show() {
    const cv = $('#cv'), src = img, k = Math.min(1, 1000 / Math.max(src.naturalWidth, src.naturalHeight));
    cv.width = src.naturalWidth * k; cv.height = src.naturalHeight * k;
    const x = cv.getContext('2d'); x.drawImage(src, 0, 0, cv.width, cv.height);
    if (result) { const p = $('#cmp').value / 100; x.save(); x.beginPath(); x.rect(cv.width * (1 - p), 0, cv.width * p, cv.height); x.clip(); x.drawImage(result, 0, 0, cv.width, cv.height); x.restore(); x.fillStyle = '#e60012'; x.fillRect(cv.width * (1 - p) - 1, 0, 2, cv.height); }
  }
  $('#cmp').oninput = show;
  $('#run').onclick = async () => {
    if (!img) return; const b = $('#run'); b.disabled = true; b.textContent = 'جاري الشغل…';
    await new Promise((r) => setTimeout(r, 30));
    try {
      let k = +S.scale; const maxSide = 6000, big = Math.max(img.naturalWidth, img.naturalHeight);
      if (big * k > maxSide) k = Math.max(1, maxSide / big);
      const c = upscale(img, k);
      const radius = Math.max(1, Math.round(Math.max(c.width, c.height) / 1400));
      result = sharpenCanvas(c, S.amount, radius, S.clarity);
      $('#info').textContent = `${c.width}×${c.height}`;
      $('#sv').classList.remove('hidden'); $('#cmpf').classList.remove('hidden'); show();
    } catch (e) { toast('الصورة كبيرة على الجهاز، جرّب تكبير أقل', true); }
    b.disabled = false; b.innerHTML = `${icon('bolt')} وضّح الصورة`;
  };
  $('#sv').onclick = async () => result && saveOrShare(await toBlob(result, 'image/jpeg', 0.95), baseName(file) + '-واضحة.jpg');
}
