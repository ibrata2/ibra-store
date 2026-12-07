import { h, icon, store, seg, fmt, esc } from '../kit.js';

const DHIKR = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'اللهم صلِّ على محمد وآل محمد', 'لا حول ولا قوة إلا بالله', 'سبحان الله وبحمده'];

export default async function (root) {
  const S = Object.assign({ d: 0, custom: '', target: 33, count: 0, sound: true, total: 0, day: '' }, store.get('tasbih', {}));
  const today = new Date().toDateString(); if (S.day !== today) { S.day = today; S.total = 0; }
  const save = () => store.set('tasbih', S);
  root.append(h(`<div class="panel col" style="align-items:center;text-align:center">
    <select id="dk" style="max-width:420px">${DHIKR.map((d, i) => `<option value="${i}">${d}</option>`).join('')}<option value="-1">✍️ ذكر من عندك…</option></select>
    <input type="text" id="cu" class="hidden" placeholder="اكتب الذكر" style="max-width:420px">
    <div id="ts"></div>
    <div id="lbl" style="font-size:1.5rem;font-weight:700;min-height:2.2em;line-height:1.4"></div>
    <button id="tap" aria-label="سبّح" style="width:min(260px,70vw);aspect-ratio:1;border-radius:50%;border:0;cursor:pointer;color:#fff;background:radial-gradient(circle at 35% 30%,#2dd4bf,#0f766e 70%);box-shadow:0 20px 40px -14px rgba(15,118,110,.8),inset 0 -8px 20px rgba(0,0,0,.2),inset 0 6px 14px rgba(255,255,255,.35);display:flex;flex-direction:column;align-items:center;justify-content:center;user-select:none;-webkit-user-select:none;touch-action:manipulation;transition:transform .08s">
      <b id="ct" style="font-size:4rem;line-height:1"></b><small id="of" style="opacity:.85"></small></button>
    <div class="progress" style="width:min(320px,80vw)"><i id="pg"></i></div>
    <div class="row" style="justify-content:center"><button class="btn" id="rs">${icon('undo')} صفّر</button><label class="btn"><input type="checkbox" id="sd"> صوت</label></div>
    <small class="muted" id="tot"></small></div>`));
  const $ = (s) => root.querySelector(s);
  $('#dk').value = S.d; $('#cu').value = S.custom; $('#sd').checked = S.sound;
  $('#ts').append(seg([['33', '33'], ['99', '99'], ['100', '100'], ['1000', '1000'], ['0', '∞']], String(S.target), (v) => { S.target = +v; S.count = 0; save(); draw(); }));
  $('#dk').onchange = (e) => { S.d = +e.target.value; S.count = 0; save(); draw(); };
  $('#cu').oninput = (e) => { S.custom = e.target.value; save(); draw(); };
  $('#sd').onchange = (e) => { S.sound = e.target.checked; save(); };
  let ac;
  const click = (hi) => { if (!S.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hi ? 880 : 520; g.gain.setValueAtTime(0.15, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + (hi ? 0.4 : 0.06)); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.4); } catch {} };
  function draw() {
    $('#cu').classList.toggle('hidden', S.d !== -1);
    $('#lbl').textContent = S.d === -1 ? (S.custom || '…') : DHIKR[S.d];
    $('#ct').textContent = fmt(S.count); $('#of').textContent = S.target ? `من ${S.target}` : '';
    $('#pg').style.width = S.target ? (S.count / S.target * 100) + '%' : '0';
    $('#tot').textContent = `مجموع اليوم: ${fmt(S.total)}`;
  }
  const tap = $('#tap');
  tap.addEventListener('pointerdown', (e) => {
    e.preventDefault(); tap.style.transform = 'scale(.96)';
    S.count++; S.total++;
    const done = S.target && S.count >= S.target;
    navigator.vibrate?.(done ? [80, 60, 160] : 18); click(done);
    if (done) { draw(); setTimeout(() => { S.count = 0; save(); draw(); }, 700); } else draw();
    save();
  });
  tap.addEventListener('pointerup', () => (tap.style.transform = ''));
  tap.addEventListener('pointerleave', () => (tap.style.transform = ''));
  $('#rs').onclick = () => { S.count = 0; save(); draw(); };
  draw();
}
