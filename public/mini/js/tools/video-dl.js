import { h, icon, saveOrShare, toast, esc, copyText } from '../kit.js';

// تحميل فيديو من رابط: الروابط المباشرة تنزل هنا، ومواقع التواصل عن طريق بوت IBRA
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
    <div class="row"><button class="btn" id="ps">${icon('copy')} الصق</button><button class="btn primary" id="go">${icon('download')} تحميل</button></div>
    <div class="note">يدعم: يوتيوب، انستغرام (منشورات وريلز وستوري)، تيك توك، فيسبوك، إكس، سناب، بنترست، وأي رابط مباشر لملف فيديو.</div>
  </div>`));
  const out = h(`<div class="col" id="out"></div>`); root.append(out);
  const $ = (s) => root.querySelector(s);
  $('#ps').onclick = async () => { try { $('#u').value = (await navigator.clipboard.readText()).trim(); } catch { toast('المتصفح ما سمح — الصق يدوياً', true); $('#u').focus(); } };
  $('#u').addEventListener('keydown', (e) => e.key === 'Enter' && $('#go').click());

  $('#go').onclick = async () => {
    let u = $('#u').value.trim();
    const m = u.match(/https?:\/\/\S+/); if (m) u = m[0];
    if (!/^https?:\/\//i.test(u)) return toast('حط رابط صحيح يبدي بـ https://', true);
    out.innerHTML = '';
    if (DIRECT.test(u)) return direct(u);
    const site = SITES.find(([re]) => re.test(u));
    viaBot(u, site);
  };

  // رابط مباشر لملف: ننزله بالمتصفح ونعرض التقدم
  async function direct(u) {
    const p = h(`<div class="panel col"><h4>⬇️ ملف مباشر</h4><div class="progress"><i></i></div><div class="muted" id="dm">جاري التحميل…</div><video controls playsinline class="hidden" style="width:100%;border-radius:12px;max-height:60vh"></video><div class="row" id="da"></div></div>`);
    out.append(p);
    const bar = p.querySelector('.progress i'), dm = p.querySelector('#dm');
    try {
      const r = await fetch(u); if (!r.ok) throw new Error(r.status);
      const total = +r.headers.get('content-length') || 0, reader = r.body.getReader(), chunks = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; if (total) bar.style.width = (got / total * 100) + '%'; dm.textContent = `جاري التحميل… ${(got / 1048576).toFixed(1)} MB`; }
      const blob = new Blob(chunks, { type: r.headers.get('content-type') || 'video/mp4' });
      const name = decodeURIComponent((new URL(u).pathname.split('/').pop() || 'video.mp4')).replace(/[^\p{L}\p{N}._ -]/gu, '_');
      bar.style.width = '100%'; dm.textContent = `خلص ✓ — ${(blob.size / 1048576).toFixed(1)} MB`;
      const v = p.querySelector('video'); v.src = URL.createObjectURL(blob); v.classList.remove('hidden');
      const b = h(`<button class="btn primary">${icon('download')} احفظ بالجهاز</button>`); b.onclick = () => saveOrShare(blob, name); p.querySelector('#da').append(b);
    } catch {
      // الموقع ما يسمح بالتحميل من المتصفح مباشرة
      dm.innerHTML = 'الموقع ما يسمح ننزله من هنا مباشرة. افتحه واحفظه، أو نزّله عن طريق البوت:';
      const a = h(`<div class="row"><a class="btn primary" href="${esc(u)}" download target="_blank" rel="noopener">${icon('download')} افتح الملف</a></div>`);
      p.querySelector('#da').append(a); viaBot(u, null, true);
    }
  }

  // مواقع التواصل: ننسخ الرابط ونفتح بوت التحميل
  function viaBot(u, site, extra) {
    const p = h(`<div class="panel col"><h4>${site ? site[2] + ' رابط ' + site[1] : '🌐 رابط موقع'}</h4>
      <p style="margin:0;line-height:1.8">مواقع مثل ${site ? site[1] : 'هذا الموقع'} تمنع التحميل من المتصفح مباشرة، فالتحميل يصير عن طريق <b>بوت IBRA للتحميل</b> بتيليكرام: تختار الجودة أو تحوّله صوت، ويوصلك الملف بالمحادثة.</p>
      <ol style="margin:0;padding-inline-start:20px;line-height:2"><li>اضغط الزر — ينتسخ الرابط وينفتح البوت.</li><li>الصق الرابط بالمحادثة وأرسله.</li><li>اختار الجودة واحفظ الفيديو.</li></ol>
      <div class="row"><a class="btn primary" id="bt" href="${BOT}" target="_blank" rel="noopener">✈️ نزّله بالبوت</a><button class="btn" id="cp">${icon('copy')} انسخ الرابط</button></div>
      <div class="note">على الحاسبة تكدر تنزّل من نفس المواقع ببرنامج <a href="/" target="_top" style="color:var(--red);font-weight:700">IBDM Pro</a> من موقع IBRA.</div></div>`);
    if (extra) p.querySelector('h4').textContent = '✈️ أو بالبوت';
    p.querySelector('#bt').onclick = () => { copyText(u); };
    p.querySelector('#cp').onclick = () => copyText(u);
    out.append(p);
  }
}
