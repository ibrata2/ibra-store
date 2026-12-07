import { h, icon, dropzone, readImage, canvasOf, toBlob, saveOrShare, seg, baseName, toast } from '../kit.js';

export default async function (root) {
  let img = null, file = null, base, fx, mask, hist = [];
  const S = { mode: 'pixel', tool: 'brush', size: 40 };
  root.append(h(`<div class="panel"><div id="dz"></div></div>`));
  const work = h(`<div class="panel col hidden">
    <div class="row"><div id="mseg"></div><div id="tseg"></div></div>
    <label class="field" id="szf"><span>حجم الفرشاة</span><input type="range" id="sz" min="10" max="140"></label>
    <div class="note">مرّر إصبعك أو الماوس على المعلومات اللي تريد تخفيها.</div>
    <div class="stage"><canvas id="cv"></canvas></div>
    <div class="row"><button class="btn" id="un">${icon('undo')} تراجع</button><button class="btn" id="clr">${icon('trash')} مسح الكل</button><button class="btn primary" id="sv">${icon('download')} احفظ</button></div>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  const cv = $('#cv'), ctx = cv.getContext('2d');
  $('#dz').append(dropzone({ label: 'اختار الصورة', onFiles: async ([f]) => { file = f; img = await readImage(f); setup(); } }));
  $('#mseg').append(seg([['pixel', 'موزاييك'], ['blur', 'تمويه'], ['black', 'شريط أسود']], S.mode, (v) => { S.mode = v; buildFx(); paint(); }));
  $('#tseg').append(seg([['brush', 'فرشاة'], ['rect', 'مربع']], S.tool, (v) => { S.tool = v; }));
  $('#sz').value = S.size; $('#sz').oninput = (e) => (S.size = +e.target.value);

  function setup() {
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    base = canvasOf(img.naturalWidth * k, img.naturalHeight * k); base.getContext('2d').drawImage(img, 0, 0, base.width, base.height);
    mask = canvasOf(base.width, base.height); hist = [];
    cv.width = base.width; cv.height = base.height;
    buildFx(); paint(); work.classList.remove('hidden');
  }
  function buildFx() {
    if (!base) return;
    fx = canvasOf(base.width, base.height); const x = fx.getContext('2d'), W = base.width, H = base.height;
    if (S.mode === 'black') { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); }
    else if (S.mode === 'pixel') { const b = Math.max(8, Math.round(Math.max(W, H) / 70)); const s = canvasOf(Math.ceil(W / b), Math.ceil(H / b)); s.getContext('2d').drawImage(base, 0, 0, s.width, s.height); x.imageSmoothingEnabled = false; x.drawImage(s, 0, 0, W, H); }
    else { const r = Math.max(10, Math.max(W, H) / 60); const s = canvasOf(W / 6, H / 6); s.getContext('2d').drawImage(base, 0, 0, s.width, s.height); x.filter = `blur(${r / 6}px)`; x.drawImage(s, 0, 0, W, H); x.filter = 'none'; }
  }
  function paint(preview) {
    ctx.drawImage(base, 0, 0);
    const t = canvasOf(cv.width, cv.height), tx = t.getContext('2d');
    tx.drawImage(mask, 0, 0); if (preview) preview(tx);
    tx.globalCompositeOperation = 'source-in'; tx.drawImage(fx, 0, 0);
    ctx.drawImage(t, 0, 0);
  }
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  let down = null, last = null;
  cv.addEventListener('pointerdown', (e) => {
    if (!base) return; cv.setPointerCapture(e.pointerId);
    hist.push(mask.getContext('2d').getImageData(0, 0, mask.width, mask.height)); if (hist.length > 25) hist.shift();
    down = last = pt(e); if (S.tool === 'brush') dot(down, down);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!down) return; const p = pt(e);
    if (S.tool === 'brush') { dot(last, p); last = p; }
    else paint((tx) => { tx.fillStyle = '#000'; tx.fillRect(Math.min(down[0], p[0]), Math.min(down[1], p[1]), Math.abs(p[0] - down[0]), Math.abs(p[1] - down[1])); });
  });
  const end = (e) => {
    if (!down) return; const p = pt(e);
    if (S.tool === 'rect') { const m = mask.getContext('2d'); m.fillStyle = '#000'; m.fillRect(Math.min(down[0], p[0]), Math.min(down[1], p[1]), Math.abs(p[0] - down[0]), Math.abs(p[1] - down[1])); paint(); }
    down = null;
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  function dot(a, b) {
    const m = mask.getContext('2d'), r = cv.width / cv.getBoundingClientRect().width;
    m.strokeStyle = '#000'; m.lineCap = 'round'; m.lineWidth = S.size * r;
    m.beginPath(); m.moveTo(a[0], a[1]); m.lineTo(b[0] + 0.01, b[1]); m.stroke(); paint();
  }
  $('#un').onclick = () => { const s = hist.pop(); if (s) { mask.getContext('2d').putImageData(s, 0, 0); paint(); } };
  $('#clr').onclick = () => { if (!mask) return; hist.push(mask.getContext('2d').getImageData(0, 0, mask.width, mask.height)); mask.getContext('2d').clearRect(0, 0, mask.width, mask.height); paint(); };
  $('#sv').onclick = async () => { if (!base) return toast('اختار صورة أول', true); paint(); saveOrShare(await toBlob(cv, 'image/jpeg', 0.93), baseName(file) + '-مخفي.jpg'); };
}
