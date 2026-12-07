import { h, icon, dropzone, saveOrShare, download, loadScript, seg, toast, esc, baseName, onLeave } from '../kit.js';

// المحوّل الشامل: فيديو، صوت، صور — يشتغل داخل الجهاز بـ ffmpeg
const FMT = {
  video: [['mp4', 'MP4'], ['webm', 'WEBM'], ['mov', 'MOV'], ['mkv', 'MKV'], ['gif', 'GIF']],
  audio: [['mp3', 'MP3'], ['m4a', 'M4A'], ['wav', 'WAV'], ['ogg', 'OGG'], ['flac', 'FLAC']],
  image: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WEBP'], ['bmp', 'BMP']],
};
const MIME = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska', gif: 'image/gif', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', bmp: 'image/bmp' };
const kindOf = (f) => (f.type.startsWith('video') || /\.(mp4|mov|mkv|webm|avi|3gp|m4v|flv|wmv)$/i.test(f.name) ? 'video' : f.type.startsWith('audio') || /\.(mp3|m4a|wav|ogg|opus|flac|aac|amr|wma)$/i.test(f.name) ? 'audio' : f.type.startsWith('image') || /\.(jpe?g|png|webp|gif|bmp|heic|tiff?)$/i.test(f.name) ? 'image' : 'video');
const mb = (b) => (b / 1048576).toFixed(b > 1e7 ? 0 : 1) + ' MB';

let ff = null, ffLoading = null;
async function getFF(onMsg) {
  if (ff) return ff;
  if (!ffLoading) ffLoading = (async () => {
    const { FFmpeg } = await import('../../vendor/ffmpeg/index.js');
    const x = new FFmpeg();
    await x.load({
      coreURL: new URL('../../vendor/ffmpeg/core/ffmpeg-core.js', import.meta.url).href,
      wasmURL: new URL('../../vendor/ffmpeg/core/ffmpeg-core.wasm', import.meta.url).href,
    });
    ff = x; return x;
  })().catch((e) => { ffLoading = null; throw e; });
  onMsg?.('جاري تحميل المحوّل… (أول مرة حوالي 30 ميغا)');
  return ffLoading;
}

