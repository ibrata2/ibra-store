import { h, seg, fmt } from '../kit.js';

const HM = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const hijriFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
function toHijri(d) {
  const p = Object.fromEntries(hijriFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { y: parseInt(p.year, 10), m: parseInt(p.month, 10), d: parseInt(p.day, 10) };
}
function fromHijri(y, m, d) {
  // تقدير ثم بحث يوم بيوم
  let t = Date.UTC(622, 6, 16) + ((y - 1) * 354.367 + (m - 1) * 29.53 + (d - 1)) * 864e5;
  for (let i = 0; i < 80; i++) {
    const hh = toHijri(new Date(t)), diff = (y - hh.y) * 354 + (m - hh.m) * 29.5 + (d - hh.d);
    if (hh.y === y && hh.m === m && hh.d === d) return new Date(t);
    t += Math.round(diff || 1) * 864e5;
  }
  return null;
}
const gFmt = (d) => d.toLocaleDateString('ar-IQ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const hFmt = (x) => `${x.d} ${HM[x.m - 1]} ${x.y} هـ`;
const utc = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const iso = (d) => d.toISOString().slice(0, 10);

export default async function (root) {
  let mode = 'g2h';
  const now = new Date(), todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const th = toHijri(todayUTC);
  root.append(h(`<div class="panel"><div class="kpi"><div><small>اليوم ميلادي</small><b style="font-size:1rem">${gFmt(todayUTC)}</b></div><div><small>اليوم هجري</small><b style="font-size:1rem">${hFmt(th)}</b></div></div></div>`));
  root.append(h(`<div class="panel col"><div id="ms"></div><div id="box" class="col"></div><div class="result" id="res"></div></div>`));
  const $ = (s) => root.querySelector(s);
  $('#ms').append(seg([['g2h', 'ميلادي ← هجري'], ['h2g', 'هجري ← ميلادي'], ['age', 'احسب عمري'], ['diff', 'الفرق بين تاريخين']], mode, (v) => { mode = v; ui(); }));
  function ui() {
    const B = $('#box');
    if (mode === 'g2h') B.innerHTML = `<label class="field"><span>التاريخ الميلادي</span><input type="date" id="g" value="${iso(todayUTC)}"></label>`;
    if (mode === 'h2g') B.innerHTML = `<div class="row"><label class="field" style="min-width:80px"><span>اليوم</span><input type="number" id="hd" min="1" max="30" value="${th.d}"></label><label class="field"><span>الشهر</span><select id="hm">${HM.map((n, i) => `<option value="${i + 1}" ${i + 1 === th.m ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="field" style="min-width:90px"><span>السنة</span><input type="number" id="hy" value="${th.y}"></label></div>`;
    if (mode === 'age') B.innerHTML = `<label class="field"><span>تاريخ الميلاد</span><input type="date" id="b" value="2000-01-01"></label>`;
    if (mode === 'diff') B.innerHTML = `<div class="row"><label class="field"><span>من</span><input type="date" id="d1" value="${iso(todayUTC)}"></label><label class="field"><span>إلى</span><input type="date" id="d2" value="${iso(new Date(todayUTC.getTime() + 30 * 864e5))}"></label></div>`;
    B.querySelectorAll('input,select').forEach((i) => (i.oninput = i.onchange = run)); run();
  }
  function run() {
    const R = $('#res');
    try {
      if (mode === 'g2h') { const d = utc($('#g').value); R.innerHTML = `${hFmt(toHijri(d))}<br><small class="muted">${gFmt(d)}</small>`; }
      if (mode === 'h2g') { const d = fromHijri(+$('#hy').value, +$('#hm').value, +$('#hd').value); R.innerHTML = d ? gFmt(d) : 'هذا اليوم ما موجود بهذا الشهر'; }
      if (mode === 'age') {
        const b = utc($('#b').value); if (b > todayUTC) { R.textContent = 'التاريخ بالمستقبل'; return; }
        let y = todayUTC.getUTCFullYear() - b.getUTCFullYear(), m = todayUTC.getUTCMonth() - b.getUTCMonth(), d = todayUTC.getUTCDate() - b.getUTCDate();
        if (d < 0) { m--; d += new Date(Date.UTC(todayUTC.getUTCFullYear(), todayUTC.getUTCMonth(), 0)).getUTCDate(); }
        if (m < 0) { y--; m += 12; }
        const days = Math.round((todayUTC - b) / 864e5);
        let nb = new Date(Date.UTC(todayUTC.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate())); if (nb < todayUTC) nb = new Date(Date.UTC(todayUTC.getUTCFullYear() + 1, b.getUTCMonth(), b.getUTCDate()));
        const left = Math.round((nb - todayUTC) / 864e5);
        R.innerHTML = `عمرك ${y} سنة و${m} شهر و${d} يوم<br><small class="muted">يعني ${fmt(days)} يوم تقريباً · انولدت يوم ${b.toLocaleDateString('ar-IQ', { weekday: 'long', timeZone: 'UTC' })} · ${hFmt(toHijri(b))}<br>${left === 0 ? '🎂 عيد ميلادك اليوم!' : `باقي ${left} يوم على عيد ميلادك`}</small>`;
      }
      if (mode === 'diff') { const a = utc($('#d1').value), b = utc($('#d2').value), n = Math.round(Math.abs(b - a) / 864e5); R.innerHTML = `${fmt(n)} يوم<br><small class="muted">${Math.floor(n / 7)} أسبوع و${n % 7} يوم · حوالي ${(n / 30.44).toFixed(1)} شهر</small>`; }
    } catch { R.textContent = 'اختار تاريخ صحيح'; }
  }
  ui();
}
