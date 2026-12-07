import { h, icon, copyText, seg } from '../kit.js';

const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const TEENS = ['عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUND = ['', 'مائة', 'مئتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
const GROUPS = [null, ['ألف', 'ألفان', 'آلاف', 'ألفًا'], ['مليون', 'مليونان', 'ملايين', 'مليونًا'], ['مليار', 'ملياران', 'مليارات', 'مليارًا'], ['تريليون', 'تريليونان', 'تريليونات', 'تريليونًا']];

function under1000(n) {
  const hd = Math.floor(n / 100), r = n % 100, parts = [];
  if (hd) parts.push(HUND[hd]);
  if (r) {
    if (r < 10) parts.push(ONES[r]);
    else if (r < 20) parts.push(TEENS[r - 10]);
    else { const o = r % 10, t = Math.floor(r / 10); parts.push(o ? `${ONES[o]} و${TENS[t]}` : TENS[t]); }
  }
  return parts.join(' و');
}
// اختيار صيغة المعدود حسب آخر رقمين
function formIdx(n) {
  const r = n % 100;
  if (n === 1) return 0;
  if (n === 2) return 1;
  if (r >= 3 && r <= 10) return 2;
  if (r >= 11 && r <= 99) return 3;
  return 0;
}
const countForm = (n, f) => f[formIdx(n)];
// followed: يجي بعده اسم (دينار) فآخر مجموعة تصير مضافة: ألف دينار، ألفا دينار
export function numToWords(n, followed = false) {
  if (n === 0) return 'صفر';
  const groups = []; let g = 0;
  while (n > 0) { const v = n % 1000; if (v) groups.unshift({ v, g }); n = Math.floor(n / 1000); g++; }
  return groups.map(({ v, g }, i) => {
    if (!g) return under1000(v);
    const F = GROUPS[g], last = followed && i === groups.length - 1;
    if (v === 1) return F[0];
    if (v === 2) return last ? F[1].replace(/ن$/, '') : F[1];
    const k = formIdx(v);
    return `${under1000(v)} ${last && k === 3 ? F[0] : F[k]}`;
  }).join(' و');
}

const CUR = {
  iqd: { main: ['دينار', 'ديناران', 'دنانير', 'دينارًا'], sub: ['فلس', 'فلسان', 'فلوس', 'فلسًا'], subDiv: 1000, adj: ['عراقي', 'عراقيان', 'عراقية', 'عراقيًا'] },
  usd: { main: ['دولار', 'دولاران', 'دولارات', 'دولارًا'], sub: ['سنت', 'سنتان', 'سنتات', 'سنتًا'], subDiv: 100, adj: ['أمريكي', 'أمريكيان', 'أمريكية', 'أمريكيًا'] },
  none: { name: 'رقم فقط' },
};
// المبلغ مع المعدود والصفة: دينار عراقي واحد، ديناران عراقيان، خمسة دنانير عراقية، ألف دينار عراقي
function unit(n, f, adj) {
  const k = formIdx(n), a = adj ? ' ' + adj[k] : '';
  if (n === 1) return `${f[0]}${a} واحد`;
  if (n === 2) return `${f[1]}${a}`;
  return `${numToWords(n, true)} ${f[k]}${a}`;
}

export default async function (root) {
  const S = { cur: 'iqd', style: 'invoice' };
  root.append(h(`<div class="panel col">
    <label class="field"><span>المبلغ</span><input type="text" id="n" inputmode="decimal" dir="ltr" placeholder="350000" style="font-size:1.4rem;font-weight:700"></label>
    <div class="row"><div id="cs"></div><div id="ss"></div></div>
  </div>`));
  const out = h(`<div class="panel col"><div class="muted ltr" id="fmt" style="font-size:1.2rem;font-weight:700"></div><div class="result" id="res">اكتب المبلغ فوك</div><div class="row"><button class="btn primary" id="cp">${icon('copy')} انسخ</button></div></div>`);
  root.append(out);
  const $ = (s) => root.querySelector(s);
  $('#cs').append(seg([['iqd', 'دينار'], ['usd', 'دولار'], ['none', 'رقم فقط']], S.cur, (v) => { S.cur = v; run(); }));
  $('#ss').append(seg([['invoice', 'صيغة وصل'], ['plain', 'عادي']], S.style, (v) => { S.style = v; run(); }));
  const norm = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, (c) => (c === '٫' ? '.' : '')).replace(/[^\d.]/g, '');
  function run() {
    const raw = norm($('#n').value);
    if (!raw) { $('#res').textContent = 'اكتب المبلغ فوك'; $('#fmt').textContent = ''; return; }
    const [ip, fp = ''] = raw.split('.'); const I = parseInt(ip || '0', 10);
    if (I >= 1e15) { $('#res').textContent = 'الرقم كبير كلش'; return; }
    const c = CUR[S.cur];
    $('#fmt').textContent = I.toLocaleString('en-US') + (fp ? '.' + fp : '') + (c.main ? (S.cur === 'iqd' ? ' IQD' : ' $') : '');
    let txt;
    if (!c.main) txt = numToWords(I) + (fp ? ` فاصلة ${numToWords(parseInt(fp, 10))}` : '');
    else {
      const sub = fp ? Math.round(parseFloat('0.' + fp) * c.subDiv) : 0;
      const parts = [];
      if (I || !sub) parts.push(I === 0 ? `صفر ${c.main[0]} ${c.adj[0]}` : unit(I, c.main, c.adj));
      if (sub) parts.push(unit(sub, c.sub));
      txt = parts.join(' و');
    }
    $('#res').textContent = S.style === 'invoice' && c.main ? `فقط ${txt} لا غير` : txt;
  }
  $('#n').oninput = run;
  $('#cp').onclick = () => copyText($('#res').textContent);
  $('#n').focus();
}
