import { h, icon, dropzone, readImage, canvasOf, toBlob, saveOrShare, download, loadScript, store, blobs, toast, seg, baseName } from '../kit.js';

export default async function (root) {
  const S = Object.assign({ mode: 'text', text: '', font: 'bold', size: 6, opacity: 80, color: '#ffffff', pos: 'br', shadow: true, margin: 3 }, store.get('stamp', {}));
  await Promise.all([document.fonts.load('700 20px Cairo', 'ابراهيم abc'), document.fonts.load('400 20px Cairo', 'ابراهيم abc')]).catch(() => {});
  let photos = [];     // {file, img}
  let logo = null;     // HTMLImageElement
  const saved = await blobs.get('stamp-logo').catch(() => null);
  if (saved) logo = await readImage(saved).catch(() => null);

  const save = () => store.set('stamp', S);
  root.append(h(`<div class="panel"><h4>١. اختار الصور</h4><div id="dz"></div><div class="thumbs" id="th" style="margin-top:10px"></div></div>`));
  root.querySelector('#dz').append(dropzone({ multiple: true, label: 'اختار صورة أو أكثر', onFiles: add }));

  const opts = h(`<div class="panel col"><h4>٢. الختم</h4>
    <div id="mode"></div>
    <div id="textBox" class="col">
      <label class="field"><span>الكتابة</span><input type="text" id="tx" placeholder="اسمك أو حسابك مثل @ibrata2"></label>
      <div class="row"><label class="field"><span>اللون</span><input type="color" id="col"></label>
      <label class="field"><span>نوع الخط</span><select id="font"><option value="bold">عريض</option><option value="normal">عادي</option></select></label></div>
    </div>
    <div id="logoBox" class="col"><div id="ldz"></div><div class="row" id="lprev"></div></div>
    <span class="muted" style="font-size:.85rem">المكان</span><div id="pos"></div>
    <label class="field"><span>الحجم <b id="szv"></b></span><input type="range" id="sz" min="2" max="40"></label>
    <label class="field"><span>الشفافية <b id="opv"></b></span><input type="range" id="op" min="10" max="100"></label>
    <label class="row" style="gap:8px"><input type="checkbox" id="sh"> ظل خفيف حتى يبين على كل الصور</label>
  </div>`);
  root.append(opts);
  const out = h(`<div class="panel col"><h4>٣. المعاينة</h4><div class="stage"><canvas id="cv"></canvas></div>
    <div class="row"><button class="btn primary" id="go">${icon('download')} احفظ الكل</button><span class="muted" id="cnt"></span></div><div class="progress hidden" id="pg"><i></i></div></div>`);
  root.append(out);

  const $ = (s) => root.querySelector(s);
  $('#mode').append(seg([['text', 'كتابة'], ['logo', 'صورة لوغو']], S.mode, (v) => { S.mode = v; save(); sync(); }));
  $('#pos').append(seg([['tr', '↗ فوك'], ['tc', 'فوك الوسط'], ['tl', '↖ فوك'], ['c', 'الوسط'], ['br', '↘ جوه'], ['bc', 'جوه الوسط'], ['bl', '↙ جوه'], ['tile', 'متكرر']], S.pos, (v) => { S.pos = v; save(); draw(); }));
  $('#ldz').append(dropzone({ label: 'اختار صورة اللوغو (PNG شفاف أفضل)', onFiles: async ([f]) => { logo = await readImage(f); blobs.set('stamp-logo', f).catch(() => {}); showLogo(); draw(); } }));
  const showLogo = () => { $('#lprev').innerHTML = logo ? `<img src="${logo.src}" style="height:56px;border-radius:8px;background:#888"><button class="btn sm" id="rml">${icon('trash')} شيل اللوغو</button>` : ''; const r = $('#rml'); if (r) r.onclick = () => { logo = null; blobs.del('stamp-logo'); showLogo(); draw(); }; };
  showLogo();
  $('#tx').value = S.text; $('#col').value = S.color; $('#font').value = S.font; $('#sz').value = S.size; $('#op').value = S.opacity; $('#sh').checked = S.shadow;
  $('#tx').oninput = (e) => { S.text = e.target.value; save(); draw(); };
  $('#col').oninput = (e) => { S.color = e.target.value; save(); draw(); };
  $('#font').onchange = (e) => { S.font = e.target.value; save(); draw(); };
  $('#sz').oninput = (e) => { S.size = +e.target.value; save(); draw(); };
  $('#op').oninput = (e) => { S.opacity = +e.target.value; save(); draw(); };
  $('#sh').onchange = (e) => { S.shadow = e.target.checked; save(); draw(); };

  function sync() { $('#textBox').classList.toggle('hidden', S.mode !== 'text'); $('#logoBox').classList.toggle('hidden', S.mode !== 'logo'); draw(); }

  async function add(files) {
    for (const f of files) { try { photos.push({ file: f, img: await readImage(f) }); } catch { toast('ما انفتحت: ' + f.name, true); } }
    $('#th').innerHTML = photos.map((p) => `<figure><img src="${p.img.src}"></figure>`).join('');
    $('#cnt').textContent = photos.length + ' صورة';
    draw();
  }

  function stamp(img) {
    const c = canvasOf(img.naturalWidth, img.naturalHeight), x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const W = c.width, H = c.height, base = Math.min(W, H), m = base * S.margin / 100;
    x.globalAlpha = S.opacity / 100;
    if (S.shadow) { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = base * 0.012; x.shadowOffsetY = base * 0.004; }
    let mw, mh, paint;
    if (S.mode === 'logo') {
      if (!logo) return c;
      mw = base * S.size / 40 * 1.6; mh = mw * logo.naturalHeight / logo.naturalWidth;
      paint = (px, py) => x.drawImage(logo, px, py, mw, mh);
    } else {
      const t = S.text.trim(); if (!t) return c;
      const fs = base * S.size / 100 * 0.9;
      x.font = `${S.font === 'bold' ? 700 : 400} ${fs}px Cairo, Tahoma, sans-serif`;
      x.fillStyle = S.color; x.textBaseline = 'top'; x.direction = /[\u0600-\u06FF]/.test(t) ? 'rtl' : 'ltr';
      x.textAlign = 'center';
      const mt = x.measureText(t), bl = mt.actualBoundingBoxLeft || mt.width / 2, br = mt.actualBoundingBoxRight || mt.width / 2;
      mw = bl + br; mh = fs * 1.35;
      paint = (px, py) => x.fillText(t, px + bl, py);
    }
    if (S.pos === 'tile') {
      x.save(); x.translate(W / 2, H / 2); x.rotate(-Math.PI / 8); x.translate(-W / 2, -H / 2);
      x.globalAlpha = S.opacity / 100 * 0.55;
      const gx = mw * 1.8, gy = mh * 3.2;
      for (let yy = -H; yy < H * 2; yy += gy) for (let xx = -W + ((yy / gy) % 2 ? gx / 2 : 0); xx < W * 2; xx += gx) paint(xx, yy);
      x.restore(); return c;
    }
    const px = S.pos.includes('l') ? m : S.pos.includes('r') ? W - mw - m : (W - mw) / 2;
    const py = S.pos.startsWith('t') ? m : S.pos.startsWith('b') ? H - mh - m : (H - mh) / 2;
    paint(px, py);
    return c;
  }

  function draw() {
    const cv = $('#cv');
    if (!photos.length) { cv.width = 1; cv.height = 1; return; }
    const c = stamp(photos[0].img);
    const k = Math.min(1, 1100 / Math.max(c.width, c.height));
    cv.width = c.width * k; cv.height = c.height * k;
    cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height);
  }

  $('#go').onclick = async () => {
    if (!photos.length) return toast('اختار صور أول', true);
    if (S.mode === 'text' && !S.text.trim()) return toast('اكتب النص أول', true);
    if (S.mode === 'logo' && !logo) return toast('اختار صورة اللوغو أول', true);
    const pg = $('#pg'); pg.classList.remove('hidden');
    const files = [];
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      const blob = await toBlob(stamp(p.img), 'image/jpeg', 0.93);
      files.push(new File([blob], baseName(p.file) + '-ختم.jpg', { type: 'image/jpeg' }));
      pg.firstElementChild.style.width = ((i + 1) / photos.length * 100) + '%';
    }
    pg.classList.add('hidden');
    if (files.length === 1) return saveOrShare(files[0], files[0].name);
    const mobile = /iphone|ipad|android/i.test(navigator.userAgent);
    if (mobile && navigator.canShare?.({ files })) { try { await navigator.share({ files }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    await loadScript('vendor/jszip.min.js');
    const z = new window.JSZip(); files.forEach((f) => z.file(f.name, f));
    download(await z.generateAsync({ type: 'blob' }), 'صور-مختومة.zip');
  };
  sync();
}
