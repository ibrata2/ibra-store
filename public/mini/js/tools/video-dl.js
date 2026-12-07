import { h, icon, saveOrShare, toast, esc, copyText } from '../kit.js';

// تحميل فيديو من رابط: مواقع التواصل تُستخرج بالخادم وتُنزّل بالمتصفح، والبوت خطة بديلة
const BOT = 'https://t.me/Ibradownbot';
const SITES = [
  [/youtu\.?be/i, 'يوتيوب', '▶️'], [/instagram\.com/i, 'انستغرام', '📸'], [/tiktok\.com/i, 'تيك توك', '🎵'],
  [/(facebook\.com|fb\.watch)/i, 'فيسبوك', '📘'], [/(twitter\.com|x\.com)/i, 'إكس (تويتر)', '✖️'], [/snapchat\.com/i, 'سناب شات', '👻'],
  [/(pinterest\.|pin\.it)/i, 'بنترست', '📌'], [/(threads\.net)/i, 'ثريدز', '🧵'], [/reddit\.com/i, 'ريديت', '🟠'], [/vimeo\.com/i, 'فيميو', '🎞️'],
];
const DIRECT = /\.(mp4|webm|mov|m4v|mkv|mp3|m4a|wav|ogg|3gp)(\?|#|$)/i;

export default async function (root) {
  root.append(h(`<div class="panel col">
    <label class="field"><span>رابط الفيديو</span><input type="url" id="u" dir="ltr" placeholder="https://…" style="font-size:1.05rem"></label>
    <div class="row" style="flex-wrap:wrap;gap:8px">
      <select class="input" id="q" style="width:auto"><option value="1080">جودة عالية 1080p</option><option value="720" selected>جيدة 720p</option><option value="480">متوسطة 480p</option><option value="max">أعلى جودة</option></select>
      <label class="chk" style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="au"> صوت فقط (MP3)</label>
    </div>
    <div class="row"><button class="btn" id="ps">${icon('copy')} الصق</button><button class="btn primary" id="go">${icon('download')} تحميل</button></div>
    <div class="note">يدعم: يوتيوب، انستغرام (منشورات وريلز وستوري)، تيك توك، فيسبوك، إكس، سناب، بنترست، وأي رابط مباشر لملف.</div>
  </div>`));
  const out = h(`<div class="col" id="out"></div>`); root.append(out);
  const $ = (s) => root.querySelector(s);
  $('#ps').onclick = async () => { try { $('#u').value = (await navigator.clipboard.readText()).trim(); } catch { toast('المتصفح ما سمح — الصق يدوياً', true); $('#u').focus(); } };
  $('#u').addEventListener('keydown', (e) => e.key === 'Enter' && $('#go').click());

  $('#go').onclick = async () => {
    let u = $('#u').value.trim();
    const mm = u.match(/https?:\/\/\S+/); if (mm) u = mm[0];
    if (!/^https?:\/\//i.test(u)) return toast('حط رابط صحيح يبدي بـ https://', true);
    out.innerHTML = '';
    if (DIRECT.test(u) && !$('#au').checked) return fetchDownload(u, fileName(u, 'video.mp4'));
    online(u);
  };

  const fileName = (u, def) => { try { return decodeURIComponent((new URL(u).pathname.split('/').pop() || def)).replace(/[^\p{L}\p{N}._ -]/gu, '_') || def; } catch { return def; } };

  // استخراج أونلاين عبر الخادم ثم التنزيل بالمتصفح
  async function online(u) {
    const site = SITES.find(([re]) => re.test(u));
    const p = h(`<div class="panel col"><h4>${site ? site[2] + ' ' + site[1] : '🌐 استخراج الرابط'}</h4><div class="muted" id="st">جاري استخراج رابط التحميل…</div><div class="progress" style="margin-top:8px"><i></i></div><div class="row" id="da"></div></div>`);
    out.append(p);
    const st = p.querySelector('#st'); let anim = p.querySelector('.progress i'); anim.style.width = '35%';
    try {
      const r = await fetch('/api/dl', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: u, quality: $('#q').value, audio: $('#au').checked }) });
      const d = await r.json().catch(() => ({}));
      if (d && d.ok && d.url) { p.remove(); return fetchDownload(d.url, d.filename || fileName(u, $('#au').checked ? 'audio.mp3' : 'video.mp4')); }
      if (d && d.ok && d.picker && d.picker.length) {
        st.textContent = `طلعت ${d.picker.length} وسائط — اختر للتحميل:`; anim.style.width = '100%';
        d.picker.forEach((x, i) => { const b = h(`<button class="btn primary">${icon('download')} ${x.type === 'photo' ? 'صورة' : 'فيديو'} ${i + 1}</button>`); b.onclick = () => fetchDownload(x.url, (d.filename || 'media') + '-' + (i + 1)); p.querySelector('#da').append(b); });
        return;
      }
      throw new Error(d && d.error === 'no-service' ? 'المستخرِج مشغول حالياً' : 'ما انستخرج');
    } catch (e) {
      anim.style.width = '100%'; anim.style.background = 'var(--muted)';
      st.innerHTML = 'ما گدرنا ننزّله أونلاين هسه. جرّب جودة أقل، أو نزّله عن طريق البوت:';
      viaBot(u, site, p.querySelector('#da'));
    }
  }

  // تنزيل أي رابط مباشر بالمتصفح مع شريط تقدّم + معاينة + حفظ
  async function fetchDownload(u, name) {
    const p = h(`<div class="panel col"><h4>⬇️ ${esc(name)}</h4><div class="progress"><i></i></div><div class="muted" id="dm">جاري التحميل…</div><video controls playsinline class="hidden" style="width:100%;border-radius:12px;max-height:60vh"></video><div class="row" id="da"></div></div>`);
    out.append(p);
    const bar = p.querySelector('.progress i'), dm = p.querySelector('#dm');
    try {
      const r = await fetch(u); if (!r.ok) throw new Error(r.status);
      const total = +r.headers.get('content-length') || 0, reader = r.body.getReader(), chunks = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; if (total) bar.style.width = (got / total * 100) + '%'; dm.textContent = `جاري التحميل… ${(got / 1048576).toFixed(1)} MB`; }
      const blob = new Blob(chunks, { type: r.headers.get('content-type') || 'application/octet-stream' });
      bar.style.width = '100%'; dm.textContent = `خلص ✓ — ${(blob.size / 1048576).toFixed(1)} MB`;
      if (/^video|audio/.test(blob.type) || /\.(mp4|webm|mov|mp3|m4a)$/i.test(name)) { const v = p.querySelector('video'); v.src = URL.createObjectURL(blob); v.classList.remove('hidden'); }
      const b = h(`<button class="btn primary">${icon('download')} احفظ بالجهاز</button>`); b.onclick = () => saveOrShare(blob, name); p.querySelector('#da').append(b);
      b.click();
    } catch {
      dm.innerHTML = 'الملف ما سمح بالتحميل المباشر. افتحه واحفظه يدوياً:';
      p.querySelector('#da').append(h(`<a class="btn primary" href="${esc(u)}" download target="_blank" rel="noopener">${icon('download')} افتح الملف</a>`));
    }
  }

  // خطة بديلة: بوت التحميل بتيليكرام
  function viaBot(u, site, host) {
    const box = host || out;
    const row = h(`<div class="row" style="flex-wrap:wrap;gap:8px"><a class="btn primary" id="bt" href="${BOT}" target="_blank" rel="noopener">✈️ نزّله بالبوت</a><button class="btn" id="cp">${icon('copy')} انسخ الرابط</button></div>`);
    row.querySelector('#bt').onclick = () => copyText(u);
    row.querySelector('#cp').onclick = () => copyText(u);
    box.append(row);
  }
}
