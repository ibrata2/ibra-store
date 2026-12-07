import { h, icon, store, seg, fullscreen, canvasOf, toast } from '../kit.js';

export default async function (root) {
  const S = Object.assign({ text: 'أهلاً وسهلاً', color: '#ff2d2d', bg: '#000000', style: 'dots', speed: 5, dir: 'ltr', blink: false, move: true }, store.get('led', {}));
  const save = () => store.set('led', S);
  await document.fonts.load('700 40px Cairo', 'أب ab').catch(() => {});
  root.append(h(`<div class="panel col">
    <label class="field"><span>الكتابة</span><input type="text" id="tx" dir="auto" style="font-size:1.2rem"></label>
    <div class="row"><label class="field" style="flex:0"><span>لون الكتابة</span><input type="color" id="co"></label><label class="field" style="flex:0"><span>الخلفية</span><input type="color" id="bg"></label></div>
    <span class="muted" style="font-size:.85rem">الشكل</span><div id="ss"></div>
    <span class="muted" style="font-size:.85rem">الحركة</span><div id="ds"></div>
    <label class="field"><span>السرعة</span><input type="range" id="sp" min="1" max="12"></label>
    <label class="row" style="gap:8px"><input type="checkbox" id="bl"> وميض</label>
    <div class="stage" style="background:#000;min-height:0;height:130px;border-radius:14px"><canvas id="pv" style="width:100%;height:100%"></canvas></div>
    <button class="btn primary" id="go">${icon('play')} شغّل بكامل الشاشة</button>
    <div class="note">لف الموبايل بالعرض حتى تكبر الكتابة.</div></div>`));
  const $ = (s) => root.querySelector(s);
  $('#tx').value = S.text; $('#co').value = S.color; $('#bg').value = S.bg; $('#sp').value = S.speed; $('#bl').checked = S.blink;
  $('#tx').oninput = (e) => { S.text = e.target.value; save(); };
  $('#co').oninput = (e) => { S.color = e.target.value; save(); };
  $('#bg').oninput = (e) => { S.bg = e.target.value; save(); };
  $('#sp').oninput = (e) => { S.speed = +e.target.value; save(); };
  $('#bl').onchange = (e) => { S.blink = e.target.checked; save(); };
  $('#ss').append(seg([['dots', 'نقاط LED'], ['plain', 'عادي'], ['neon', 'نيون']], S.style, (v) => { S.style = v; save(); }));
  $('#ds').append(seg([['ltr', 'من اليسار'], ['rtl', 'من اليمين'], ['still', 'ثابتة']], S.move ? S.dir : 'still', (v) => { S.move = v !== 'still'; if (S.move) S.dir = v; save(); }));

  function player(cv) {
    let off = 0, t0 = performance.now(), raf = 0, cache = null, key = '';
    const frame = (now) => {
      const W = cv.width = cv.clientWidth * (devicePixelRatio || 1), H = cv.height = cv.clientHeight * (devicePixelRatio || 1);
      const x = cv.getContext('2d'); x.fillStyle = S.bg; x.fillRect(0, 0, W, H);
      const txt = S.text.trim() || ' ';
      const rows = 24, cell = H / rows;
      const k = [txt, S.style, H].join('|');
      if (k !== key) {
        key = k;
        if (S.style === 'dots') { // نرسم الكتابة بدقة واطية ونحولها نقاط
          const fs = rows * 0.62, m = canvasOf(10, rows), mx = m.getContext('2d'); mx.font = `700 ${fs}px Cairo, Tahoma`;
          m.width = Math.ceil(mx.measureText(txt).width) + 2; mx.font = `700 ${fs}px Cairo, Tahoma`; mx.fillStyle = '#fff'; mx.textBaseline = 'middle'; mx.direction = 'rtl'; mx.textAlign = 'center'; mx.fillText(txt, m.width / 2, rows * 0.56);
          const d = mx.getImageData(0, 0, m.width, rows).data; cache = { w: m.width, pix: [] };
          for (let y = 0; y < rows; y++) for (let i = 0; i < m.width; i++) if (d[(y * m.width + i) * 4 + 3] > 110) cache.pix.push([i, y]);
          cache.width = m.width * cell;
        } else { x.font = `700 ${H * 0.62}px Cairo, Tahoma`; cache = { width: x.measureText(txt).width }; }
      }
      const tw = cache.width, dt = (now - t0) / 1000; t0 = now;
      if (S.move) { off += dt * S.speed * H * 0.35; if (off > tw + W) off = 0; }
      const X = !S.move ? (W - tw) / 2 : S.dir === 'ltr' ? -tw + off : W - off;
      if (S.blink && Math.floor(now / 450) % 2) { raf = requestAnimationFrame(frame); return; }
      if (S.style === 'dots') {
        x.fillStyle = 'rgba(255,255,255,.05)';
        for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < W / cell; xx++) { x.beginPath(); x.arc(xx * cell + cell / 2, yy * cell + cell / 2, cell * 0.36, 0, 7); x.fill(); }
        x.fillStyle = S.color; x.shadowColor = S.color; x.shadowBlur = cell * 0.8;
        for (const [i, y] of cache.pix) { const px = X + i * cell + cell / 2; if (px < -cell || px > W + cell) continue; x.beginPath(); x.arc(px, y * cell + cell / 2, cell * 0.4, 0, 7); x.fill(); }
        x.shadowBlur = 0;
      } else {
        x.font = `700 ${H * 0.62}px Cairo, Tahoma`; x.textBaseline = 'middle'; x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = S.color;
        if (S.style === 'neon') { x.shadowColor = S.color; x.shadowBlur = H * 0.12; x.fillText(txt, X + tw / 2, H / 2); x.fillStyle = '#fff'; x.shadowBlur = H * 0.04; }
        x.fillText(txt, X + tw / 2, H / 2); x.shadowBlur = 0;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }
  let stopPv = player($('#pv'));
  const obs = new MutationObserver(() => { if (!document.contains(root)) { stopPv(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true, subtree: true });
  $('#go').onclick = async () => {
    if (!S.text.trim()) return toast('اكتب شي أول', true);
    const cv = h('<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas>');
    let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    let stop;
    fullscreen(cv, () => { stop?.(); lock?.release?.(); });
    try { await screen.orientation?.lock?.('landscape'); } catch {}
    stop = player(cv);
  };
}
