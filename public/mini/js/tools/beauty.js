import { h, icon, dropzone, readImage, canvasOf, toBlob, saveOrShare, baseName } from '../kit.js';

function blurCh(src, w, h2, r) {
  const tmp = new Float32Array(w * h2), out = new Float32Array(w * h2), d = 2 * r + 1;
  for (let y = 0; y < h2; y++) { let s = 0; const o = y * w; for (let i = -r; i <= r; i++) s += src[o + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { tmp[o + x] = s / d; s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += tmp[Math.min(h2 - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h2; y++) { out[y * w + x] = s / d; s += tmp[Math.min(h2 - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
  return out;
}

export default async function (root) {
  let img = null, file = null, src = null, res = null;
  const S = { smooth: 60, bright: 15, warm: 10, all: false };
  root.append(h(`<div class="panel"><div id="dz"></div></div>`));
  const work = h(`<div class="panel col hidden">
    <div class="stage"><canvas id="cv"></canvas></div>
    <label class="field"><span>قبل ↔ بعد</span><input type="range" id="cmp" min="0" max="100" value="100"></label>
    <label class="field"><span>التنعيم</span><input type="range" id="sm" min="0" max="100"></label>
    <label class="field"><span>الإشراقة</span><input type="range" id="br" min="0" max="40"></label>
    <label class="field"><span>الدفء</span><input type="range" id="wm" min="-20" max="30"></label>
    <label class="row" style="gap:8px"><input type="checkbox" id="all"> نعّم كل الصورة (إذا البشرة ما انكشفت زين)</label>
    <div class="row"><button class="btn primary" id="sv">${icon('download')} احفظ</button></div>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  $('#dz').append(dropzone({ label: 'اختار صورة وجه', onFiles: async ([f]) => { file = f; img = await readImage(f); prep(); work.classList.remove('hidden'); apply(); } }));
  $('#sm').value = S.smooth; $('#br').value = S.bright; $('#wm').value = S.warm;
  let tm; const later = () => { clearTimeout(tm); tm = setTimeout(apply, 120); };
  $('#sm').oninput = (e) => { S.smooth = +e.target.value; later(); };
  $('#br').oninput = (e) => { S.bright = +e.target.value; later(); };
  $('#wm').oninput = (e) => { S.warm = +e.target.value; later(); };
  $('#all').onchange = (e) => { S.all = e.target.checked; apply(); };
  $('#cmp').oninput = show;

  let base, W, H, R, G, B, bR, bG, bB, skin;
  function prep() {
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    src = canvasOf(img.naturalWidth * k, img.naturalHeight * k); src.getContext('2d').drawImage(img, 0, 0, src.width, src.height);
    W = src.width; H = src.height; base = src.getContext('2d').getImageData(0, 0, W, H);
    const d = base.data, n = W * H; R = new Float32Array(n); G = new Float32Array(n); B = new Float32Array(n); skin = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; R[i] = r; G[i] = g; B[i] = b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      skin[i] = cb > 77 && cb < 132 && cr > 133 && cr < 178 ? 1 : 0;
    }
    const rad = Math.max(2, Math.round(Math.max(W, H) / 180));
    bR = blurCh(R, W, H, rad); bG = blurCh(G, W, H, rad); bB = blurCh(B, W, H, rad);
    skin = blurCh(skin, W, H, Math.max(2, rad * 2));
  }
  function apply() {
    if (!src) return;
    res = canvasOf(W, H); const x = res.getContext('2d'), id = x.createImageData(W, H), o = id.data, n = W * H;
    const s = S.smooth / 100, br = S.bright, wm = S.warm;
    for (let i = 0; i < n; i++) {
      const L = (R[i] + G[i] + B[i]) / 3, Lb = (bR[i] + bG[i] + bB[i]) / 3;
      const edge = Math.exp(-Math.abs(L - Lb) / 14); // الحواف (عيون، شعر) تبقى حادة
      const m = s * edge * (S.all ? 1 : skin[i]);
      let r = R[i] + (bR[i] - R[i]) * m, g = G[i] + (bG[i] - G[i]) * m, b = B[i] + (bB[i] - B[i]) * m;
      const lift = br * (1 - L / 255) * 0.9; // تفتيح المناطق الغامقة أكثر
      r += lift + wm * 0.5; g += lift + wm * 0.15; b += lift - wm * 0.45;
      const j = i * 4; o[j] = r; o[j + 1] = g; o[j + 2] = b; o[j + 3] = 255;
    }
    x.putImageData(id, 0, 0); show();
  }
  function show() {
    const cv = $('#cv'), k = Math.min(1, 1000 / Math.max(W, H)); cv.width = W * k; cv.height = H * k;
    const x = cv.getContext('2d'); x.drawImage(src, 0, 0, cv.width, cv.height);
    const p = $('#cmp').value / 100; if (!res) return;
    x.save(); x.beginPath(); x.rect(cv.width * (1 - p), 0, cv.width * p, cv.height); x.clip(); x.drawImage(res, 0, 0, cv.width, cv.height); x.restore();
    if (p > 0 && p < 1) { x.fillStyle = '#e60012'; x.fillRect(cv.width * (1 - p) - 1, 0, 2, cv.height); }
  }
  $('#sv').onclick = async () => res && saveOrShare(await toBlob(res, 'image/jpeg', 0.94), baseName(file) + '-ناعمة.jpg');
}
