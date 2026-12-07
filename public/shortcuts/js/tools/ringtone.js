import { h, icon, dropzone, saveOrShare, seg, baseName, toast, onLeave } from '../kit.js';
import { decodeFile, slice, toMp3, drawWave, mmss } from './_audio.js';

export default async function (root) {
  const S = { start: 0, len: 30, fade: true };
  let file = null, ab = null, src = null, ac = null, raf = 0;
  root.append(h(`<div class="panel"><div id="dz"></div></div>`));
  const work = h(`<div class="panel col hidden">
    <div class="item"><span style="font-size:1.6rem">🎵</span><div class="grow"><b id="fn" class="ltr" style="text-align:right"></b><small id="fi"></small></div></div>
    <div dir="ltr" style="position:relative"><canvas id="wv" height="110" style="width:100%;height:110px;display:block;border-radius:12px;background:var(--hover)"></canvas><i id="ph" style="position:absolute;top:0;bottom:0;width:2px;background:var(--text);left:0;display:none"></i></div>
    <label class="field"><span>البداية: <b id="sv0"></b></span><input dir="ltr" type="range" id="st" min="0" step="0.1" value="0"></label>
    <span class="muted" style="font-size:.85rem">الطول</span><div id="ls"></div>
    <label class="row" style="gap:8px"><input type="checkbox" id="fd" checked> دخول وخروج ناعم للصوت</label>
    <div class="row"><button class="btn" id="pl">${icon('play')} اسمع المقطع</button><button class="btn primary" id="go">${icon('download')} احفظ النغمة</button></div>
    <div class="progress hidden" id="pg"><i></i></div>
    <div class="note"><b>آيفون:</b> احفظ الملف بالملفات ← افتحه بتطبيق GarageBand ← مشاركة ← «نغمة رنين».<br><b>أندرويد:</b> الإعدادات ← الصوت ← نغمة الرنين ← اختار الملف.</div>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  const wv = $('#wv');
  $('#dz').append(dropzone({ accept: 'audio/*,video/*', label: 'اختار أغنية أو فيديو', hint: 'MP3، M4A، MP4…', onFiles: async ([f]) => {
    stop(); file = f; ab = null; work.classList.remove('hidden'); $('#fn').textContent = f.name; $('#fi').textContent = 'جاري القراءة…';
    try { ab = await decodeFile(f); $('#fi').textContent = 'المدة ' + mmss(ab.duration); $('#st').max = Math.max(0, ab.duration - 1); S.start = 0; $('#st').value = 0; draw(); }
    catch (e) { $('#fi').textContent = e.message; }
  } }));
  $('#ls').append(seg([['15', '15 ثانية'], ['20', '20'], ['30', '30'], ['40', '40 (أندرويد)']], String(S.len), (v) => { S.len = +v; draw(); }));
  $('#st').oninput = (e) => { S.start = +e.target.value; draw(); };
  $('#fd').onchange = (e) => (S.fade = e.target.checked);
  wv.addEventListener('pointerdown', (e) => { if (!ab) return; const r = wv.getBoundingClientRect(); S.start = Math.max(0, Math.min(ab.duration - 1, (e.clientX - r.left) / r.width * ab.duration - S.len / 2)); $('#st').value = S.start; draw(); });

  const end = () => Math.min(ab.duration, S.start + S.len);
  function draw() {
    if (!ab) return;
    wv.width = wv.clientWidth * (devicePixelRatio || 1);
    drawWave(wv, ab, [S.start, end()]);
    $('#sv0').textContent = `${mmss(S.start)} ← ${mmss(end())}`;
  }
  function stop() { try { src?.stop(); } catch {} src = null; cancelAnimationFrame(raf); $('#ph').style.display = 'none'; $('#pl').innerHTML = `${icon('play')} اسمع المقطع`; }
  $('#pl').onclick = () => {
    if (!ab) return; if (src) return stop();
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const s = slice(ab, S.start, end(), S.fade ? 1 : 0, S.fade ? 1.5 : 0);
    const b = ac.createBuffer(s.chans.length, s.chans[0].length, s.sr); s.chans.forEach((c, i) => b.copyToChannel(c, i));
    src = ac.createBufferSource(); src.buffer = b; src.connect(ac.destination); src.onended = stop; src.start();
    const t0 = ac.currentTime, ph = $('#ph'); ph.style.display = 'block'; $('#pl').innerHTML = `${icon('pause')} وكّف`;
    const tick = () => { const t = S.start + ac.currentTime - t0; ph.style.left = (t / ab.duration * 100) + '%'; raf = requestAnimationFrame(tick); }; tick();
  };
  $('#go').onclick = async () => {
    if (!ab) return toast('اختار ملف أول', true);
    const pg = $('#pg'); pg.classList.remove('hidden');
    const blob = await toMp3(slice(ab, S.start, end(), S.fade ? 1 : 0, S.fade ? 1.5 : 0), 192, (p) => (pg.firstElementChild.style.width = p * 100 + '%'));
    pg.classList.add('hidden');
    saveOrShare(blob, baseName(file) + '-نغمة.mp3');
  };
  addEventListener('resize', draw);
  onLeave(() => { stop(); removeEventListener('resize', draw); ac?.close?.(); });
}
