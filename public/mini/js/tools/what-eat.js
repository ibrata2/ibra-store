import { h, icon, seg } from '../kit.js';

const FOOD = {
  b: ['كاهي وكيمر', 'باقلاء بالدهن', 'بيض وطماطة', 'لبلبي', 'شوربة عدس', 'مخلمة', 'جبن وزيتون وخبز حار', 'كيمر وعسل', 'فلافل', 'عروك', 'كبة برغل', 'خبز عروك وچاي'],
  l: ['تمن ومرق باميا', 'تمن ومرق فاصوليا', 'قيمة', 'دولمة', 'برياني', 'تبسي باذنجان', 'مقلوبة', 'كبة حلب', 'كبة موصلية', 'ثريد', 'مسكوف', 'تشريب لحم', 'قوزي على تمن', 'مرق بزاليا', 'مرق شجر', 'فسنجون', 'مطبك سمك', 'پاچة', 'محشي', 'تمن وكباب'],
  d: ['شاورما', 'فلافل', 'كباب', 'تكة', 'معلاك', 'همبركر', 'بيتزا', 'لبلبي', 'عروك', 'كص', 'باقلاء', 'مسكوف', 'جبن وچاي', 'سمبوسة'],
  s: ['كليجة', 'زلابية', 'بقلاوة', 'داطلي', 'كاهي بالشيرة', 'حلاوة جزر', 'محلبي', 'زردة وحليب', 'حلاوة طحينية', 'كنافة', 'من السما'],
  k: ['چاي عراقي', 'لبن أربيل', 'شربت زبيب', 'نومي بصرة', 'عصير رمان', 'قهوة عربية', 'دارسين', 'عصير برتقال', 'شربت ورد'],
};
const COLORS = ['#e60012', '#f76b15', '#ffc53d', '#30a46c', '#0091ff', '#8e4ec6', '#e5489a', '#12a594'];

export default async function (root) {
  let cat = (() => { const hr = new Date().getHours(); return hr < 11 ? 'b' : hr < 17 ? 'l' : 'd'; })();
  let skip = new Set(), angle = 0, spinning = false;
  root.append(h(`<div class="panel col" style="align-items:center">
    <div id="cs" style="align-self:stretch;text-align:center"></div>
    <div style="position:relative;width:min(340px,86vw);aspect-ratio:1">
      <canvas id="wh" style="width:100%;height:100%"></canvas>
      <i style="position:absolute;top:-6px;left:50%;transform:translateX(-50%);width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-top:26px solid var(--text);filter:drop-shadow(0 2px 3px rgba(0,0,0,.3))"></i>
    </div>
    <button class="btn primary" id="go" style="min-width:200px">🎲 دوّر</button>
    <div class="result hidden" id="res" style="text-align:center;font-size:1.6rem;align-self:stretch"></div>
    <div class="row hidden" id="act"><button class="btn" id="no">ما أريدها 🙅</button></div>
  </div>`));
  const $ = (s) => root.querySelector(s);
  $('#cs').append(seg([['b', '🍳 ريوك'], ['l', '🍛 غدا'], ['d', '🌯 عشا'], ['s', '🍰 حلو'], ['k', '🥤 مشروب']], cat, (v) => { cat = v; skip.clear(); $('#res').classList.add('hidden'); $('#act').classList.add('hidden'); draw(); }));
  const items = () => FOOD[cat].filter((f) => !skip.has(f));
  function draw() {
    const cv = $('#wh'), S = cv.clientWidth * (devicePixelRatio || 1); cv.width = cv.height = S;
    const x = cv.getContext('2d'), L = items(), n = L.length, r = S / 2 - 4, a = (Math.PI * 2) / n;
    x.save(); x.translate(S / 2, S / 2); x.rotate(angle);
    L.forEach((f, i) => {
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, i * a - Math.PI / 2, (i + 1) * a - Math.PI / 2); x.closePath();
      x.fillStyle = COLORS[i % COLORS.length]; x.fill(); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 2; x.stroke();
      // الكتابة تبقى معدولة: بالنص اليسار نقلبها حتى ما تطلع مقلوبة
      const mid = i * a + a / 2 - Math.PI / 2, abs = mid + angle, left = Math.cos(abs) < 0;
      x.save(); x.rotate(left ? mid + Math.PI : mid); x.fillStyle = '#fff'; x.font = `700 ${Math.max(11, S / 26)}px Cairo, Tahoma`; x.textBaseline = 'middle'; x.direction = 'rtl';
      x.textAlign = left ? 'left' : 'right';
      x.fillText(f.length > 14 ? f.slice(0, 13) + '…' : f, left ? -(r - 12) : r - 12, 0); x.restore();
    });
    x.beginPath(); x.arc(0, 0, S * 0.07, 0, 7); x.fillStyle = '#fff'; x.fill(); x.restore();
  }
  function spin() {
    if (spinning) return; const L = items(); if (L.length < 2) { skip.clear(); }
    spinning = true; $('#res').classList.add('hidden'); $('#act').classList.add('hidden');
    const n = items().length, a = (Math.PI * 2) / n, pick = Math.floor(Math.random() * n);
    // لفات كاملة + زاوية توكّف السهم بالضبط بنص الأكلة المختارة
    const cur = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const target = Math.PI * 2 * (5 + Math.floor(Math.random() * 3)) + ((Math.PI * 2 - (pick * a + a / 2)) - cur + Math.PI * 4) % (Math.PI * 2);
    const start = angle, dur = 3600, t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      angle = start + target * e; draw();
      if (p < 1) return requestAnimationFrame(step);
      spinning = false; navigator.vibrate?.(60);
      $('#res').textContent = '🍽️ ' + items()[pick]; $('#res').classList.remove('hidden'); $('#act').classList.remove('hidden');
      $('#res').dataset.f = items()[pick];
    };
    requestAnimationFrame(step);
  }
  $('#go').onclick = spin;
  $('#no').onclick = () => { skip.add($('#res').dataset.f); draw(); spin(); };
  draw();
}
