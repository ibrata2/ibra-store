import { h, icon, saveOrShare, toast, esc } from '../kit.js';

// محمّل الفيديو: فحص الرابط ← عرض الدقات المتوفرة + MP3 ← اختيار وتحميل
const SITES = [
  [/youtu\.?be/i, 'يوتيوب', '▶️'], [/instagram\.com/i, 'انستغرام', '📸'], [/tiktok\.com/i, 'تيك توك', '🎵'],
  [/(facebook\.com|fb\.watch)/i, 'فيسبوك', '📘'], [/(twitter\.com|x\.com)/i, 'إكس (تويتر)', '✖️'], [/snapchat\.com/i, 'سناب شات', '👻'],
  [/(pinterest\.|pin\.it)/i, 'بنترست', '📌'], [/(threads\.net)/i, 'ثريدز', '🧵'], [/reddit\.com/i, 'ريديت', '🟠'], [/vimeo\.com/i, 'فيميو', '🎞️'],
  [/soundcloud\.com/i, 'ساوند كلاود', '🎧'], [/twitch\.tv/i, 'تويتش', '🟣'], [/dailymotion\.com/i, 'ديلي موشن', '🎬'],
];
const DIRECT = /\.(mp4|webm|mov|m4v|mkv|mp3|m4a|wav|ogg|3gp)(\?|#|$)/i;
const mb = (b) => (b ? (b / 1048576).toFixed(1) + ' MB' : '');
const dur = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');
const api = async (p, body) => { const r = await fetch('/api' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r.json().catch(() => ({})); };

export default async function (root) {
  root.append(h(`<div class="panel col">
    <label class="field"><span>رابط الفيديو</span><input type="url" id="u" dir="ltr" placeholder="https://…" style="font-size:1.05rem"></label>
    <div class="row"><button class="btn" id="ps">${icon('copy')} الصق</button><button class="btn primary" id="go">🔍 فحص الرابط</button></div>
    <div class="note">الصق الرابط واضغط «فحص الرابط» — يطلعلك الدقات المتوفرة وتختار الدقة اللي تريدها أو الصوت فقط MP3.<br>يدعم: يوتيوب، انستغرام (منشورات وريلز وستوري)، تيك توك، فيسبوك، إكس، سناب، بنترست، ريديت، فيميو، ساوند كلاود، وأي رابط مباشر لملف.</div>
  </div>`));
  const out = h(`<div class="col" id="out"></div>`); root.append(out);
  const $ = (s) => root.querySelector(s);
  $('#ps').onclick = async () => { try { $('#u').value = (await navigator.clipboard.readText()).trim(); $('#go').click(); } catch { toast('المتصفح ما سمح — الصق يدوياً', true); $('#u').focus(); } };
  $('#u').addEventListener('keydown', (e) => e.key === 'Enter' && $('#go').click());

  const fileName = (u, def) => { try { return decodeURIComponent((new URL(u).pathname.split('/').pop() || def)).replace(/[^\p{L}\p{N}._ -]/gu, '_') || def; } catch { return def; } };
  const safe = (s) => String(s || '').replace(/[\\/:*?"<>|#&'\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

  let busy = false;
  $('#go').onclick = async () => {
    if (busy) return;
    let u = $('#u').value.trim();
    const mm = u.match(/https?:\/\/\S+/); if (mm) u = mm[0];
    if (!/^https?:\/\//i.test(u)) return toast('حط رابط صحيح يبدي بـ https://', true);
    out.innerHTML = '';
    if (DIRECT.test(u)) return fetchDownload(u, fileName(u, 'video.mp4'));
    busy = true; $('#go').disabled = true;
    const site = SITES.find(([re]) => re.test(u));
    const p = h(`<div class="panel col"><h4>${site ? site[2] + ' ' + site[1] : '🌐 فحص الرابط'}</h4><div class="muted" id="st">جاري فحص الرابط والدقات المتوفرة…</div><div class="progress" style="margin-top:8px"><i style="width:40%"></i></div></div>`);
    out.append(p);
    try {
      const d = await api('/dl/probe', { url: u });
      p.remove();
      if (!d.ok) { fail(d.msg || 'ما كدرت أفحص هذا الرابط', d); return; }
      showResult(u, d, site);
    } catch { p.remove(); fail('صار خطأ بالاتصال — تأكد من الإنترنت وجرّب مرة ثانية'); }
    busy = false; $('#go').disabled = false;
  };

  function fail(msg, d = {}) {
    out.append(h(`<div class="panel col"><h4>❌ ما نفع</h4><div class="muted">${esc(msg)}</div>${d.title ? `<small class="muted">${esc(d.title)}</small>` : ''}<div class="note">تأكد إن الحساب/الفيديو عام مو خاص، وجرّب بعد شوية إذا الخوادم مشغولة.</div></div>`));
  }

  function showResult(u, d, site) {
    const opts = d.options || [];
    const vids = opts.filter((o) => o.kind !== 'audio'), aud = opts.filter((o) => o.kind === 'audio');
    const p = h(`<div class="panel col">
      <div class="row" style="gap:12px;align-items:flex-start">
        ${d.thumb ? `<img src="${esc(d.thumb)}" alt="" referrerpolicy="no-referrer" style="width:120px;height:90px;object-fit:cover;border-radius:12px;flex:none;background:var(--line,#0002)">` : ''}
        <div class="grow col" style="gap:4px;min-width:0">
          <span class="muted" style="font-size:.85rem">${site ? site[2] + ' ' + site[1] : '🌐 ' + esc(d.label || 'رابط')}${d.duration ? ' · ⏱ ' + dur(d.duration) : ''}</span>
          <b style="overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${esc(d.title || 'فيديو جاهز للتحميل')}</b>
          ${d.author ? `<small class="muted">👤 ${esc(d.author)}</small>` : ''}
        </div>
      </div>
      <div class="muted" style="font-size:.9rem">✅ الرابط شغّال — اختار الدقة:</div>
      <div class="list" id="ol"></div>
    </div>`);
    out.append(p);
    const ol = p.querySelector('#ol');
    const add = (o) => {
      const em = o.kind === 'audio' ? '🎵' : o.kind === 'photo' ? '🖼️' : '🎬';
      const row = h(`<div class="item"><span style="font-size:1.3rem">${em}</span><div class="grow"><b>${esc(o.label)}</b>${o.size ? `<small>${mb(o.size)}</small>` : ''}</div><button class="btn sm primary">${icon('download')} تحميل</button></div>`);
      row.querySelector('button').onclick = () => pick(u, d, o, row.querySelector('button'));
      ol.append(row);
    };
    vids.forEach(add); aud.forEach(add);
    if (d.images && d.images.length) d.images.forEach((src, i) => add({ id: 'img' + i, label: 'صورة ' + (i + 1), kind: 'photo', url: src }));
    if (!ol.children.length) ol.append(h(`<div class="muted">ماكو خيارات تحميل لهذا الرابط</div>`));
  }

  async function pick(u, d, o, btn) {
    const base = safe(d.title) || 'video';
    const ext = o.kind === 'audio' ? 'mp3' : o.kind === 'photo' ? 'jpg' : 'mp4';
    const name = `${base}${o.q && o.kind !== 'audio' ? ' ' + o.q + (/^\d+$/.test(o.q) ? 'p' : '') : ''}.${ext}`;
    if (o.url) return fetchDownload(o.url, name);
    btn.disabled = true; const old = btn.innerHTML; btn.textContent = '⏳ تجهيز…';
    try {
      const r = await api('/dl/get', { url: u, q: o.q });
      if (r.ok && r.url) fetchDownload(r.url, r.filename ? safe(r.filename.replace(/\.[^.]+$/, '')) + (r.filename.match(/\.[^.]+$/) || ['.' + ext])[0] : name);
      else if (r.ok && r.picker) r.picker.forEach((x, i) => fetchDownload(x.url, `${base}-${i + 1}.${x.type === 'photo' ? 'jpg' : 'mp4'}`));
      else toast(r.msg || 'ما نفعت هذي الدقة — جرّب دقة ثانية', true);
    } catch { toast('صار خطأ بالاتصال', true); }
    btn.disabled = false; btn.innerHTML = old;
  }

  // تنزيل رابط مباشر بالمتصفح مع شريط تقدّم + معاينة + حفظ
  async function fetchDownload(u, name) {
    const p = h(`<div class="panel col"><h4>⬇️ ${esc(name)}</h4><div class="progress"><i></i></div><div class="muted" id="dm">جاري التحميل…</div><video controls playsinline class="hidden" style="width:100%;border-radius:12px;max-height:60vh"></video><audio controls class="hidden" style="width:100%"></audio><div class="row" id="da"></div></div>`);
    out.append(p); p.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const bar = p.querySelector('.progress i'), dm = p.querySelector('#dm');
    try {
      const r = await fetch(u); if (!r.ok) throw new Error(r.status);
      const total = +r.headers.get('content-length') || 0, reader = r.body.getReader(), chunks = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; if (total) bar.style.width = (got / total * 100) + '%'; dm.textContent = `جاري التحميل… ${(got / 1048576).toFixed(1)} MB`; }
      const blob = new Blob(chunks, { type: r.headers.get('content-type') || 'application/octet-stream' });
      if (blob.size < 1024) throw new Error('empty');
      bar.style.width = '100%'; dm.textContent = `خلص ✓ — ${(blob.size / 1048576).toFixed(1)} MB`;
      const isA = /^audio/.test(blob.type) || /\.(mp3|m4a|ogg|wav)$/i.test(name), isV = !isA && (/^video/.test(blob.type) || /\.(mp4|webm|mov)$/i.test(name));
      if (isV || isA) { const m = p.querySelector(isA ? 'audio' : 'video'); m.src = URL.createObjectURL(blob); m.classList.remove('hidden'); }
      const b = h(`<button class="btn primary">${icon('download')} احفظ بالجهاز</button>`); b.onclick = () => saveOrShare(blob, name); p.querySelector('#da').append(b);
      b.click();
    } catch {
      bar.style.width = '100%';
      dm.innerHTML = 'الملف جاهز — اضغط افتح الملف واحفظه (بالآيفون: زر المشاركة ← حفظ الفيديو):';
      p.querySelector('#da').append(h(`<a class="btn primary" href="${esc(u)}" download="${esc(name)}" target="_blank" rel="noopener">${icon('download')} افتح الملف</a>`));
    }
  }
}
