import { h, icon, dropzone, readImage, canvasOf, toBlob, saveOrShare, download, loadScript, seg, baseName, toast } from '../kit.js';

const kb = (b) => (b > 1048576 ? (b / 1048576).toFixed(2) + ' MB' : Math.round(b / 1024) + ' KB');

export default async function (root) {
  const S = { max: '1600', fmt: 'jpeg', q: 80 };
  let items = []; // {f, img, out}
  root.append(h(`<div class="panel"><div id="dz"></div></div>`));
  const work = h(`<div class="panel col">
    <span class="muted" style="font-size:.85rem">أكبر طول</span><div id="ms"></div>
    <span class="muted" style="font-size:.85rem">الصيغة</span><div id="fs"></div>
    <label class="field" id="qf"><span>الجودة <b id="qv"></b>%</span><input type="range" id="q" min="30" max="100"></label>
    <button class="btn primary" id="run">${icon('bolt')} اضغط الصور</button>
    <div class="list" id="ls"></div>
    <div class="row hidden" id="act"><button class="btn primary" id="sv">${icon('download')} احفظ الكل</button><span class="muted" id="tot"></span></div>
  </div>`);
  root.append(work);
  const $ = (s) => root.querySelector(s);
  $('#dz').append(dropzone({ multiple: true, accept: 'image/*,.heic,.heif', label: 'اختار الصور', hint: 'JPG، PNG، WEBP، HEIC من الآيفون', onFiles: add }));
  $('#ms').append(seg([['0', 'الأصلي'], ['2560', '2560'], ['1600', '1600'], ['1080', '1080'], ['720', '720']], S.max, (v) => (S.max = v)));
  $('#fs').append(seg([['jpeg', 'JPG'], ['webp', 'WEBP'], ['png', 'PNG']], S.fmt, (v) => { S.fmt = v; $('#qf').classList.toggle('hidden', v === 'png'); }));
  $('#q').value = S.q; $('#qv').textContent = S.q; $('#q').oninput = (e) => { S.q = +e.target.value; $('#qv').textContent = S.q; };

  async function add(fs) {
    for (const f of fs) { try { items.push({ f, img: await readImage(f), out: null }); } catch { toast('ما انفتحت: ' + f.name, true); } }
    list();
  }
  function list() {
    $('#ls').innerHTML = items.map((it, i) => `<div class="item"><img src="${it.img.src}" style="width:44px;height:44px;object-fit:cover;border-radius:8px"><div class="grow"><b class="ltr" style="text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${it.f.name}</b><small>${kb(it.f.size)} · ${it.img.naturalWidth}×${it.img.naturalHeight}${it.out ? ` ← <b style="color:var(--ok)">${kb(it.out.size)}</b>` : ''}</small></div><button class="icon-btn" data-rm="${i}">${icon('x')}</button></div>`).join('');
  }
  $('#ls').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { items.splice(+b.dataset.rm, 1); list(); } };
  $('#run').onclick = async () => {
    if (!items.length) return toast('اختار صور أول', true);
    let a = 0, b = 0;
    for (const it of items) {
      const m = +S.max, W = it.img.naturalWidth, H = it.img.naturalHeight, k = m ? Math.min(1, m / Math.max(W, H)) : 1;
      const c = canvasOf(W * k, H * k), x = c.getContext('2d');
      if (S.fmt === 'jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.imageSmoothingQuality = 'high'; x.drawImage(it.img, 0, 0, c.width, c.height);
      const blob = await toBlob(c, 'image/' + S.fmt, S.q / 100);
      it.out = new File([blob], baseName(it.f) + '.' + (blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'), { type: blob.type });
      a += it.f.size; b += blob.size;
    }
    list(); $('#act').classList.remove('hidden');
    $('#tot').textContent = `${kb(a)} ← ${kb(b)} (وفّرت ${Math.max(0, Math.round((1 - b / a) * 100))}%)`;
  };
  $('#sv').onclick = async () => {
    const files = items.filter((i) => i.out).map((i) => i.out); if (!files.length) return;
    if (files.length === 1) return saveOrShare(files[0], files[0].name);
    if (/iphone|ipad|android/i.test(navigator.userAgent) && navigator.canShare?.({ files })) { try { return await navigator.share({ files }); } catch (e) { if (e.name === 'AbortError') return; } }
    await loadScript('vendor/jszip.min.js'); const z = new window.JSZip(); files.forEach((f) => z.file(f.name, f));
    download(await z.generateAsync({ type: 'blob' }), 'صور-مضغوطة.zip');
  };
}
