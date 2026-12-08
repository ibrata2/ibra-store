// خريطة الموقع التلقائية — تضم الصفحات الرئيسية وكل التطبيقات والأخبار
// حتى يكتشفها جوجل ويفهرسها، فتظهر بنتائج البحث
export default async (request) => {
  const url = new URL(request.url);
  const origin = url.origin;
  const now = new Date().toISOString().slice(0, 10);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const d = (s) => (String(s || "").slice(0, 10).match(/^\d{4}-\d{2}-\d{2}$/) ? s.slice(0, 10) : now);
  let apps = [], news = [];
  try { const r = await fetch(`${origin}/api/apps`); if (r.ok) apps = await r.json(); } catch (_) {}
  try { const r = await fetch(`${origin}/api/news`); if (r.ok) { const j = await r.json(); news = Array.isArray(j) ? j : (j.items || j.list || []); } } catch (_) {}
  const U = (loc, lastmod, pri) => `  <url><loc>${esc(loc)}</loc><lastmod>${lastmod}</lastmod><priority>${pri}</priority></url>`;
  const rows = [];
  for (const p of ["/", "/online", "/shortcuts", "/news", "/requests", "/about"]) rows.push(U(origin + p, now, p === "/" ? "1.0" : "0.7"));
  for (const a of apps) if (a && a.slug) rows.push(U(`${origin}/app/${encodeURIComponent(a.slug)}`, d(a.updatedAt || a.createdAt), "0.8"));
  for (const n of news) if (n && n.slug) rows.push(U(`${origin}/news/${encodeURIComponent(n.slug)}`, d(n.createdAt || n.date), "0.6"));
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
};
export const config = { path: "/sitemap.xml" };
