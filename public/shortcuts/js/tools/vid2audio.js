import { h, icon, dropzone, saveOrShare, seg, baseName, toast } from '../kit.js';
import { decodeFile, slice, toMp3, toWav, mmss } from './_audio.js';

export default async function (root) {
  const S = { kbps: '192', fmt: 'mp3' };
  let file = null, ab = null;
  root.append(h(`<div class="panel"><div id="dz"></div></div>`));
  const work = h(`<div class="panel col hidden">
    <div class="item"><span style="font-size:1.6rem">🎬</span><div class="grow"><b id="fn" class="ltr" style="text-align:right"></b><small id="fi"></small></div></div>
    <span class="muted" style="font-size:.85rem">الصيغة</span><div id="fs"></div>
    <div id="kb"><span class="muted" style="font-size:.85rem">الجودة</span><div id="ks"></div></div>
    <button class="btn primary" id="go">${icon('bolt')} طلّع الصوت</button>
    <div class="progress hidden" id="pg"><i></i></div>
    <audio id="au" controls class="hidden" style="width:100%"></audio>
    <button class="btn hidden" id="sv">${icon('download')} احفظ الصوت</button>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  let out = null;
  $('#dz').append(dropzone({ accept: 'video/*,audio/*', label: 'اختار فيديو', hint: 'MP4، MOV وغيرها', onFiles: async ([f]) => {
    file = f; ab = null; out = null; work.classList.remove('hidden'); $('#au').classList.add('hidden'); $('#sv').classList.add('hidden');
    $('#fn').textContent = f.name; $('#fi').textContent = 'جاري القراءة…';
    try { ab = await decodeFile(f); $('#fi').textContent = `المدة ${mmss(ab.duration)} · ${(f.size / 1048576).toFixed(1)} MB`; }
    catch (e) { $('#fi').textContent = e.message; }
  } }));
  $('#fs').append(seg([['mp3', 'MP3'], ['wav', 'WAV (بدون ضغط)']], S.fmt, (v) => { S.fmt = v; $('#kb').classList.toggle('hidden', v !== 'mp3'); }));
  $('#ks').append(seg([['128', 'عادية 128'], ['192', 'زينة 192'], ['320', 'عالية 320']], S.kbps, (v) => (S.kbps = v)));
  $('#go').onclick = async () => {
    if (!ab) return toast('اختار فيديو أول', true);
    const b = $('#go'), pg = $('#pg'); b.disabled = true; pg.classList.remove('hidden');
    try {
      const s = slice(ab);
      out = S.fmt === 'wav' ? toWav(s) : await toMp3(s, +S.kbps, (p) => (pg.firstElementChild.style.width = p * 100 + '%'));
      $('#au').src = URL.createObjectURL(out); $('#au').classList.remove('hidden'); $('#sv').classList.remove('hidden');
    } catch (e) { toast(e.message, true); }
    b.disabled = false; pg.classList.add('hidden');
  };
  $('#sv').onclick = () => out && saveOrShare(out, baseName(file) + (S.fmt === 'wav' ? '.wav' : '.mp3'));
}
