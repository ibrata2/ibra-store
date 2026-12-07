import { h, icon, dropzone, readImage, canvasOf, toBlob, saveOrShare, loadScript, esc, baseName, copyText } from '../kit.js';

export default async function (root) {
  let file = null, img = null;
  root.append(h(`<div class="panel"><div id="dz"></div>
    <div class="note" style="margin-top:10px">بالآيفون: إذا ما طلع الموقع، اختار الصورة من «تصفح/الملفات» بدل «مكتبة الصور»، لأن بعض المتصفحات تشيل الموقع تلقائياً.</div></div>`));
  const out = h(`<div class="col" id="out"></div>`); root.append(out);
  root.querySelector('#dz').append(dropzone({ accept: 'image/*,.heic,.heif', label: 'اختار الصورة', onFiles: ([f]) => run(f) }));

  async function run(f) {
    file = f; out.innerHTML = '<div class="panel muted">جاري القراءة…</div>';
    await loadScript('vendor/exifr.lite.js');
    let meta = {}, gps = null;
    try { meta = (await window.exifr.parse(f, { tiff: true, exif: true, gps: true })) || {}; } catch {}
    try { gps = await window.exifr.gps(f); } catch {}
    try { img = await readImage(f); } catch { img = null; }
    const date = meta.DateTimeOriginal || meta.CreateDate || meta.ModifyDate;
    const rows = [
      ['📅 تاريخ اللقطة', date ? new Date(date).toLocaleString('ar-IQ', { dateStyle: 'full', timeStyle: 'short' }) : null],
      ['📱 الجهاز', [meta.Make, meta.Model].filter(Boolean).join(' ') || null],
      ['🔭 العدسة', meta.LensModel || null],
      ['📐 الأبعاد', img ? `${img.naturalWidth} × ${img.naturalHeight}` : null],
      ['⚙️ الإعدادات', [meta.FNumber && 'f/' + meta.FNumber, meta.ExposureTime && (meta.ExposureTime < 1 ? '1/' + Math.round(1 / meta.ExposureTime) : meta.ExposureTime) + 's', meta.ISO && 'ISO ' + meta.ISO].filter(Boolean).join(' · ') || null],
      ['💾 الحجم', (f.size / 1048576).toFixed(2) + ' MB'],
    ].filter((r) => r[1]);
    out.innerHTML = '';
    if (gps && isFinite(gps.latitude)) {
      const la = gps.latitude.toFixed(6), lo = gps.longitude.toFixed(6);
      const p = h(`<div class="panel col"><h4>${icon('map')} مكان الصورة</h4>
        <iframe title="خريطة" style="width:100%;height:260px;border:0;border-radius:12px;background:var(--bg-2)" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${+lo - 0.01},${+la - 0.006},${+lo + 0.01},${+la + 0.006}&marker=${la},${lo}"></iframe>
        <div class="result ltr" style="font-size:1rem;text-align:center">${la}, ${lo}</div>
        <div class="row"><a class="btn primary" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${la},${lo}">خرائط كوكل</a>
        <a class="btn" target="_blank" rel="noopener" href="https://maps.apple.com/?ll=${la},${lo}&q=${la},${lo}">خرائط أبل</a>
        <button class="btn" id="cp">${icon('copy')} انسخ الإحداثيات</button></div></div>`);
      p.querySelector('#cp').onclick = () => copyText(`${la}, ${lo}`);
      out.append(p);
    } else out.append(h(`<div class="panel"><h4>${icon('map')} مكان الصورة</h4><p class="muted" style="margin:0">ماكو موقع محفوظ بهاي الصورة.</p></div>`));
    out.append(h(`<div class="panel"><h4>معلومات الصورة</h4><div class="list">${rows.map(([a, b]) => `<div class="item"><div class="grow"><small>${a}</small><b>${esc(b)}</b></div></div>`).join('')}</div></div>`));
    const clean = h(`<div class="panel col"><h4>🔒 خصوصية</h4><p class="muted" style="margin:0">قبل ما تنشر الصورة، تكدر تشيل منها الموقع وكل المعلومات المخفية.</p><button class="btn" id="cl">${icon('download')} احفظ نسخة بدون معلومات</button></div>`);
    clean.querySelector('#cl').onclick = async () => { if (!img) return; const c = canvasOf(img.naturalWidth, img.naturalHeight); c.getContext('2d').drawImage(img, 0, 0); saveOrShare(await toBlob(c, 'image/jpeg', 0.95), baseName(file) + '-نظيفة.jpg'); };
    out.append(clean);
  }
}
