import { $, h, esc, icon, toast } from './kit.js';

import { CATS, TOOLS as BUILTIN } from './tools-list.js';
export let TOOLS = BUILTIN.slice();

let cat = 'all', q = '';

/* إعدادات لوحة الإدارة: إخفاء، تعديل الأسماء والترتيب، وتطبيقات مضافة */
async function loadConfig() {
  let cfg = null;
  try { const r = await Promise.race([fetch('/api/mini-config', { cache: 'no-store' }), new Promise((_, no) => setTimeout(no, 4000))]); if (r.ok) { cfg = await r.json(); localStorage.setItem('ibx.cfg', JSON.stringify(cfg)); } } catch {}
  if (!cfg) { try { cfg = JSON.parse(localStorage.getItem('ibx.cfg') || 'null'); } catch {} }
  if (!cfg) return;
  const ov = cfg.items || {};
  const list = BUILTIN.map((t, i) => ({ ...t, ...(ov[t.id] || {}), id: t.id, _o: ov[t.id]?.order ?? i }));
  (cfg.custom || []).forEach((c, i) => list.push({ ...c, custom: 1, off: 0, _o: c.order ?? 1000 + i }));
  TOOLS = list.filter((t) => !t.hidden).sort((a, b) => a._o - b._o);
}
const view = $('#view');

/* مشاركة تطبيق أونلاين: شرح + رابط مباشر يفتح نفس التطبيق داخل الموقع */
function shareApp(t) {
  if (!t) return;
  const url = (t.custom && /^https?:/i.test(t.url || '') && !t.url.startsWith(location.origin)) ? t.url : location.origin + '/online#/' + t.id;
  const text = `${t.name} — ${t.d}`;
  if (navigator.share) { navigator.share({ title: t.name + ' — IBRA', text, url }).catch(() => {}); return; }
  try { navigator.clipboard.writeText(text + '\n' + url); toast('اننسخ الرابط والشرح ✓'); }
  catch { prompt('انسخ الرابط:', url); }
}

function card(t, i) {
  return `<button class="tcard" style="--c:${t.c};position:relative;animation-delay:${Math.min(i, 14) * 30}ms" data-id="${t.id}">
    <span class="tshare" data-share="${t.id}" role="button" title="مشاركة التطبيق" aria-label="مشاركة">${icon('share')}</span>
    <span class="ti">${t.icon ? `<img src="${esc(t.icon)}" alt="">` : t.e}</span>
    <span><h3>${esc(t.name)}</h3><p>${esc(t.d)}</p>
    <span class="tags">${t.custom ? '<span class="tag">رابط</span>' : t.off ? '<span class="tag off">بدون نت</span>' : '<span class="tag">يحتاج نت</span>'}</span></span></button>`;
}

function renderHome() {
  document.title = 'تطبيقات أونلاين — IBRA';
  view.innerHTML = `
  <section class="hero">
    <h1>${window.IBX_EMBED ? '🧩 تطبيقات أونلاين' : 'تطبيقات أونلاين <em>بلمسة وحدة</em>'}</h1>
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
  $('#grid').onclick = (e) => {
    const sh = e.target.closest('[data-share]'); if (sh) { e.stopPropagation(); e.preventDefault(); shareApp(TOOLS.find((x) => x.id === sh.dataset.share)); return; }
    const b = e.target.closest('.tcard'); if (!b) return; const t = TOOLS.find((x) => x.id === b.dataset.id); if (t?.custom && t.url) { if (/^https?:/i.test(t.url) && !t.url.startsWith(location.origin)) window.open(t.url, '_blank', 'noopener'); else location.href = t.url; return; } location.hash = '#/' + b.dataset.id; };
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
  view.innerHTML = `<div class="tool-head" style="--c:${t.c}"><a class="icon-btn" href="#/" aria-label="رجوع">${icon('back')}</a><span class="ti">${t.icon ? `<img src="${esc(t.icon)}" alt="">` : t.e}</span><div><h2>${esc(t.name)}</h2><p>${esc(t.d)}</p></div><button class="icon-btn" id="shareTool" title="مشاركة التطبيق" aria-label="مشاركة" style="margin-inline-start:auto">${icon('share')}</button></div><div id="tool"><div class="panel muted">جاري التحميل…</div></div>`;
  const shB = $('#shareTool'); if (shB) shB.onclick = () => shareApp(t);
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
// داخل الموقع: نفس ثيم الموقع الأم (فاتح/داكن حسب لون خلفيته)
function parentIsDark() {
  // لون كتابة الموقع: إذا فاتح فالثيم داكن
  try { const c = getComputedStyle(parent.document.body).color.match(/\d+(\.\d+)?/g).map(Number); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) > 140; } catch { return false; }
}
// ننسخ ألوان وخطوط الموقع الأم حتى الصفحة تطلع بنفس التصميم
const SITE_VARS = { '--red': '--gold', '--red-2': '--acc-hi', '--red-deep': '--acc-lo', '--text': '--text', '--muted': '--muted', '--border': '--line2', '--line': '--line2', '--card': '--panel', '--card-solid': '--panel2', '--input': '--input-bg', '--hover': '--sunken', '--shadow': '--shadow', '--r': '--r', '--site-glass': '--glass-grad', '--site-inset': '--glass-inset', '--site-font': '--font', '--site-dim': '--gold-dim' };
function syncSite() {
  try {
    const cs = getComputedStyle(parent.document.documentElement), st = document.documentElement.style;
    // لازم نفس color-scheme مال الموقع وإلا المتصفح يرسم خلفية صلبة للإطار
    st.colorScheme = cs.colorScheme || 'normal';
    for (const [mine, theirs] of Object.entries(SITE_VARS)) { const v = cs.getPropertyValue(theirs).trim(); if (v) st.setProperty(mine, v); else st.removeProperty(mine); }
  } catch {}
}
function applyTheme() {
  const m = localStorage.getItem('ibx.theme') || 'light';
  const dark = window.IBX_EMBED ? parentIsDark() : m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (window.IBX_EMBED) syncSite();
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
if (window.IBX_EMBED) {
  try { new MutationObserver(() => { setTimeout(applyTheme, 80); setTimeout(applyTheme, 600); }).observe(parent.document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] }); } catch {}
  const post = () => parent.postMessage({ type: 'mini-height', h: Math.ceil(document.getElementById('view').getBoundingClientRect().bottom + window.scrollY + 24) }, location.origin);
  new ResizeObserver(post).observe(document.body); addEventListener('load', post); setInterval(post, 1500);
  addEventListener('hashchange', () => parent.postMessage({ type: 'mini-nav', hash: location.hash }, location.origin));
}

/* التثبيت */
let deferred = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; setupInstall(); });
function setupInstall() {
  const b = $('#installBtn'); if (!b || !deferred) return;
  b.classList.remove('hidden');
  b.onclick = async () => { deferred.prompt(); await deferred.userChoice; deferred = null; b.classList.add('hidden'); };
}
if (!window.IBX_EMBED && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

loadConfig().finally(route);
