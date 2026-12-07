import { h, icon, dropzone, readImage, canvasOf, toBlob, loadScript, seg, copyText, toast, saveOrShare, baseName } from '../kit.js';

const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@7/dist/tesseract.min.js';

export default async function (root) {
  const S = { lang: 'ara+eng' };
  let file = null;
  root.append(h(`<div class="panel col"><div id="ls"></div><div id="dz"></div></div>`));
  const work = h(`<div class="panel col hidden">
    <div class="stage" style="min-height:120px"><img id="pv" alt=""></div>
    <div class="progress" id="pg"><i></i></div><div class="muted" id="st"></div>
    <textarea id="tx" dir="auto" style="min-height:200px;font-size:1.05rem" placeholder="النص يطلع هنا…"></textarea>
    <div class="row"><button class="btn primary" id="cp">${icon('copy')} انسخ</button><button class="btn" id="sh">${icon('share')} مشاركة</button><button class="btn" id="tf">${icon('download')} احفظ كملف</button></div>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  $('#ls').append(seg([['ara+eng', 'عربي + إنكليزي'], ['ara', 'عربي'], ['eng', 'إنكليزي']], S.lang, (v) => (S.lang = v)));
  $('#dz').append(dropzone({ label: 'اختار صورة فيها كتابة', hint: 'لقطة شاشة، ورقة، كتاب، لافتة…', onFiles: ([f]) => run(f) }));

  async function run(f) {
    file = f; work.classList.remove('hidden'); $('#tx').value = '';
    const pg = $('#pg').firstElementChild, st = $('#st');
    try {
      const img = await readImage(f); $('#pv').src = img.src;
      // تكبير الصور الصغيرة يحسن القراءة
      const k = Math.max(1, Math.min(3, 1800 / Math.max(img.naturalWidth, img.naturalHeight)));
      const c = canvasOf(img.naturalWidth * k, img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      st.textContent = 'جاري تحميل القارئ… (أول مرة تحتاج نت)';
      await loadScript(TESS);
      const w = await window.Tesseract.createWorker(S.lang, 1, {
        logger: (m) => { if (m.progress != null) pg.style.width = (m.progress * 100) + '%'; st.textContent = m.status === 'recognizing text' ? 'جاري القراءة…' : 'جاري التجهيز…'; },
      });
      const r = await w.recognize(c);
      await w.terminate();
      $('#tx').value = (r.data.text || '').trim(); st.textContent = $('#tx').value ? 'خلصت ✓' : 'ما لكيت كتابة واضحة'; pg.style.width = '100%';
    } catch (e) { console.error(e); st.textContent = ''; toast(e.message || 'صار خطأ', true); }
  }
  $('#cp').onclick = () => copyText($('#tx').value);
  $('#sh').onclick = async () => { const t = $('#tx').value; if (navigator.share) { try { await navigator.share({ text: t }); } catch {} } else copyText(t); };
  $('#tf').onclick = () => saveOrShare(new Blob([$('#tx').value], { type: 'text/plain;charset=utf-8' }), baseName(file) + '.txt');
}
