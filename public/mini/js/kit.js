// أدوات مشتركة لكل التطبيقات الأونلاين
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.childElementCount === 1 ? t.content.firstElementChild : t.content;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let toastT;
export function toast(msg, err = false) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.append(t); }
  t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

const loaded = {};
export function loadScript(src) {
  if (!loaded[src]) loaded[src] = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = () => { delete loaded[src]; no(new Error('تعذّر تحميل مكتبة — تأكد من الإنترنت')); };
    document.head.append(s);
  });
  return loaded[src];
}

/* أيقونات خطية */
const P = {
  back: '<path d="M9 6l6 6-6 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 010 18z" fill="currentColor"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 18v1a1 1 0 001 1h14a1 1 0 001-1v-1"/>',
  share: '<path d="M12 3v13M8 7l4-4 4 4"/><path d="M5 12v7a1 1 0 001 1h12a1 1 0 001-1v-7"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  map: '<path d="M12 21s-7-6.5-7-11a7 7 0 0114 0c0 4.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
};
export const icon = (n) => `<svg class="i" viewBox="0 0 24 24">${P[n] || ''}</svg>`;

/* ملفات */
export function dropzone({ accept = 'image/*', multiple = false, label = 'اختار صورة', hint = 'اضغط هنا أو اسحب الملف', onFiles }) {
  const el = h(`<label class="drop"><span class="big">${icon('upload')}</span><b>${esc(label)}</b><small class="muted">${esc(hint)}</small><input type="file" accept="${accept}" ${multiple ? 'multiple' : ''}></label>`);
  const inp = el.querySelector('input');
  inp.onchange = () => { if (inp.files.length) onFiles([...inp.files]); inp.value = ''; };
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); const f = [...e.dataTransfer.files]; if (f.length) onFiles(multiple ? f : [f[0]]); });
  return el;
}

const isHeic = (f) => /heic|heif/i.test(f.type) || /\.(heic|heif)$/i.test(f.name || '');
export async function toJpegIfHeic(file) {
  if (!isHeic(file)) return file;
  try { const img = await blobToImage(file); img.remove?.(); return file; } catch {}
  await loadScript('vendor/heic2any.min.js');
  const out = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
  return new File([Array.isArray(out) ? out[0] : out], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}
function blobToImage(blob) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(blob); const img = new Image();
    img.onload = () => { ok(img); };
    img.onerror = () => { URL.revokeObjectURL(u); no(new Error('ما كدرت أفتح الصورة')); };
    img.src = u;
  });
}
export async function readImage(file) {
  const f = await toJpegIfHeic(file);
  return blobToImage(f);
}

export function canvasOf(w, h2) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h2); return c; }
export const toBlob = (c, type = 'image/png', q = 0.92) => new Promise((ok) => c.toBlob(ok, type, q));

export function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export async function saveOrShare(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  const mobile = /iphone|ipad|android/i.test(navigator.userAgent);
  if (mobile && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  download(blob, name);
}
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('انتسخ ✓'); }
  catch { const ta = h('<textarea style="position:fixed;opacity:0"></textarea>'); ta.value = t; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('انتسخ ✓'); }
}

/* تخزين محلي */
export const store = {
  get(k, d) { try { const v = localStorage.getItem('ibx.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ibx.' + k, JSON.stringify(v)); } catch { toast('ما انحفظ — المساحة ممتلئة', true); } },
};
/* IndexedDB بسيطة لحفظ الصور */
function idb() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('ibra-mini', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
export const blobs = {
  async get(k) { const d = await idb(); return new Promise((ok) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(undefined); }); },
  async set(k, v) { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = () => no(t.error); }); },
  async del(k) { const d = await idb(); return new Promise((ok) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = ok; }); },
};

export const fmt = (n) => Number(n || 0).toLocaleString('en-US');
export const baseName = (f) => (f?.name || 'file').replace(/\.[^.]+$/, '');

export function seg(options, value, onChange) {
  const el = h(`<div class="seg">${options.map(([v, l]) => `<button type="button" data-v="${esc(v)}" class="${v === value ? 'on' : ''}">${l}</button>`).join('')}</div>`);
  el.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; el.querySelector('.on')?.classList.remove('on'); b.classList.add('on'); onChange(b.dataset.v); };
  return el;
}

export function fullscreen(content, onClose) {
  // داخل الموقع على جهاز ما يدعم ملء الشاشة (آيفون): نفتح النسخة المستقلة
  if (window.IBX_EMBED && !document.fullscreenEnabled) { window.top.location.href = '/mini/' + location.hash; return { el: null, close() {} }; }
  const el = h(`<div class="fs"><button class="icon-btn x" aria-label="إغلاق">${icon('x')}</button></div>`);
  el.append(content);
  const close = () => { el.remove(); document.removeEventListener('keydown', key); try { document.exitFullscreen?.(); } catch {} onClose?.(); };
  const key = (e) => e.key === 'Escape' && close();
  el.querySelector('.x').onclick = close;
  document.addEventListener('keydown', key);
  document.body.append(el);
  try { el.requestFullscreen?.().catch(() => {}); } catch {}
  return { el, close };
}

// تنظيف عند ترك الأداة (إيقاف الكاميرا، المؤقتات…)
export const onLeave = (fn) => window.dispatchEvent(new CustomEvent('ibx:cleanup', { detail: fn }));
