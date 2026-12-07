import { $, h, esc, icon, toast } from './kit.js';

const CATS = [
  ['all', 'الكل'], ['img', 'الصور'], ['av', 'الصوت والفيديو'], ['qr', 'الباركود'], ['text', 'النصوص والأرقام'], ['life', 'الحياة اليومية'], ['off', 'بدون نت'],
];

// كل تطبيق: الملف بمجلد js/tools
export const TOOLS = [
  { id: 'logo-stamp', name: 'ختم اللوغو', e: '🏷️', c: '#e60012', cat: 'img', off: 1, d: 'حط لوغو أو اسمك على مجموعة صور مرة وحدة' },
  { id: 'sticker', name: 'صانع الستيكر', e: '✂️', c: '#ff6a00', cat: 'img', off: 0, d: 'يشيل خلفية الصورة ويسويها ستيكر بإطار أبيض' },
  { id: 'hide-info', name: 'تمويه المعلومات', e: '🫥', c: '#5b5bd6', cat: 'img', off: 1, d: 'ظلّل على رقم أو وجه بالصورة حتى يتمَوّه' },
  { id: 'sharpen', name: 'توضيح الصور', e: '🔍', c: '#0091ff', cat: 'img', off: 1, d: 'كبّر الصورة ووضّح تفاصيلها' },
  { id: 'beauty', name: 'تنعيم البشرة', e: '✨', c: '#e5489a', cat: 'img', off: 1, d: 'تنعيم البشرة وتفتيح خفيف وتصحيح الألوان' },
  { id: 'mockup', name: 'إطار الموبايل', e: '📱', c: '#30a46c', cat: 'img', off: 1, d: 'ركّب لقطة الشاشة داخل إطار موبايل أنيق' },
  { id: 'compress', name: 'ضغط وتحويل الصور', e: '🗜️', c: '#8e4ec6', cat: 'img', off: 1, d: 'صغّر الحجم، غيّر الأبعاد، وحوّل HEIC إلى JPG' },
  { id: 'photo-place', name: 'مكان الصورة', e: '📍', c: '#12a594', cat: 'img', off: 1, d: 'يطلع وين انلكطت الصورة ويفتحها بالخريطة' },
  { id: 'ocr', name: 'استخراج النص', e: '🔤', c: '#d6409f', cat: 'text', off: 0, d: 'يقرا الكتابة من الصورة (عربي وإنكليزي)' },
  { id: 'vid2audio', name: 'فيديو إلى صوت', e: '🎧', c: '#e54d2e', cat: 'av', off: 1, d: 'طلّع الصوت من أي فيديو بصيغة MP3' },
  { id: 'ringtone', name: 'صانع النغمات', e: '🔔', c: '#f76b15', cat: 'av', off: 1, d: 'قص أحلى 30 ثانية من أغنية وسويها نغمة' },
  { id: 'qr-maker', name: 'صانع الباركود', e: '🔳', c: '#141416', cat: 'qr', off: 1, d: 'باركود لرابط، واي فاي، واتساب، أو رقم' },
  { id: 'qr-scan', name: 'قارئ الباركود', e: '📷', c: '#3e63dd', cat: 'qr', off: 1, d: 'اقرا أي باركود من الكاميرا أو من صورة' },
  { id: 'pay-qr', name: 'باركود الدفع', e: '💳', c: '#0d7a4f', cat: 'qr', off: 1, d: 'باركود زين كاش أو كي كارد مالتك بلمسة وحدة' },
  { id: 'amount-words', name: 'المبلغ كتابةً', e: '🧾', c: '#ad7f00', cat: 'text', off: 1, d: 'يكتب المبلغ بالحروف للوصولات والفواتير' },
  { id: 'clip-notes', name: 'حافظة النصوص', e: '📋', c: '#6e56cf', cat: 'text', off: 1, d: 'احفظ لحد 100 نص تنسخه وارجعله بأي وقت' },
  { id: 'led', name: 'لوحة LED', e: '🔆', c: '#ff2d55', cat: 'life', off: 1, d: 'كتابة متحركة تملي الشاشة، للاستقبال والتشجيع' },
  { id: 'what-eat', name: 'شنو ناكل اليوم؟', e: '🍲', c: '#c2410c', cat: 'life', off: 1, d: 'دوّر العجلة وهي تختارلك أكلة عراقية' },
  { id: 'expenses', name: 'دفتر المصاريف', e: '💸', c: '#16a34a', cat: 'life', off: 1, d: 'سجّل مصروفك بلمستين وشوف مجموع الشهر' },
  { id: 'tasbih', name: 'المسبحة', e: '📿', c: '#0f766e', cat: 'life', off: 1, d: 'عدّاد تسبيح مع أذكار واهتزاز' },
  { id: 'date-conv', name: 'التاريخ والعمر', e: '📅', c: '#2563eb', cat: 'life', off: 1, d: 'حوّل ميلادي ↔ هجري واحسب عمرك بالضبط' },
];

