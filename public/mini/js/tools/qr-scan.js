import { h, icon, dropzone, readImage, canvasOf, loadScript, esc, copyText, toast, onLeave } from '../kit.js';

async function detect(source, w, hh) {
  if ('BarcodeDetector' in window) {
    try { const d = new window.BarcodeDetector({ formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'data_matrix'] }); const r = await d.detect(source); if (r[0]) return r[0].rawValue; } catch {}
  }
  await loadScript('vendor/jsQR.js');
  const c = canvasOf(w, hh), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(source, 0, 0, w, hh);
  const r = window.jsQR(x.getImageData(0, 0, w, hh).data, w, hh, { inversionAttempts: 'attemptBoth' });
  return r ? r.data : null;
}

export default async function (root) {
  let stream = null, raf = 0, busy = false;
  root.append(h(`<div class="panel col">
    <div class="row"><button class="btn primary" id="cam">${icon('camera')} افتح الكاميرا</button></div>
    <div class="stage hidden" id="vs" style="background:#000"><video id="vd" playsinline muted style="width:100%"></video><i style="position:absolute;inset:18%;border:3px solid rgba(255,255,255,.85);border-radius:18px;box-shadow:0 0 0 999px rgba(0,0,0,.35)"></i></div>
    <div id="dz"></div></div>`));
  const res = h(`<div class="panel col hidden" id="res"><h4>النتيجة</h4><div class="result ltr" id="rt" style="font-size:1.05rem;text-align:left"></div><div id="extra"></div><div class="row" id="ra"></div></div>`);
  root.append(res);
  const $ = (s) => root.querySelector(s);
  $('#dz').append(dropzone({ label: 'أو اختار صورة فيها باركود', onFiles: async ([f]) => {
    const img = await readImage(f); const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const t = await detect(img, Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k));
    t ? show(t) : toast('ما لكيت باركود بالصورة', true);
  } }));

  function show(t) {
    res.classList.remove('hidden'); $('#rt').textContent = t; $('#extra').innerHTML = '';
    const a = $('#ra'); a.innerHTML = `<button class="btn" id="cp">${icon('copy')} انسخ</button>`;
    if (/^https?:\/\//i.test(t)) a.insertAdjacentHTML('afterbegin', `<a class="btn primary" href="${esc(t)}" target="_blank" rel="noopener noreferrer">افتح الرابط</a>`);
    if (/^tel:/i.test(t)) a.insertAdjacentHTML('afterbegin', `<a class="btn primary" href="${esc(t)}">اتصل</a>`);
    const w = t.match(/^WIFI:/i) && { s: (t.match(/S:((?:\\.|[^;])*)/) || [])[1], p: (t.match(/P:((?:\\.|[^;])*)/) || [])[1] };
    if (w) { $('#extra').innerHTML = `<div class="list"><div class="item"><div class="grow"><small>الشبكة</small><b>${esc((w.s || '').replace(/\\(.)/g, '$1'))}</b></div></div><div class="item"><div class="grow"><small>الرمز</small><b class="ltr">${esc((w.p || '').replace(/\\(.)/g, '$1'))}</b></div><button class="btn sm" id="cpw">${icon('copy')}</button></div></div>`; $('#cpw').onclick = () => copyText((w.p || '').replace(/\\(.)/g, '$1')); }
    $('#cp').onclick = () => copyText(t);
    navigator.vibrate?.(80);
    res.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function stop() { cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); stream = null; $('#vs')?.classList.add('hidden'); const b = $('#cam'); if (b) b.innerHTML = `${icon('camera')} افتح الكاميرا`; }
  $('#cam').onclick = async () => {
    if (stream) return stop();
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }); }
    catch { return toast('اسمح للمتصفح يستخدم الكاميرا', true); }
    const v = $('#vd'); v.srcObject = stream; await v.play(); $('#vs').classList.remove('hidden'); $('#cam').innerHTML = `${icon('x')} سكّر الكاميرا`;
    const loop = async () => {
      if (!stream) return;
      if (!busy && v.videoWidth) {
        busy = true; const k = Math.min(1, 800 / v.videoWidth);
        const t = await detect(v, Math.round(v.videoWidth * k), Math.round(v.videoHeight * k)).catch(() => null);
        busy = false; if (t) { stop(); return show(t); }
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
  };
  onLeave(stop);
}
