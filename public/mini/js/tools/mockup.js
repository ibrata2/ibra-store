import { h, icon, dropzone, readImage, canvasOf, toBlob, saveOrShare, download, loadScript, seg, baseName } from '../kit.js';

const FRAMES = { black: ['#2b2b2f', '#0d0d0f'], silver: ['#e8e8ec', '#a9a9b2'], red: ['#ff4b4b', '#a3000d'], gold: ['#f1dcb8', '#b8946a'], blue: ['#5b7fb5', '#22334f'] };
const BGS = { red: ['#ff5f5f', '#a3000d'], dark: ['#26262b', '#050506'], light: ['#ffffff', '#e4e4ea'], sunset: ['#ffb36b', '#e5489a'], ocean: ['#5fd3ff', '#3e63dd'], none: null };

function rr(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }

export default async function (root) {
  const S = { frame: 'black', bg: 'red', island: true, shadow: true };
  let shots = [];
  root.append(h(`<div class="panel"><div id="dz"></div></div>`));
  const work = h(`<div class="panel col hidden">
    <span class="muted" style="font-size:.85rem">لون الموبايل</span><div id="fs"></div>
    <span class="muted" style="font-size:.85rem">الخلفية</span><div id="bs"></div>
    <div class="row"><label class="row" style="gap:6px"><input type="checkbox" id="isl" checked> الجزيرة (الكاميرا)</label><label class="row" style="gap:6px"><input type="checkbox" id="shd" checked> ظل</label></div>
    <div class="stage"><canvas id="cv"></canvas></div>
    <div class="row"><button class="btn primary" id="sv">${icon('download')} احفظ <span id="n"></span></button></div>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  $('#dz').append(dropzone({ multiple: true, label: 'اختار لقطات الشاشة', hint: 'تكدر تختار أكثر من وحدة', onFiles: async (fs) => { shots = []; for (const f of fs) shots.push({ f, img: await readImage(f) }); $('#n').textContent = shots.length > 1 ? `(${shots.length})` : ''; work.classList.remove('hidden'); draw(); } }));
  $('#fs').append(seg([['black', 'أسود'], ['silver', 'فضي'], ['red', 'أحمر'], ['gold', 'ذهبي'], ['blue', 'أزرق']], S.frame, (v) => { S.frame = v; draw(); }));
  $('#bs').append(seg([['red', 'أحمر'], ['dark', 'أسود'], ['light', 'أبيض'], ['sunset', 'غروب'], ['ocean', 'بحري'], ['none', 'شفاف']], S.bg, (v) => { S.bg = v; draw(); }));
  $('#isl').onchange = (e) => { S.island = e.target.checked; draw(); };
  $('#shd').onchange = (e) => { S.shadow = e.target.checked; draw(); };

  function render(img) {
    const land = img.naturalWidth > img.naturalHeight;
    const sw = land ? 2400 : 1170, sh = Math.round(sw * img.naturalHeight / img.naturalWidth);
    const bez = Math.round(Math.min(sw, sh) * 0.045), rad = Math.round(Math.min(sw, sh) * 0.14);
    const pw = sw + bez * 2, ph = sh + bez * 2, pad = Math.round(Math.max(pw, ph) * 0.12);
    const c = canvasOf(pw + pad * 2, ph + pad * 2), x = c.getContext('2d');
    const bg = BGS[S.bg];
    if (bg) { const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
    const [f1, f2] = FRAMES[S.frame];
    x.save();
    if (S.shadow) { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = pad * 0.5; x.shadowOffsetY = pad * 0.18; }
    const g2 = x.createLinearGradient(pad, pad, pad + pw, pad + ph); g2.addColorStop(0, f1); g2.addColorStop(0.5, f2); g2.addColorStop(1, f1);
    x.fillStyle = g2; rr(x, pad, pad, pw, ph, rad + bez); x.fill(); x.restore();
    // حافة لامعة
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = Math.max(2, bez * 0.12); rr(x, pad + bez * 0.15, pad + bez * 0.15, pw - bez * 0.3, ph - bez * 0.3, rad + bez * 0.85); x.stroke();
    x.fillStyle = '#000'; rr(x, pad + bez * 0.55, pad + bez * 0.55, pw - bez * 1.1, ph - bez * 1.1, rad + bez * 0.45); x.fill();
    x.save(); rr(x, pad + bez, pad + bez, sw, sh, rad); x.clip(); x.drawImage(img, pad + bez, pad + bez, sw, sh); x.restore();
    // أزرار جانبية
    x.fillStyle = f2; const bw = bez * 0.35;
    if (!land) { x.fillRect(pad - bw, pad + ph * 0.18, bw, ph * 0.05); x.fillRect(pad - bw, pad + ph * 0.26, bw, ph * 0.08); x.fillRect(pad + pw, pad + ph * 0.24, bw, ph * 0.11); }
    if (S.island) {
      x.fillStyle = '#000';
      if (!land) { const iw = sw * 0.3, ih = sw * 0.085; rr(x, pad + bez + (sw - iw) / 2, pad + bez + sw * 0.03, iw, ih, ih / 2); }
      else { const iw = sh * 0.085, ih = sh * 0.3; rr(x, pad + bez + sh * 0.03, pad + bez + (sh - ih) / 2, iw, ih, iw / 2); }
      x.fill();
    }
    return c;
  }
  function draw() {
    if (!shots.length) return;
    const c = render(shots[0].img), cv = $('#cv'), k = Math.min(1, 800 / Math.max(c.width, c.height));
    cv.width = c.width * k; cv.height = c.height * k; cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height);
  }
  $('#sv').onclick = async () => {
    const files = [];
    for (const s of shots) files.push(new File([await toBlob(render(s.img), 'image/png')], baseName(s.f) + '-موكاب.png', { type: 'image/png' }));
    if (files.length === 1) return saveOrShare(files[0], files[0].name);
    if (/iphone|ipad|android/i.test(navigator.userAgent) && navigator.canShare?.({ files })) { try { return await navigator.share({ files }); } catch (e) { if (e.name === 'AbortError') return; } }
    await loadScript('vendor/jszip.min.js'); const z = new window.JSZip(); files.forEach((f) => z.file(f.name, f));
    download(await z.generateAsync({ type: 'blob' }), 'موكاب.zip');
  };
}