let cat = 'all', q = '';
const view = $('#view');

function card(t, i) {
  return `<button class="tcard" style="--c:${t.c};animation-delay:${Math.min(i, 14) * 30}ms" data-id="${t.id}">
    <span class="ti">${t.e}</span>
    <span><h3>${esc(t.name)}</h3><p>${esc(t.d)}</p>
    <span class="tags">${t.off ? '<span class="tag off">بدون نت</span>' : '<span class="tag">يحتاج نت</span>'}</span></span></button>`;
}

function renderHome() {
  document.title = 'تطبيقات أونلاين — IBRA';
  view.innerHTML = `
  <section class="hero">
    <h1>تطبيقات أونلاين <em>بلمسة وحدة</em></h1>
    <p>${TOOLS.length} تطبيق صغير يشتغل مباشرة بالمتصفح — آيفون، أندرويد وحاسبة. صورك وملفاتك ما تطلع من جهازك.</p>
    <div class="search">${icon('search')}<input id="q" placeholder="دوّر على تطبيق…" value="${esc(q)}" autocomplete="off"></div>
    <div class="chips" id="chips">${CATS.map(([v, l]) => `<button class="chip ${v === cat ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
  </section>
  <div class="grid" id="grid"></div>
  <div class="panel" style="margin-bottom:24px">
    <h4>${icon('phone')} ثبّتها مثل التطبيق</h4>
    <div class="note"><b>آيفون:</b> افتح الصفحة بسفاري ← زر المشاركة ← «إضافة إلى الشاشة الرئيسية».<br><b>أندرويد:</b> من كروم ← القائمة ⋮ ← «تثبيت التطبيق».<br><b>حاسبة:</b> من شريط العنوان اضغط أيقونة التثبيت.</div>
    <div class="row" style="margin-top:10px"><button class="btn primary hidden" id="installBtn">${icon('download')} ثبّت الآن</button><a class="btn" href="#/about">${icon('info')} حول</a></div>
  </div>`;
  const draw = () => {
    const s = q.trim();
    const list = TOOLS.filter((t) => (cat === 'all' || (cat === 'off' ? t.off : t.cat === cat)) && (!s || (t.name + ' ' + t.d).includes(s)));
    $('#grid').innerHTML = list.length ? list.map(card).join('') : '<p class="muted">ماكو نتيجة.</p>';
  };
  draw();
  $('#q').oninput = (e) => { q = e.target.value; draw(); };
  $('#chips').onclick = (e) => { const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.v; $('#chips .on').classList.remove('on'); b.classList.add('on'); draw(); };
  $('#grid').onclick = (e) => { const b = e.target.closest('.tcard'); if (b) location.hash = '#/' + b.dataset.id; };
  setupInstall();
}

function renderAbout() {
  document.title = 'حول — تطبيقات أونلاين';
  view.innerHTML = `
  <div class="tool-head"><a class="icon-btn" href="#/">${icon('back')}</a><span class="ti" style="--c:#e60012">⚡</span><div><h2>حول</h2><p>تطبيقات IBRA أونلاين</p></div></div>
  <div class="panel">
    <p style="margin-top:0">مجموعة تطبيقات صغيرة بلمسة وحدة للصور والصوت والباركود والحياة اليومية. كل الشغل يصير داخل جهازك، وأغلب التطبيقات تشتغل بدون إنترنت بعد أول فتح.</p>
    <p class="result" style="font-size:1.05rem;text-align:center">برمجة وتطوير ابراهيم الخزرجي</p>
    <div class="about-links">
      <a class="btn primary" href="https://ibraprogram.netlify.app/" target="_blank" rel="noopener">🌐 موقع تطبيقاتي — ibraprogram.netlify.app</a>
      <a class="btn" href="https://t.me/ibraprogram" target="_blank" rel="noopener">✈️ تيليكرام — t.me/ibraprogram</a>
      <a class="btn" href="https://www.tiktok.com/@ibraprogram" target="_blank" rel="noopener">🎵 تيك توك — ibraprogram</a>
    </div>
  </div>`;
}

async function renderTool(id) {
  const t = TOOLS.find((x) => x.id === id);
  if (!t) return renderHome();
  document.title = t.name + ' — تطبيقات أونلاين';
  view.innerHTML = `<div class="tool-head" style="--c:${t.c}"><a class="icon-btn" href="#/" aria-label="رجوع">${icon('back')}</a><span class="ti">${t.e}</span><div><h2>${esc(t.name)}</h2><p>${esc(t.d)}</p></div></div><div id="tool"><div class="panel muted">جاري التحميل…</div></div>`;
  const host = $('#tool');
  try {
    const mod = await import(`./tools/${id}.js?v=${window.IBX_V}`);
    host.innerHTML = '';
    await mod.default(host, t);
  } catch (e) {
    console.error(e);
    host.innerHTML = `<div class="panel">ما اشتغل التطبيق: ${esc(e.message)}</div>`;
  }
}

let cleanup = null;
window.addEventListener('ibx:cleanup', (e) => { cleanup = e.detail; });
function route() {
  try { cleanup?.(); } catch {}
  cleanup = null;
  const id = location.hash.replace(/^#\/?/, '');
  window.scrollTo(0, 0);
  if (!id) renderHome(); else if (id === 'about') renderAbout(); else renderTool(id);
}
window.addEventListener('hashchange', route);

/* المظهر */
const THEMES = ['light', 'dark', 'auto'];
function applyTheme() {
  const m = localStorage.getItem('ibx.theme') || 'light';
  const dark = m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('#themeBtn').innerHTML = icon(m === 'dark' ? 'moon' : m === 'auto' ? 'auto' : 'sun');
  $('#themeBtn').title = { light: 'فاتح', dark: 'داكن', auto: 'حسب الجهاز' }[m];
  document.querySelector('meta[name=theme-color]').content = dark ? '#09090b' : '#f5f5f7';
}
$('#themeBtn').onclick = () => {
  const m = localStorage.getItem('ibx.theme') || 'light';
  const n = THEMES[(THEMES.indexOf(m) + 1) % 3];
  localStorage.setItem('ibx.theme', n); applyTheme(); toast({ light: 'المظهر: فاتح', dark: 'المظهر: داكن', auto: 'المظهر: حسب الجهاز' }[n]);
};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
applyTheme();

/* التثبيت */
let deferred = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; setupInstall(); });
function setupInstall() {
  const b = $('#installBtn'); if (!b || !deferred) return;
  b.classList.remove('hidden');
  b.onclick = async () => { deferred.prompt(); await deferred.userChoice; deferred = null; b.classList.add('hidden'); };
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

route();
