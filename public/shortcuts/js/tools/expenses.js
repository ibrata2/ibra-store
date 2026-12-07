import { h, icon, store, esc, fmt, toast, saveOrShare } from '../kit.js';

const CATS = [['🍔', 'أكل'], ['☕', 'چاي وقهوة'], ['🛒', 'سوق'], ['🚕', 'تكسي ونقل'], ['⛽', 'بانزين'], ['🏠', 'بيت'], ['📶', 'رصيد ونت'], ['💡', 'كهرباء ومولدة'], ['👕', 'ملابس'], ['💊', 'صيدلية'], ['🎁', 'هدايا'], ['📦', 'أخرى']];

export default async function (root) {
  let list = store.get('exp', []); // {id, a, c, n, t}
  let cat = null, month = new Date(); month.setDate(1);
  const save = () => store.set('exp', list);
  root.append(h(`<div class="panel col">
    <label class="field"><span>المبلغ (دينار)</span><input type="text" inputmode="numeric" id="am" dir="ltr" placeholder="0" style="font-size:1.6rem;font-weight:700;text-align:center"></label>
    <div class="row" id="qk" style="justify-content:center">${[250, 1000, 5000, 10000, 25000].map((v) => `<button class="btn sm" data-q="${v}">+${fmt(v)}</button>`).join('')}</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px" id="cg">${CATS.map(([e, n]) => `<button class="btn" data-c="${n}" style="flex-direction:column;gap:0;min-height:64px;font-size:.82rem"><span style="font-size:1.4rem">${e}</span>${n}</button>`).join('')}</div>
    <input type="text" id="nt" placeholder="ملاحظة (اختياري)">
    <button class="btn primary" id="ad">${icon('plus')} سجّل</button></div>`));
  root.append(h(`<div class="panel col">
    <div class="row" style="justify-content:space-between"><button class="icon-btn" id="pm">${icon('back')}</button><b id="mn"></b><button class="icon-btn" id="nm" style="transform:scaleX(-1)">${icon('back')}</button></div>
    <div class="kpi"><div><small>مجموع الشهر</small><b id="tt"></b></div><div><small>اليوم</small><b id="td"></b></div><div><small>عدد المصاريف</small><b id="tc"></b></div></div>
    <div id="bars" class="col"></div><div class="list" id="ls"></div>
    <div class="row"><button class="btn sm" id="csv">${icon('download')} تصدير Excel (CSV)</button><button class="btn sm" id="bk">${icon('download')} نسخة احتياطية</button><label class="btn sm">${icon('upload')} استرجاع<input type="file" accept=".json" id="rs" hidden></label></div></div>`));
  const $ = (s) => root.querySelector(s);
  const amt = () => parseInt(($('#am').value || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '') || '0', 10);
  $('#am').oninput = () => { const v = amt(); $('#am').value = v ? fmt(v) : ''; };
  $('#qk').onclick = (e) => { const b = e.target.closest('[data-q]'); if (b) $('#am').value = fmt(amt() + +b.dataset.q); };
  $('#cg').onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; $('#cg').querySelectorAll('.btn').forEach((x) => x.classList.toggle('primary', x === b)); };
  $('#ad').onclick = () => {
    const a = amt(); if (!a) return toast('اكتب المبلغ', true); if (!cat) return toast('اختار نوع المصروف', true);
    list.unshift({ id: Date.now().toString(36), a, c: cat, n: $('#nt').value.trim(), t: Date.now() }); save();
    toast(`انسجّل ${fmt(a)} دينار — ${cat}`); $('#am').value = ''; $('#nt').value = '';
    month = new Date(); month.setDate(1); draw();
  };
  $('#pm').onclick = () => { month.setMonth(month.getMonth() - 1); draw(); };
  $('#nm').onclick = () => { month.setMonth(month.getMonth() + 1); draw(); };
  const emoji = (c) => (CATS.find((x) => x[1] === c) || ['📦'])[0];
  function draw() {
    const y = month.getFullYear(), m = month.getMonth();
    const L = list.filter((x) => { const d = new Date(x.t); return d.getFullYear() === y && d.getMonth() === m; });
    $('#mn').textContent = month.toLocaleDateString('ar-IQ', { month: 'long', year: 'numeric' });
    const tot = L.reduce((s, x) => s + x.a, 0), today = new Date().toDateString();
    $('#tt').textContent = fmt(tot); $('#tc').textContent = L.length;
    $('#td').textContent = fmt(list.filter((x) => new Date(x.t).toDateString() === today).reduce((s, x) => s + x.a, 0));
    const by = {}; L.forEach((x) => (by[x.c] = (by[x.c] || 0) + x.a));
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]);
    $('#bars').innerHTML = top.map(([c, v]) => `<div><div class="row" style="justify-content:space-between;font-size:.88rem"><span>${emoji(c)} ${esc(c)}</span><b class="ltr">${fmt(v)}</b></div><div class="progress"><i style="width:${(v / tot * 100).toFixed(1)}%"></i></div></div>`).join('');
    $('#ls').innerHTML = L.length ? L.map((x) => `<div class="item"><span style="font-size:1.3rem">${emoji(x.c)}</span><div class="grow"><b>${fmt(x.a)} <small>دينار</small></b><small>${esc(x.c)}${x.n ? ' · ' + esc(x.n) : ''} · ${new Date(x.t).toLocaleDateString('ar-IQ', { weekday: 'short', day: 'numeric', month: 'short' })}</small></div><button class="icon-btn" data-rm="${x.id}">${icon('trash')}</button></div>`).join('') : '<p class="muted" style="margin:0">ماكو مصاريف بهذا الشهر.</p>';
  }
  $('#ls').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b && confirm('أحذف هذا المصروف؟')) { list = list.filter((x) => x.id !== b.dataset.rm); save(); draw(); } };
  $('#csv').onclick = () => {
    const rows = [['التاريخ', 'المبلغ', 'النوع', 'ملاحظة'], ...list.map((x) => [new Date(x.t).toLocaleString('en-GB'), x.a, x.c, x.n])];
    const csv = '﻿' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    saveOrShare(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'المصاريف.csv');
  };
  $('#bk').onclick = () => saveOrShare(new Blob([JSON.stringify({ app: 'ibra-expenses', v: 1, list })], { type: 'application/json' }), 'مصاريف-نسخة-احتياطية.json');
  $('#rs').onchange = async (e) => {
    try { const d = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(d.list)) throw 0; const ids = new Set(list.map((x) => x.id)); list = [...list, ...d.list.filter((x) => !ids.has(x.id))].sort((a, b) => b.t - a.t); save(); draw(); toast('انسترجعت ✓'); }
    catch { toast('الملف مو صحيح', true); }
  };
  draw();
}
