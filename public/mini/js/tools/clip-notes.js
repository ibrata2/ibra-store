import { h, icon, store, esc, copyText, toast } from '../kit.js';

export default async function (root) {
  let list = store.get('clips', []); // {t, at}
  const save = () => store.set('clips', list);
  root.append(h(`<div class="panel col">
    <button class="btn primary" id="ps">${icon('copy')} الصق آخر شي نسخته</button>
    <textarea id="tx" dir="auto" placeholder="أو اكتب/الصق النص هنا…"></textarea>
    <button class="btn" id="ad">${icon('plus')} احفظ</button></div>`));
  root.append(h(`<div class="panel col"><div class="search" style="margin:0;box-shadow:none">${icon('search')}<input id="q" placeholder="دوّر بالمحفوظ…"></div><div class="list" id="ls"></div><small class="muted" id="cnt"></small></div>`));
  const $ = (s) => root.querySelector(s);
  function add(t) {
    t = (t || '').trim(); if (!t) return toast('ماكو نص', true);
    list = [{ t, at: Date.now() }, ...list.filter((x) => x.t !== t)].slice(0, 100); save(); draw(); toast('انحفظ ✓');
  }
  $('#ps').onclick = async () => { try { add(await navigator.clipboard.readText()); } catch { toast('المتصفح ما سمح — الصق بالمربع يدوياً', true); $('#tx').focus(); } };
  $('#ad').onclick = () => { add($('#tx').value); $('#tx').value = ''; };
  $('#q').oninput = draw;
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'هسه' : m < 60 ? `قبل ${m} دقيقة` : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : new Date(t).toLocaleDateString('ar-IQ'); };
  function draw() {
    const q = $('#q').value.trim(), L = list.map((x, i) => ({ ...x, i })).filter((x) => !q || x.t.includes(q));
    $('#ls').innerHTML = L.length ? L.map((x) => `<div class="item"><div class="grow" data-cp="${x.i}" style="cursor:pointer"><b dir="auto" style="font-weight:600;white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(x.t)}</b><small>${ago(x.at)}</small></div><button class="icon-btn" data-cp="${x.i}" title="انسخ">${icon('copy')}</button><button class="icon-btn" data-rm="${x.i}" title="حذف">${icon('trash')}</button></div>`).join('') : '<p class="muted" style="margin:0">ماكو نصوص محفوظة.</p>';
    $('#cnt').textContent = `${list.length} / 100`;
  }
  $('#ls').onclick = (e) => {
    const c = e.target.closest('[data-cp]'), r = e.target.closest('[data-rm]');
    if (r) { list.splice(+r.dataset.rm, 1); save(); return draw(); }
    if (c) copyText(list[+c.dataset.cp].t);
  };
  draw();
}