export default async function (root) {
  const S = { out: 'video', fmt: 'mp4', quality: 'mid', res: '0', audioOnly: false, mute: false, start: '', end: '' };
  let files = [];
  root.append(h(`<div class="panel"><div id="dz"></div>
    <div class="note" style="margin-top:10px">يحوّل الفيديو والصوت والصور لأي صيغة — مثل برنامج IBMC بس داخل المتصفح. الملفات ما تطلع من جهازك. أول مرة يتحمّل المحوّل (≈30 ميغا) وبعدها يصير أسرع. الملفات الكبيرة كلش (فوك 500 ميغا) ممكن ما تكفيها ذاكرة الموبايل.</div></div>`));
  const opt = h(`<div class="panel col hidden" id="opt">
    <div class="list" id="ls"></div>
    <span class="muted" style="font-size:.85rem">حوّل إلى</span><div id="ks"></div>
    <div id="fs"></div>
    <div id="vopts" class="col">
      <span class="muted" style="font-size:.85rem">الجودة</span><div id="qs"></div>
      <span class="muted" style="font-size:.85rem">الأبعاد</span><div id="rs"></div>
      <label class="row" style="gap:8px"><input type="checkbox" id="mu"> بدون صوت</label>
    </div>
    <div class="row"><label class="field"><span>من الثانية (اختياري)</span><input type="text" id="st" inputmode="decimal" dir="ltr" placeholder="0 أو 1:20"></label>
    <label class="field"><span>إلى الثانية (اختياري)</span><input type="text" id="en" inputmode="decimal" dir="ltr" placeholder="مثلاً 0:45"></label></div>
    <button class="btn primary" id="go">${icon('bolt')} حوّل</button>
    <div class="progress hidden" id="pg"><i></i></div><div class="muted" id="msg"></div>
    <div class="list" id="outs"></div>
  </div>`);
  root.append(opt);
  const $ = (s) => root.querySelector(s);
  $('#dz').append(dropzone({ multiple: true, accept: 'video/*,audio/*,image/*', label: 'اختار ملفات (فيديو، صوت، صور)', hint: 'تكدر تختار أكثر من ملف وتحوّلهن مرة وحدة', onFiles: (fs) => { files = files.concat(fs); opt.classList.remove('hidden'); guess(); list(); } }));

  function guess() { const k = kindOf(files[0]); S.out = k; S.fmt = k === 'video' ? 'mp4' : k === 'audio' ? 'mp3' : 'jpg'; drawOut(); }
  function list() {
    $('#ls').innerHTML = files.map((f, i) => `<div class="item"><span style="font-size:1.3rem">${{ video: '🎬', audio: '🎵', image: '🖼️' }[kindOf(f)]}</span><div class="grow"><b class="ltr" style="text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)}</b><small>${mb(f.size)}</small></div><button class="icon-btn" data-rm="${i}">${icon('x')}</button></div>`).join('');
  }
  $('#ls').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { files.splice(+b.dataset.rm, 1); list(); if (!files.length) opt.classList.add('hidden'); } };
  function drawOut() {
    $('#ks').innerHTML = ''; $('#fs').innerHTML = '';
    $('#ks').append(seg([['video', '🎬 فيديو'], ['audio', '🎵 صوت'], ['image', '🖼️ صورة']], S.out, (v) => { S.out = v; S.fmt = FMT[v][0][0]; drawOut(); }));
    $('#fs').append(seg(FMT[S.out], S.fmt, (v) => (S.fmt = v)));
    $('#vopts').classList.toggle('hidden', S.out !== 'video');
  }
  $('#qs').append(seg([['high', 'عالية'], ['mid', 'متوسطة'], ['low', 'حجم صغير']], S.quality, (v) => (S.quality = v)));
  $('#rs').append(seg([['0', 'الأصلي'], ['1080', '1080p'], ['720', '720p'], ['480', '480p']], S.res, (v) => (S.res = v)));
  $('#mu').onchange = (e) => (S.mute = e.target.checked);
  const sec = (t) => { t = (t || '').trim(); if (!t) return null; const p = t.split(':').map(Number); return p.reduce((a, b) => a * 60 + b, 0); };

  function args(inName, outName, kind) {
    const a = ['-i', inName];
    const st = sec($('#st').value), en = sec($('#en').value);
    const pre = []; if (st != null) pre.push('-ss', String(st));
    if (en != null) a.push('-to', String(st != null ? en - st : en));
    const crf = { high: 20, mid: 26, low: 32 }[S.quality];
    if (S.out === 'video') {
      const scale = S.res !== '0' ? [`scale=-2:min(${S.res}\\,ih)`] : [];
      if (S.fmt === 'gif') a.push('-vf', [`fps=12`, `scale=${S.res !== '0' ? S.res : 480}:-1:flags=lanczos`].join(','), '-loop', '0');
      else {
        if (scale.length) a.push('-vf', scale.join(','));
        if (S.fmt === 'webm') a.push('-c:v', 'libvpx', '-b:v', { high: '3M', mid: '1.5M', low: '700k' }[S.quality], '-deadline', 'realtime', '-cpu-used', '8');
        else a.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-pix_fmt', 'yuv420p');
        if (S.mute) a.push('-an');
        else if (S.fmt === 'webm') a.push('-c:a', 'libvorbis'); else a.push('-c:a', 'aac', '-b:a', '128k');
        if (S.fmt === 'mp4' || S.fmt === 'mov') a.push('-movflags', '+faststart');
      }
    } else if (S.out === 'audio') {
      a.push('-vn');
      if (S.fmt === 'mp3') a.push('-c:a', 'libmp3lame', '-b:a', '192k');
      else if (S.fmt === 'm4a') a.push('-c:a', 'aac', '-b:a', '160k');
      else if (S.fmt === 'ogg') a.push('-c:a', 'libvorbis', '-q:a', '5');
      else if (S.fmt === 'flac') a.push('-c:a', 'flac');
      else a.push('-c:a', 'pcm_s16le');
    } else {
      if (kind === 'video') a.push('-frames:v', '1'); // أول لقطة من الفيديو
      if (S.fmt === 'jpg') a.push('-q:v', '2');
    }
    a.push('-y', outName);
    return [...pre, ...a];
  }

  let busy = false;
  $('#go').onclick = async () => {
    if (busy || !files.length) return; busy = true;
    const btn = $('#go'), pg = $('#pg'), msg = $('#msg'); btn.disabled = true; pg.classList.remove('hidden'); $('#outs').innerHTML = '';
    try {
      const x = await getFF((t) => (msg.textContent = t));
      const { fetchFile } = await import('../../vendor/ffmpeg/util/index.js');
      const prog = ({ progress }) => { if (progress >= 0 && progress <= 1) pg.firstElementChild.style.width = (progress * 100).toFixed(1) + '%'; };
      x.on('progress', prog);
      for (let i = 0; i < files.length; i++) {
        const f = files[i], kind = kindOf(f), ext = (f.name.match(/\.(\w+)$/) || [, 'bin'])[1].toLowerCase();
        const inName = 'in' + i + '.' + ext, outName = 'out' + i + '.' + S.fmt;
        msg.textContent = `جاري التحويل ${i + 1} من ${files.length}: ${f.name}`; pg.firstElementChild.style.width = '0';
        await x.writeFile(inName, await fetchFile(f));
        const code = await x.exec(args(inName, outName, kind));
        let data = null; try { data = await x.readFile(outName); } catch {}
        await x.deleteFile(inName).catch(() => {});
        if (code !== 0 || !data || !data.length) { $('#outs').append(h(`<div class="item"><span>⚠️</span><div class="grow"><b>${esc(f.name)}</b><small>ما تحوّل — جرّب صيغة ثانية</small></div></div>`)); continue; }
        await x.deleteFile(outName).catch(() => {});
        const blob = new Blob([data.buffer], { type: MIME[S.fmt] || 'application/octet-stream' });
        const name = baseName(f) + '.' + S.fmt;
        const row = h(`<div class="item"><span style="font-size:1.3rem">✅</span><div class="grow"><b class="ltr" style="text-align:right">${esc(name)}</b><small>${mb(f.size)} ← ${mb(blob.size)}</small></div><button class="btn sm primary">${icon('download')} حفظ</button></div>`);
        row.querySelector('button').onclick = () => saveOrShare(blob, name);
        $('#outs').append(row);
      }
      x.off('progress', prog);
      msg.textContent = 'خلص ✓'; pg.firstElementChild.style.width = '100%';
    } catch (e) { console.error(e); msg.textContent = ''; toast('صار خطأ: ' + (e.message || e), true); }
    btn.disabled = false; busy = false; setTimeout(() => pg.classList.add('hidden'), 1200);
  };
  onLeave(() => {});
}
