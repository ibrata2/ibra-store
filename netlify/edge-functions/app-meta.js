// حقن وسوم المعاينة (Open Graph / Twitter) لصفحة التطبيق بالخادم
// حتى عند مشاركة رابط /app/<slug> تظهر معاينة باسم التطبيق ووصفه القصير وأيقونته
export default async (request, context) => {
  const res = await context.next();
  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("text/html")) return res;

  const url = new URL(request.url);
  const slug = decodeURIComponent(url.pathname.replace(/^\/app\//, "").replace(/\/+$/, "").trim());
  if (!slug) return res;

  let app = null;
  try {
    const r = await fetch(`${url.origin}/api/apps/${encodeURIComponent(slug)}`, { headers: { accept: "application/json" } });
    if (r.ok) app = await r.json();
  } catch (_) {}
  if (!app || !app.name) return res;

  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const title = esc(`${app.name} — تحميل | IBRA PROGRAM`);
  const desc = esc((app.tagline || (app.description || "").slice(0, 160) || "").replace(/\s+/g, " ").trim());
  const img = esc(app.cover ? abs(app.cover) : app.icon ? abs(app.icon) : url.origin + "/logo.png");
  const ogUrl = esc(url.origin + "/app/" + encodeURIComponent(slug));
  function abs(u) { return /^https?:\/\//i.test(u) ? u : url.origin + (u.startsWith("/") ? "" : "/") + u; }

  let html = await res.text();
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  const put = (attr, key, val) => {
    const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`, "i");
    if (re.test(html)) html = html.replace(re, `$1${val}$2`);
    else html = html.replace(/<\/head>/i, `<meta ${attr}="${key}" content="${val}">\n</head>`);
  };
  put("name", "description", desc);
  put("property", "og:title", title);
  put("property", "og:description", desc);
  put("property", "og:type", "website");
  put("property", "og:image", img);
  put("property", "og:url", ogUrl);
  put("property", "og:site_name", "IBRA PROGRAM");
  put("name", "twitter:card", "summary_large_image");
  put("name", "twitter:title", title);
  put("name", "twitter:description", desc);
  put("name", "twitter:image", img);

  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.set("cache-control", "public, max-age=0, must-revalidate");
  return new Response(html, { status: res.status, headers });
};

export const config = { path: "/app/*" };
