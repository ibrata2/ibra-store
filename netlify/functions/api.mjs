// IBRA STORE — API (Netlify Function v2 + Netlify Blobs)
// كل البيانات محفوظة داخل Netlify نفسه (بدون قاعدة بيانات خارجية)
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import { SEED_SHORTCUTS, REMOVED_SEEDS } from "../lib/shortcuts-seed.mjs";
import { SIGNED_SHORTCUTS } from "../lib/shortcuts-signed.mjs";

export const config = { path: "/api/*" };

/* ---------- التخزين ---------- */
const store = (name) =>
  globalThis.__IBRA_TEST_STORE__
    ? globalThis.__IBRA_TEST_STORE__(name)
    : getStore({ name, consistency: "strong" });

const getJSON = async (s, key, def) => {
  const v = await store(s).get(key, { type: "json" });
  return v ?? def;
};
const setJSON = (s, key, val) => store(s).setJSON(key, val);

/* ---------- أدوات ---------- */
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
  "access-control-allow-headers": "content-type,x-admin-key,x-user-token",
};
const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS, ...extra },
  });
const err = (msg, status = 400) => json({ error: msg }, status);
const uid = (n = 10) => crypto.randomBytes(n).toString("base64url").slice(0, n);
const clean = (s, max = 5000) => String(s ?? "").trim().slice(0, max);
const now = () => new Date().toISOString();

const hashPass = (pass, salt = crypto.randomBytes(16).toString("hex")) =>
  salt + ":" + crypto.scryptSync(pass, salt, 32).toString("hex");
const checkPass = (pass, stored) => {
  const [salt, h] = String(stored).split(":");
  if (!salt || !h) return false;
  const test = crypto.scryptSync(pass, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(test));
};
const safeEq = (a, b) => {
  const A = Buffer.from(String(a)), B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
};

const PLATFORMS = ["windows", "android", "ios", "mac", "linux", "web", "tv"];

const DEFAULT_SETTINGS = {
  siteName: "IBRA STORE",
  siteSubtitle: "برامج وتطبيقات ابراهيم الخزرجي",
  heroTitle: "برامجي وتطبيقاتي بمكان واحد",
  heroText: "حمّل برامجي المجانية لكل الأجهزة — ويندوز، أندرويد، آيفون وغيرها. روابط متعددة لكل برنامج حتى توصله من أي مكان.",
  developerName: "ابراهيم الخزرجي",
  developerBio: "مطوّر برامج وألعاب عراقي، أصمم وأبرمج أدوات عملية بستايل فخم وواجهات عربية سهلة. كل البرامج هنا مجانية ومن تطويري.",
  telegram: "https://t.me/ibraprogram",
  tiktok: "https://www.tiktok.com/@ibraprogram",
  instagram: "",
  facebook: "",
  phone: "",
  notice: "",
  theme: "gold",
  view: "grid",
  layout: "mag",
  // الودجت/الشريط الإعلاني (سلايد شو أو مربع)
  promoOn: "",            // "1" = مفعّل
  promoType: "slide",     // slide | box
  promoSource: "featured",// new | featured | top | custom
  promoSlugs: "",         // slugs مفصولة بفواصل عند custom
  promoPlace: "top",      // top | left | right
  promoInterval: "5",     // ثواني التبديل (سلايد شو)
  promoCount: "6",        // عدد المنشورات
  promoTitle: "",         // عنوان الودجت (اختياري)
};

/* ---------- متجر IBRA ANDROID (شنو يظهر بالتطبيق) ---------- */
const AS_DEFAULT = { autoPublish: false, showOther: true, apps: {}, updatedAt: null };
const loadAS = () => getJSON("data", "androidStore", AS_DEFAULT);
// نفس الشي لمتجر برامج الويندوز IBRA PROGRAM
const loadWS = () => getJSON("data", "windowsStore", AS_DEFAULT);
// ونفسه لمتجر الآيفون IBRA IPHONE
const loadIS = () => getJSON("data", "iphoneStore", AS_DEFAULT);
function normalizeAS(b) {
  const apps = {};
  const src = b && typeof b.apps === "object" && b.apps ? b.apps : {};
  for (const [repo, v] of Object.entries(src).slice(0, 500)) {
    const k = clean(repo, 100);
    if (!k || !v || typeof v !== "object") continue;
    const o = { visible: v.visible !== false, featured: !!v.featured };
    if (Number.isFinite(+v.order)) o.order = Math.max(0, Math.min(9999, Math.round(+v.order)));
    for (const [f, max] of [["name", 80], ["description", 300], ["about", 6000], ["icon", 800], ["category", 60], ["regName", 120]]) {
      const val = clean(v[f], max);
      if (val) o[f] = val;
    }
    if (o.icon && !/^https:\/\//i.test(o.icon)) delete o.icon;
    apps[k] = o;
  }
  return { autoPublish: !!(b && b.autoPublish), showOther: !(b && b.showOther === false), apps, updatedAt: now() };
}

/* ---------- صلاحيات ---------- */
function isAdmin(req) {
  const pass = process.env.ADMIN_PASSWORD || globalThis.__IBRA_TEST_ADMIN__;
  if (!pass) return false;
  const key = req.headers.get("x-admin-key") || "";
  return key && safeEq(key, pass);
}
async function getUser(req) {
  const tok = req.headers.get("x-user-token");
  if (!tok) return null;
  const sess = await getJSON("users", "session:" + tok, null);
  if (!sess) return null;
  const u = await getJSON("users", "user:" + sess.u, null);
  return u ? { username: u.username, name: u.name } : null;
}

/* ---------- البيانات ---------- */
const loadApps = () => getJSON("data", "apps", []);
const saveApps = (a) => setJSON("data", "apps", a);
const loadReqs = () => getJSON("data", "requests", []);
const saveReqs = (r) => setJSON("data", "requests", r);
const loadReports = () => getJSON("data", "reports", []);
const saveReports = (r) => setJSON("data", "reports", r);
const loadStats = () => getJSON("data", "stats", { total: 0, days: {} });
const saveStats = (s) => setJSON("data", "stats", s);
const loadNews = () => getJSON("data", "news", []);
const saveNews = (n) => setJSON("data", "news", n);
function normalizeNews(input, old = {}) {
  return {
    id: old.id || uid(10),
    slug: slugify(input.slug || input.title || old.slug),
    title: clean(input.title, 200),
    excerpt: clean(input.excerpt, 600),
    body: clean(input.body, 30000),
    image: clean(input.image, 800),
    source: clean(input.source, 80),
    sourceUrl: clean(input.sourceUrl, 2000),
    category: clean(input.category, 60) || "عام تقني",
    createdAt: old.createdAt || now(),
    updatedAt: now(),
    published: input.published !== false,
    pinned: !!input.pinned,
    views: old.views || 0,
  };
}
/* ---------- اختصارات الآيفون (Apple Shortcuts) ---------- */
// الاختصارات الجاهزة تنضاف مرة وحدة؛ اللي ينحذف من اللوحة ما يرجع
async function loadSC() {
  const list = await getJSON("data", "shortcuts", []);
  const seen = new Set(await getJSON("data", "scSeen", []));
  const fresh = [...SIGNED_SHORTCUTS, ...SEED_SHORTCUTS].filter((x) => !seen.has(x.id));
  const rm = REMOVED_SEEDS.filter((id) => !seen.has("rm:" + id));
  if (!fresh.length && !rm.length) return list;
  if (rm.length) { for (const id of rm) { const i = list.findIndex((x) => x.id === id); if (i >= 0) list.splice(i, 1); seen.add("rm:" + id); seen.add(id); } }
  const t = Date.now();
  fresh.forEach((x, i) => { list.push({ ...normalizeSC({ ...x, published: true }, { id: x.id, createdAt: new Date(t - i * 1000).toISOString() }) }); seen.add(x.id); });
  await setJSON("data", "shortcuts", list);
  await setJSON("data", "scSeen", [...seen]);
  return list;
}
const saveSC = (v) => setJSON("data", "shortcuts", v);
const icloudId = (u) => (String(u || "").match(/icloud\.com\/shortcuts\/([0-9a-f]{32})/i) || [])[1] || "";
function normalizeSC(input, old = {}) {
  const link = clean(input.link, 400);
  return {
    id: old.id || uid(10),
    slug: slugify(input.slug || input.name || old.slug),
    name: clean(input.name, 80),
    tagline: clean(input.tagline, 200),
    description: clean(input.description, 6000),
    steps: clean(input.steps, 3000),
    category: clean(input.category, 60) || "أدوات",
    color: /^#[0-9a-f]{6}$/i.test(input.color || "") ? input.color : old.color || "#e60012",
    icon: clean(input.icon, 200000),
    emoji: clean(input.emoji, 8),
    link,
    icloudId: icloudId(link),
    requires: clean(input.requires, 120),
    author: clean(input.author, 120),
    authorUrl: /^https?:\/\//.test(input.authorUrl || "") ? clean(input.authorUrl, 400) : "",
    original: clean(input.original, 120),
    run: clean(input.run, 600),
    kind: input.kind === "automation" ? "automation" : "shortcut",
    actions: (Array.isArray(input.actions) ? input.actions : []).slice(0, 40).map((x) => ({ a: clean(x?.a, 80), d: clean(x?.d, 300) })).filter((x) => x.a || x.d),
    keywords: (Array.isArray(input.keywords) ? input.keywords : String(input.keywords || "").split(/[,،]/)).map((k) => clean(k, 40)).filter(Boolean).slice(0, 20),
    published: input.published !== false && (!!icloudId(link) || (Array.isArray(input.actions) && input.actions.length > 0)),
    featured: !!input.featured,
    gets: old.gets || 0,
    check: old.check || null,
    createdAt: old.createdAt || now(),
    updatedAt: now(),
  };
}
// يجيب اسم ولون وأيقونة الاختصار من رابط iCloud
async function icloudMeta(link) {
  const id = icloudId(link);
  if (!id) throw new Error("الرابط لازم يكون مثل https://www.icloud.com/shortcuts/...");
  const r = await fetch(`https://www.icloud.com/shortcuts/api/records/${id}`, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error("ما كدرت أوصل للاختصار — تأكد الرابط صحيح ومشارك");
  const d = await r.json(), f = d.fields || {};
  const name = f.name?.value || "";
  const c = Number(f.icon_color?.value || 0);
  const color = c ? "#" + ((c >>> 8) & 0xffffff).toString(16).padStart(6, "0") : "";
  let icon = "";
  const iu = f.icon?.value?.downloadURL;
  if (iu) {
    try {
      const ir = await fetch(iu.replace("${f}", encodeURIComponent((name || "icon") + ".png")));
      if (ir.ok) { const b = Buffer.from(await ir.arrayBuffer()); if (b.length < 150000) icon = "data:image/png;base64," + b.toString("base64"); }
    } catch {}
  }
  return { name, color, icon, link: `https://www.icloud.com/shortcuts/${id}`, icloudId: id };
}
/* ---------- إعدادات صفحة التطبيقات الأونلاين ---------- */
const loadMini = () => getJSON("data", "miniCfg", { items: {}, custom: [] });
function normalizeMini(b) {
  const items = {};
  for (const [id, v] of Object.entries(b.items || {}).slice(0, 200)) {
    if (!/^[a-z0-9-]{1,40}$/.test(id)) continue;
    const o = {};
    if (v.hidden) o.hidden = true;
    if (clean(v.name, 60)) o.name = clean(v.name, 60);
    if (clean(v.d, 200)) o.d = clean(v.d, 200);
    if (clean(v.e, 8)) o.e = clean(v.e, 8);
    if (/^#[0-9a-f]{6}$/i.test(v.c || "")) o.c = v.c;
    if (clean(v.cat, 20)) o.cat = clean(v.cat, 20);
    if (/^(https?:\/\/|\/)/.test(v.icon || "")) o.icon = clean(v.icon, 500);
    if (Number.isFinite(+v.order)) o.order = +v.order;
    items[id] = o;
  }
  const custom = (Array.isArray(b.custom) ? b.custom : []).slice(0, 100).map((c) => ({
    id: /^x-[a-z0-9]{4,20}$/.test(c.id || "") ? c.id : "x-" + uid(8).toLowerCase(),
    name: clean(c.name, 60), d: clean(c.d, 200), e: clean(c.e, 8) || "🔗",
    icon: /^(https?:\/\/|\/)/.test(c.icon || "") ? clean(c.icon, 500) : "",
    c: /^#[0-9a-f]{6}$/i.test(c.c || "") ? c.c : "#e60012", cat: clean(c.cat, 20) || "life",
    url: /^(https?:\/\/|\/)/.test(c.url || "") ? clean(c.url, 500) : "",
    hidden: !!c.hidden, order: Number.isFinite(+c.order) ? +c.order : undefined,
  })).filter((c) => c.name && c.url);
  return { items, custom, updatedAt: now() };
}
/* ---------- محمّل الفيديو: TikTok عن طريق tikwm، وباقي المواقع عن طريق خوادم cobalt المجتمعية ---------- */
const DL_SITES = [
  ["youtube", /(youtube\.com|youtu\.be)/i, "يوتيوب"], ["tiktok", /tiktok\.com/i, "تيك توك"], ["instagram", /instagram\.com/i, "انستغرام"],
  ["facebook", /(facebook\.com|fb\.watch)/i, "فيسبوك"], ["twitter", /(twitter\.com|x\.com)/i, "إكس"], ["snapchat", /snapchat\.com/i, "سناب شات"],
  ["pinterest", /(pinterest\.|pin\.it)/i, "بنترست"], ["reddit", /reddit\.com/i, "ريديت"], ["vimeo", /vimeo\.com/i, "فيميو"],
  ["soundcloud", /soundcloud\.com/i, "ساوند كلاود"], ["twitch", /twitch\.tv/i, "تويتش"], ["dailymotion", /dailymotion\.com/i, "ديلي موشن"],
  ["bilibili", /bilibili\./i, "بيلي بيلي"], ["tumblr", /tumblr\.com/i, "تمبلر"], ["streamable", /streamable\.com/i, "ستريمبل"], ["vk", /vk\.com/i, "VK"],
];
const dlSite = (u) => DL_SITES.find(([, re]) => re.test(u)) || ["other", null, "رابط"];
const withTimeout = (ms) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; };
async function cobaltInstances() {
  const cache = await getJSON("data", "cobaltInst", null);
  if (cache && Date.now() - cache.at < 6 * 3600e3 && cache.list?.length) return cache.list;
  let list = [];
  try {
    const t = withTimeout(4000);
    const r = await fetch("https://instances.cobalt.best/api/instances.json", { signal: t.signal, headers: { "user-agent": "IBRA-PROGRAM/1.0 (+https://ibraprogram.netlify.app)" } }); t.done();
    const j = await r.json();
    list = (Array.isArray(j) ? j : []).filter((i) => i.online?.api && i.api && parseInt(String(i.version || "0"), 10) >= 10)
      .sort((a, b) => (b.score || 0) - (a.score || 0)).map((i) => `${i.protocol || "https"}://${i.api}`.replace(/\/$/, ""));
  } catch {}
  // خوادم مجربة بدون مفتاح (تشتغل من الخادم) تنحط أول
  list = [...new Set([...(process.env.COBALT_API ? [process.env.COBALT_API.replace(/\/$/, "")] : []), "https://co.otomir23.me", "https://cobaltapi.cjs.nz", ...list])].slice(0, 20);
  if (list.length) await setJSON("data", "cobaltInst", { at: Date.now(), list, bad: {} });
  return list.length ? list : cache?.list || [];
}
async function cobaltRun(url, opts, budgetMs = 8500) {
  const t0 = Date.now(), list = await cobaltInstances(), tried = [];
  for (const base of list) {
    const left = budgetMs - (Date.now() - t0); if (left < 1200) break;
    const t = withTimeout(Math.min(4500, left));
    try {
      const r = await fetch(base + "/", { method: "POST", signal: t.signal, headers: { accept: "application/json", "content-type": "application/json", "user-agent": "IBRA-PROGRAM/1.0" }, body: JSON.stringify({ url, ...opts }) });
      t.done();
      const j = await r.json().catch(() => null);
      if (j && ["tunnel", "redirect", "picker", "local-processing"].includes(j.status)) return { ...j, instance: base };
      tried.push(base.replace(/^https?:\/\//, "") + ":" + (j?.error?.code || r.status));
      // أخطاء الرابط نفسه (مو الخادم) ما تحتاج نجرب خادم ثاني
      if (/link\.(invalid|unsupported)|content\.(video\.(unavailable|private|age)|post\.(unavailable|private))|fetch\.empty/.test(j?.error?.code || "")) return { status: "error", code: j.error.code };
    } catch (e) { t.done(); tried.push(e.name === "AbortError" ? "timeout" : "net"); }
  }
  const known = tried.map((x) => String(x).split(":").pop()).find((c) => /^error\.api\.(youtube|fetch|content)/.test(c));
  return { status: "error", code: known || "no-instance", tried };
}
/* مسار احتياطي ليوتيوب عبر خوادم Piped (لمن cobalt يحجبه يوتيوب) */
const YT_ID = (u) => { const m = String(u).match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ""; };
async function pipedInstances() {
  const cache = await getJSON("data", "pipedInst", null);
  if (cache && Date.now() - cache.at < 6 * 3600e3 && cache.list?.length) return cache.list;
  let list = [];
  try {
    const t = withTimeout(4000);
    const r = await fetch("https://piped-instances.kavin.rocks/", { signal: t.signal, headers: { accept: "application/json", "user-agent": "IBRA-PROGRAM/1.0" } }); t.done();
    const j = await r.json();
    list = (Array.isArray(j) ? j : []).map((i) => String(i.api_url || "").replace(/\/$/, "")).filter(Boolean);
  } catch {}
  list = [...new Set(["https://pipedapi.kavin.rocks", "https://pipedapi.adminforge.de", "https://pipedapi.leptons.xyz", "https://api.piped.yt", ...list])].slice(0, 12);
  if (list.length) await setJSON("data", "pipedInst", { at: Date.now(), list });
  return list.length ? list : (cache?.list || []);
}
async function pipedStreams(id, budgetMs = 9000) {
  const t0 = Date.now(), list = await pipedInstances();
  for (const base of list) {
    const left = budgetMs - (Date.now() - t0); if (left < 1500) break;
    const t = withTimeout(Math.min(5000, left));
    try {
      const r = await fetch(base + "/streams/" + id, { signal: t.signal, headers: { accept: "application/json", "user-agent": "IBRA-PROGRAM/1.0" } }); t.done();
      if (!r.ok) continue;
      const j = await r.json().catch(() => null);
      if (j && !j.error && (j.videoStreams?.length || j.audioStreams?.length)) return { ...j, instance: base };
    } catch { t.done(); }
  }
  return null;
}
function pipedOptions(p) {
  const muxed = (p.videoStreams || []).filter((s) => s.videoOnly === false && s.url);
  const seen = new Set(), vids = [];
  for (const s of muxed) { const hgt = parseInt(s.quality, 10); if (hgt && !seen.has(hgt)) { seen.add(hgt); vids.push({ id: "pv" + hgt, label: hgt + "p", kind: "video", url: s.url, _h: hgt }); } }
  vids.sort((a, b) => b._h - a._h).forEach((v) => delete v._h);
  const aud = (p.audioStreams || []).filter((s) => s.url).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
  const options = [...vids];
  if (aud) options.push({ id: "paudio", label: "الصوت فقط", kind: "audio", url: aud.url });
  return options;
}
/* مصدر ثالث: خوادم Invidious (روابط عبر بروكسي الخادم local=true حتى المتصفح يكدر يحمّل) */
async function invidiousInstances() {
  const cache = await getJSON("data", "invInst", null);
  if (cache && Date.now() - cache.at < 6 * 3600e3 && cache.list?.length) return cache.list;
  let list = [];
  try {
    const t = withTimeout(4000);
    const r = await fetch("https://api.invidious.io/instances.json?sort_by=type,users", { signal: t.signal, headers: { accept: "application/json", "user-agent": "IBRA-PROGRAM/1.0" } }); t.done();
    const j = await r.json();
    list = (Array.isArray(j) ? j : []).filter(([, v]) => v && v.type === "https" && v.api !== false && v.uri).map(([, v]) => String(v.uri).replace(/\/$/, ""));
  } catch {}
  list = [...new Set(["https://yewtu.be", "https://invidious.nerdvpn.de", "https://inv.nadeko.net", "https://invidious.jing.rocks", "https://invidious.f5.si", ...list])].slice(0, 14);
  if (list.length) await setJSON("data", "invInst", { at: Date.now(), list });
  return list.length ? list : (cache?.list || []);
}
async function invidiousVideo(id, budgetMs = 7000) {
  const t0 = Date.now(), list = await invidiousInstances();
  for (const base of list) {
    const left = budgetMs - (Date.now() - t0); if (left < 1500) break;
    const t = withTimeout(Math.min(4500, left));
    try {
      const r = await fetch(base + "/api/v1/videos/" + id + "?fields=title,author,lengthSeconds,videoThumbnails,formatStreams", { signal: t.signal, headers: { accept: "application/json", "user-agent": "IBRA-PROGRAM/1.0" } }); t.done();
      if (!r.ok) continue;
      const j = await r.json().catch(() => null);
      if (j && !j.error && j.formatStreams?.length) return { ...j, instance: base, _id: id };
    } catch { t.done(); }
  }
  return null;
}
function invidiousOptions(p) {
  const base = p.instance, id = p._id, seen = new Set(), vids = [];
  for (const s of (p.formatStreams || [])) {
    const itag = s.itag; if (!itag || seen.has(itag)) continue; seen.add(itag);
    const hgt = parseInt(s.qualityLabel || s.resolution || "", 10) || 0;
    vids.push({ id: "iv" + itag, label: s.qualityLabel || (hgt ? hgt + "p" : "فيديو"), kind: "video", url: `${base}/latest_version?id=${id}&itag=${itag}&local=true`, _h: hgt });
  }
  vids.sort((a, b) => b._h - a._h).forEach((v) => delete v._h);
  return [...vids, { id: "iaudio", label: "الصوت فقط", kind: "audio", url: `${base}/latest_version?id=${id}&itag=140&local=true` }];
}
async function tikwm(url) {
  const t = withTimeout(6000);
  try {
    const r = await fetch("https://www.tikwm.com/api/?hd=1&url=" + encodeURIComponent(url), { signal: t.signal, headers: { "user-agent": "IBRA-PROGRAM/1.0" } }); t.done();
    const j = await r.json(); if (j.code !== 0 || !j.data) return null;
    const d = j.data, abs = (u) => (!u ? "" : /^https?:/.test(u) ? u : "https://www.tikwm.com" + u);
    return { title: d.title || "", thumb: abs(d.cover), duration: d.duration, author: d.author?.nickname || "", images: (d.images || []).map(abs),
      options: [
        d.hdplay && { id: "hd", label: "فيديو HD بدون علامة", kind: "video", size: d.hd_size, url: abs(d.hdplay) },
        d.play && { id: "sd", label: "فيديو عادي بدون علامة", kind: "video", size: d.size, url: abs(d.play) },
        d.wmplay && { id: "wm", label: "فيديو مع العلامة المائية", kind: "video", size: d.wm_size, url: abs(d.wmplay) },
        d.music && { id: "mp3", label: "الصوت MP3", kind: "audio", url: abs(d.music) },
      ].filter(Boolean) };
  } catch { t.done(); return null; }
}
async function oembed(kind, url) {
  const ep = { youtube: "https://www.youtube.com/oembed?format=json&url=", vimeo: "https://vimeo.com/api/oembed.json?url=", soundcloud: "https://soundcloud.com/oembed?format=json&url=" }[kind];
  if (!ep) return null;
  const t = withTimeout(3000);
  try { const r = await fetch(ep + encodeURIComponent(url), { signal: t.signal }); t.done(); if (!r.ok) return null; const j = await r.json(); return { title: j.title || "", thumb: j.thumbnail_url || "", author: j.author_name || "" }; } catch { t.done(); return null; }
}
const DL_ERR = {
  "no-instance": "خوادم التحميل مشغولة هسه — جرّب بعد شوية",
  "error.api.link.invalid": "الرابط مو صحيح", "error.api.link.unsupported": "هذا الموقع غير مدعوم",
  "error.api.content.video.unavailable": "الفيديو غير متوفر أو محذوف", "error.api.content.video.private": "الفيديو خاص",
  "error.api.content.video.age": "الفيديو مقيّد بالعمر", "error.api.content.post.private": "المنشور خاص", "error.api.content.post.unavailable": "المنشور غير متوفر",
  "error.api.fetch.empty": "ماكو فيديو بهذا الرابط، أو الحساب خاص",
  "error.api.youtube.login": "يوتيوب حالياً حاجب خوادم التحميل المجانية — جرّب بعد فترة أو استخدم رابط من موقع ثاني",
  "error.api.fetch.fail": "الموقع ما رد هسه — جرّب بعد شوية",
};

/* ---------- فحص رابط اختصار iCloud ---------- */
async function checkShortcut(x) {
  const out = { at: now(), ok: false };
  if (!x.icloudId) return { ...out, msg: "ماكو رابط iCloud" };
  const t = withTimeout(6000);
  try {
    const r = await fetch(`https://www.icloud.com/shortcuts/api/records/${x.icloudId}`, { signal: t.signal, headers: { accept: "application/json" } }); t.done();
    if (r.status === 404 || r.status === 500) return { ...out, msg: "الرابط محذوف أو منتهي" };
    if (!r.ok) return { ...out, ok: null, msg: "ما كدرت أوصل لـ iCloud هسه" };
    const j = await r.json(), f = j.fields || {};
    const signed = f.signingStatus?.value === "APPROVED";
    return { ...out, ok: signed && !j.deleted, signed, name: f.name?.value || "", modified: j.modified?.timestamp ? new Date(j.modified.timestamp).toISOString() : "", msg: signed ? "شغّال وموقّع من أبل" : "الرابط موجود بس مو موقّع" };
  } catch { t.done(); return { ...out, ok: null, msg: "ما كدرت أوصل لـ iCloud هسه" }; }
}
const publicNews = (n) => { const { ...r } = n; return r; };
const bagdadDay = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10); // تاريخ بغداد
const bagdadHour = () => new Date(Date.now() + 3 * 3600_000).getUTCHours(); // ساعة بغداد 0-23
/* ---------- أقسام الموقع والقوائم (يتحكم بيها المدير) ---------- */
const NAV_PLACES = ["header", "sidebar", "mobile", "footer"];
const DEFAULT_NAV = [
  { id: "home", label: "الرئيسية", icon: "home", path: "/", places: { sidebar: true, mobile: true, footer: true } },
  { id: "software", label: "برامج الحاسبة", icon: "windows", path: "/software", auto: "cats", places: { sidebar: true, mobile: true, footer: true } },
  { id: "games", label: "الألعاب", icon: "gamepad", path: "/games", places: { sidebar: true, mobile: true, footer: true } },
  { id: "news", label: "الأخبار التقنية", icon: "news", path: "/news", places: { sidebar: true, mobile: true, footer: true } },
  { id: "android", label: "تطبيقات Android", icon: "android", path: "/android", places: { sidebar: true, footer: true } },
  { id: "apple", label: "تطبيقات Apple", icon: "ios", path: "/apple", places: { sidebar: true, footer: true } },
  { id: "shortcuts", label: "اختصارات iPhone", icon: "bolt", path: "/shortcuts", places: { sidebar: true, footer: true } },
  { id: "shortcuts-ready", parent: "shortcuts", label: "جاهزة للتثبيت", icon: "check", path: "/shortcuts", places: { sidebar: true } },
  { id: "shortcuts-manual", parent: "shortcuts", label: "اختصارات يدوية", icon: "edit", path: "/shortcuts/manual", places: { sidebar: true } },
  { id: "university", label: "التطبيق الجامعي", icon: "cap", path: "/university", places: { sidebar: true, footer: true } },
  { id: "webapps", label: "التطبيقات المصغرة", icon: "puzzle", path: "/web-apps", places: { sidebar: true, footer: true } },
  { id: "request", label: "طلب برنامج", icon: "chat", path: "/request", places: { sidebar: true, footer: true } },
  { id: "about", label: "عن الموقع", icon: "info", path: "/about", places: { sidebar: true, footer: true } },
  { id: "contact", label: "اتصل بنا", icon: "mail", path: "/contact", places: { sidebar: true, footer: true } },
].map((x) => ({ parent: "", auto: "", hidden: false, builtin: true, ...x }));
const navId = (s) => clean(s, 40).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff-]+/g, "-").replace(/^-+|-+$/g, "");
function normalizeNav(items) {
  if (!Array.isArray(items)) return DEFAULT_NAV;
  const seen = new Set(), out = [];
  for (const raw of items.slice(0, 80)) {
    if (!raw || typeof raw !== "object") continue;
    const id = navId(raw.id || raw.label) || "sec-" + Math.random().toString(36).slice(2, 7);
    if (seen.has(id)) continue; seen.add(id);
    const def = DEFAULT_NAV.find((d) => d.id === id);
    let path = clean(raw.path, 300) || def?.path || "/";
    // روابط داخلية تبدأ بـ / أو روابط خارجية https فقط (بدون javascript: وغيرها)
    if (!/^\/(?!\/)/.test(path) && !/^https:\/\//i.test(path)) path = def?.path || "/";
    const places = {}; for (const k of NAV_PLACES) places[k] = !!raw.places?.[k];
    out.push({ id, label: clean(raw.label, 40) || def?.label || id, icon: clean(raw.icon, 40) || def?.icon || "folder", path,
      parent: navId(raw.parent || ""), auto: raw.auto === "cats" ? "cats" : "", hidden: !!raw.hidden, builtin: !!def, places });
  }
  // أي قسم أساسي ناقص يرجع (مخفي ما ينحذف)
  for (const d of DEFAULT_NAV) if (!seen.has(d.id)) out.push({ ...d });
  // الأب لازم يكون موجود ومو هو نفسه فرعي
  const ids = new Set(out.map((x) => x.id));
  for (const x of out) if (x.parent && (!ids.has(x.parent) || x.parent === x.id || out.find((y) => y.id === x.parent)?.parent)) x.parent = "";
  return out;
}
const loadNav = async () => normalizeNav(await getJSON("data", "nav", null) || DEFAULT_NAV);

const loadSettings = async () => ({ ...DEFAULT_SETTINGS, ...(await getJSON("data", "settings", {})) });

/* ---------- إعدادات الأخبار التلقائية (يتحكم بيها المستخدم من اللوحة) ---------- */
const DEFAULT_FEEDS = [
  { url: "https://www.theverge.com/rss/index.xml", lang: "en", source: "The Verge", category: "عام تقني", enabled: true },
  { url: "https://techcrunch.com/feed/", lang: "en", source: "TechCrunch", category: "عام تقني", enabled: true },
  { url: "https://www.engadget.com/rss.xml", lang: "en", source: "Engadget", category: "الحواسيب والأجهزة", enabled: true },
  { url: "https://feeds.arstechnica.com/arstechnica/technology-lab", lang: "en", source: "Ars Technica", category: "عام تقني", enabled: true },
  { url: "https://aitnews.com/feed/", lang: "ar", source: "البوابة العربية للأخبار التقنية", category: "عام تقني", enabled: true },
  { url: "https://www.tech-wd.com/wd/feed/", lang: "ar", source: "عالم التقنية", category: "عام تقني", enabled: true },
];
const DEFAULT_NA = {
  enabled: true,        // تشغيل النشر التلقائي
  perRun: 2,            // كم خبر بكل دفعة
  intervalHours: 6,     // الفاصل بالساعات بين دفعة ودفعة
  autoPublish: true,    // true=ينشر فوراً | false=يخزن كمسودة مخفية للمراجعة
  startHour: 8,         // بداية نافذة النشر (ساعة بغداد)
  endHour: 23,          // نهاية نافذة النشر (ساعة بغداد)
  perFeed: 3,           // أقصى عدد يُسحب من كل مصدر
  feeds: DEFAULT_FEEDS,
  lastRunAt: null,
};
const loadNA = async () => {
  const saved = await getJSON("data", "newsAuto", null);
  const na = { ...DEFAULT_NA, ...(saved || {}) };
  if (!Array.isArray(na.feeds) || !na.feeds.length) na.feeds = DEFAULT_FEEDS;
  return na;
};
const saveNA = (na) => setJSON("data", "newsAuto", na);
function normalizeNA(input, old = {}) {
  const num = (v, d, lo, hi) => { const n = Math.round(+v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const feeds = (Array.isArray(input.feeds) ? input.feeds : old.feeds || DEFAULT_FEEDS)
    .map((f) => ({
      url: clean(f.url, 400),
      lang: f.lang === "en" ? "en" : "ar",
      source: clean(f.source, 80) || "مصدر",
      category: clean(f.category, 60) || "عام تقني",
      enabled: f.enabled !== false,
    }))
    .filter((f) => /^https?:\/\//.test(f.url))
    .slice(0, 30);
  return {
    enabled: input.enabled !== false,
    perRun: num(input.perRun, old.perRun ?? 2, 1, 20),
    intervalHours: num(input.intervalHours, old.intervalHours ?? 6, 1, 168),
    autoPublish: input.autoPublish !== false,
    startHour: num(input.startHour, old.startHour ?? 8, 0, 23),
    endHour: num(input.endHour, old.endHour ?? 23, 0, 23),
    perFeed: num(input.perFeed, old.perFeed ?? 3, 1, 10),
    feeds: feeds.length ? feeds : DEFAULT_FEEDS,
    lastRunAt: old.lastRunAt ?? null,
    force: old.force ?? null, // طلب جلب فوري (count) — يُضبط من run-now فقط
  };
}

const slugify = (s) =>
  clean(s, 80).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || uid(6);

/* ---------- جلب تطبيق جديد من GitHub (استيراد كامل) ---------- */
const GH_API = (token) => ({ authorization: token ? "Bearer " + token : undefined, accept: "application/vnd.github+json", "user-agent": "ibra-store" });
async function ghJSON(url, token) {
  try { const r = await fetch(url, { headers: GH_API(token) }); if (!r.ok) return null; return await r.json(); } catch { return null; }
}
async function fetchBytes(u) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 7000);
  try { const r = await fetch(u, { headers: { "user-agent": "ibra-store" }, signal: c.signal }); clearTimeout(t); if (!r.ok) return null; return { buf: Buffer.from(await r.arrayBuffer()), ct: (r.headers.get("content-type") || "").split(";")[0].trim() }; }
  catch { clearTimeout(t); return null; }
}
async function storeImageFrom(u) {
  const r = await fetchBytes(u); if (!r) return "";
  let type = r.ct;
  if (!/^image\//.test(type)) {
    const ext = (u.split("?")[0].match(/\.(png|jpe?g|webp|gif|svg)$/i) || [])[1]; if (!ext) return "";
    const e = ext.toLowerCase(); type = "image/" + (e === "jpg" ? "jpeg" : e === "svg" ? "svg+xml" : e);
  }
  if (r.buf.length > 5 * 1024 * 1024 || r.buf.length < 200) return "";
  const key = uid(14);
  await store("media").set(key, r.buf, { metadata: { type, name: "github", at: now() } });
  return "/api/media/" + key;
}
function readmeImages(md, repo, branch) {
  const urls = []; let m;
  const re1 = /!\[[^\]]*\]\(([^)\s]+)/g; while ((m = re1.exec(md))) urls.push(m[1]);
  const re2 = /<img[^>]+src=["']([^"']+)["']/gi; while ((m = re2.exec(md))) urls.push(m[1]);
  return [...new Set(urls)]
    .map((u) => /^https?:\/\//.test(u) ? u : `https://raw.githubusercontent.com/${repo}/${branch}/${u.replace(/^\.?\//, "")}`)
    .filter((u) => !/shields\.io|badge|\/badges?\/|\.svg(\?|#|$)/i.test(u));
}
// إزالة وسوم HTML وفك الرموز
const stripHtml = (s) => String(s || "")
  .replace(/<\/?[a-z][^>]*>/gi, " ")                // كل وسوم HTML
  .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#3[49];/g, "'")
  .replace(/[ \t]{2,}/g, " ").replace(/ +\n/g, "\n").trim();
// تحويل Markdown لنص عربي نظيف يعرضه الموقع (يحافظ على نقاط -)
function mdToText(md) {
  return String(md || "")
    .replace(/```[\s\S]*?```/g, "")                 // بلوكات كود
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")           // صور
    .replace(/<\/?[a-z][^>]*>/gi, " ")              // كل وسوم HTML (p, h1, div, br, b…)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")        // روابط → النص فقط
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")             // عناوين #
    .replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*>\s?/gm, "")                       // اقتباس
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
// أول جملة وصف حقيقية من README (نتخطى الكود والشارات والعناوين)
function readmeTagline(md, skip) {
  const lines = mdToText(md).split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  for (const l of lines) {
    if (l.length < 20) continue;                                          // نتخطى العناوين القصيرة
    if (skip && l === skip) continue;                                     // نتخطى سطر العنوان نفسه
    if (/^[-•*#>|=!]/.test(l)) continue;                                  // قوائم/شارات
    if (/[{}<>`]|=>|::|\/\/|\bfunction\b|\bconst\b|\breturn\b|\bimport\b|https?:\/\//.test(l)) continue; // كود/روابط
    const letters = (l.match(/[\p{L}]/gu) || []).length;
    if (letters < l.length * 0.5) continue;                               // أغلبه رموز
    let s = l;
    if (s.length > 140) { const cut = s.slice(0, 140); const b = Math.max(cut.lastIndexOf("—"), cut.lastIndexOf("،"), cut.lastIndexOf(".")); s = (b > 60 ? cut.slice(0, b) : cut).trim(); }
    return s.slice(0, 200);
  }
  return "";
}
// العنوان من README: markdown # أو وسم <h1>
function readmeTitle(md) {
  let m = String(md || "").match(/^\s{0,3}#\s+(.+)/m); if (m) return m[1].trim();
  m = String(md || "").match(/<h1[^>]*>([\s\S]*?)<\/h1>/i); return m ? stripHtml(m[1]) : "";
}
// مميزات من قسم "## المميزات" (نقاط -)
function readmeFeatures(md) {
  const m = String(md || "").match(/##+\s*(?:المميزات|المزايا|Features)[^\n]*\n([\s\S]*?)(?:\n##\s|\n#\s|$)/i);
  if (!m) return [];
  return m[1].split("\n").map((l) => l.match(/^\s*[-•*]\s+(.*)/)).filter(Boolean)
    .map((x) => mdToText(x[1]).replace(/^([^:：]{1,40})[:：]\s*/, "$1: ").slice(0, 200)).filter(Boolean).slice(0, 30);
}
// أحدث إصدار حتى لو كان «تجريبي» (prerelease) — لأن /releases/latest يتجاهل الإصدارات التجريبية ويرجع 404
async function ghLatestRelease(repo, token) {
  const r = await ghJSON(`https://api.github.com/repos/${repo}/releases/latest`, token);
  if (r && r.tag_name) return r;
  const list = await ghJSON(`https://api.github.com/repos/${repo}/releases?per_page=10`, token);
  return Array.isArray(list) ? (list.find((x) => x && !x.draft) || null) : null;
}
// ملف بيانات المتجر داخل مستودع التطبيق (.ibra/store.json) — هو المصدر الأول للاسم والشرح الكامل والمميزات والصور
const STORE_META_PATHS = [".ibra/store.json", "store/store.json", "store.json"];
async function ghStoreMeta(repo, branch) {
  for (const b of [...new Set([branch, "main", "master"])]) {
    for (const p of STORE_META_PATHS) {
      const r = await fetchBytes(`https://raw.githubusercontent.com/${repo}/${b}/${p}`);
      if (!r) continue;
      try {
        const raw = r.buf.toString("utf8").replace(/^\uFEFF/, "");
        const meta = JSON.parse(raw);
        if (meta && typeof meta === "object" && !Array.isArray(meta))
          return { meta, branch: b, hash: crypto.createHash("sha256").update(raw).digest("hex") };
      } catch { /* JSON غلط — نكمل بالـ README */ }
    }
  }
  return null;
}
const metaList = (v, n, max) => (Array.isArray(v) ? v : String(v || "").split(/\n|[,،]/)).map((x) => clean(x, n)).filter(Boolean).slice(0, max);
// الحقول النصية من store.json (الموجودة فقط)
function metaFields(meta) {
  const o = {};
  if (meta.name) o.name = clean(meta.name, 120);
  if (meta.tagline) o.tagline = clean(meta.tagline, 200);
  const d = Array.isArray(meta.description) ? meta.description.join("\n") : meta.description;
  if (d) o.description = clean(d, 20000);
  if (meta.features) o.features = metaList(meta.features, 200, 40);
  if (meta.categories) o.categories = metaList(meta.categories, 60, 8);
  if (meta.keywords) o.keywords = metaList(meta.keywords, 50, 40);
  for (const [k, n] of [["language", 60], ["requirements", 600], ["video", 1000], ["size", 40]]) if (meta[k]) o[k] = clean(meta[k], n);
  if (["stable", "recommended", "new", "beta", "issues"].includes(meta.status)) o.status = meta.status;
  if (meta.platformNotes && typeof meta.platformNotes === "object") {
    o.platformNotes = {};
    for (const p of PLATFORMS) if (meta.platformNotes[p]) o.platformNotes[p] = clean(meta.platformNotes[p], 400);
  }
  if (meta.editions && typeof meta.editions === "object") {
    o.editions = {};
    for (const ed of ["mobile", "desktop"]) {
      const e = meta.editions[ed]; if (!e || typeof e !== "object") continue;
      const oe = {};
      if (e.tagline) oe.tagline = clean(e.tagline, 200);
      const ed2 = Array.isArray(e.description) ? e.description.join("\n") : e.description;
      if (ed2) oe.description = clean(ed2, 6000);
      if (e.usage) oe.usage = metaList(e.usage, 200, 12);
      if (Array.isArray(e.screenshots)) oe.screenshots = e.screenshots.map((s) => clean(s, 600)).filter(Boolean).slice(0, 12);
      if (Object.keys(oe).length) o.editions[ed] = oe;
    }
    if (!Object.keys(o.editions).length) delete o.editions;
  }
  return o;
}
// صور store.json (أيقونة، غلاف، لقطات) — تنجلب بالتوازي حتى ما يطوّل السيرفر
async function metaImages(meta, repo, branch) {
  const raw = (p) => /^https?:\/\//.test(p) ? p : `https://raw.githubusercontent.com/${repo}/${branch}/${String(p).replace(/^\.?\//, "")}`;
  const shotsIn = (Array.isArray(meta.screenshots) ? meta.screenshots : []).filter((x) => typeof x === "string").slice(0, 20);
  const [icon, cover, ...shots] = await Promise.all([
    typeof meta.icon === "string" && meta.icon ? storeImageFrom(raw(meta.icon)) : "",
    typeof meta.cover === "string" && meta.cover ? storeImageFrom(raw(meta.cover)) : "",
    ...shotsIn.map((p) => storeImageFrom(raw(p))),
  ]);
  return { icon, cover, screenshots: shots.filter(Boolean) };
}

function guessAppCat(text) {
  const t = (text || "").toLowerCase();
  if (/(game|لعبة|العاب|ألعاب|platformer|rpg)/.test(t)) return "الألعاب";
  if (/(download|downloader|idm|تحميل|محمل)/.test(t)) return "الإنترنت والتحميل";
  if (/(vpn|proxy|في بي ان|بروكسي|حجب)/.test(t)) return "الأمن والحماية";
  if (/(player|مشغل|media|ميديا|video|audio|موسيقى)/.test(t)) return "برامج الوسائط";
  if (/(convert|محول|محوّل|converter|pdf)/.test(t)) return "المحوّلات والأدوات";
  if (/(browser|متصفح|chrome|chromium)/.test(t)) return "المتصفحات";
  if (/(tv|تلفزيون|iptv|قنوات)/.test(t)) return "تطبيقات التلفزيون";
  if (/(clean|صيانة|optimizer|منظف|system)/.test(t)) return "أدوات النظام";
  return "";
}

function normalizeApp(input, old = {}) {
  const platforms = {};
  for (const p of PLATFORMS) {
    const list = Array.isArray(input.platforms?.[p]) ? input.platforms[p] : [];
    const links = list
      .map((l) => ({
        id: clean(l.id, 20) || uid(8),
        host: clean(l.host, 40),
        label: clean(l.label, 60),
        variant: clean(l.variant, 60),   // نوع الملف: النسخة التنصيبية / المحمولة / أندرويد arm64…
        url: clean(l.url, 2000),
        note: clean(l.note, 200),
      }))
      .filter((l) => /^https?:\/\//i.test(l.url));
    if (links.length) platforms[p] = links;
  }
  const oldClicks = old.clicks || {};
  const platformNotes = {};
  for (const p of PLATFORMS) {
    const n = clean(input.platformNotes?.[p], 400);
    if (n && platforms[p]) platformNotes[p] = n;
  }
  let categories = Array.isArray(input.categories) ? input.categories : (input.category ? [input.category] : []);
  categories = [...new Set(categories.map((c) => clean(c, 60)).filter(Boolean))].slice(0, 8);
  // إصدارات لكل نوع جهاز: موبايل / حاسبة — شرح وسكرينات واستخدام منفصل (يرجع للمشترك إذا فارغ)
  const editions = {};
  for (const ed of ["mobile", "desktop"]) {
    const e = (input.editions && input.editions[ed]) || {};
    const o = {
      tagline: stripHtml(clean(e.tagline, 200)),
      description: stripHtml(clean(e.description, 6000)),
      usage: (Array.isArray(e.usage) ? e.usage : String(e.usage || "").split(/\n+/)).map((u) => stripHtml(clean(u, 200))).filter(Boolean).slice(0, 12),
      screenshots: (Array.isArray(e.screenshots) ? e.screenshots : []).map((s) => clean(s, 600)).filter(Boolean).slice(0, 12),
    };
    if (o.tagline || o.description || o.usage.length || o.screenshots.length) editions[ed] = o;
  }
  return {
    id: old.id || uid(10),
    slug: slugify(input.slug || input.name || old.slug),
    name: stripHtml(clean(input.name, 120)),
    tagline: stripHtml(clean(input.tagline, 200)),
    description: stripHtml(clean(input.description, 20000)),
    features: (Array.isArray(input.features) ? input.features : []).map((f) => clean(f, 200)).filter(Boolean).slice(0, 40),
    category: categories[0] || "",
    categories,
    version: clean(input.version, 40),
    status: ["stable", "recommended", "new", "beta", "issues"].includes(input.status) ? input.status : "",
    github: clean(input.github, 120).replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/+$/, ""),
    versions: (Array.isArray(input.versions) ? input.versions : (Array.isArray(old.versions) ? old.versions : []))
      .map((v) => ({ version: clean(v.version, 40), date: clean(v.date, 40) || now(), changelog: clean(v.changelog, 6000), ...(v.platforms && typeof v.platforms === "object" ? { platforms: v.platforms } : {}) }))
      .filter((v) => v.version)
      .slice(0, 100),
    size: clean(input.size, 40),
    language: clean(input.language, 60),
    requirements: clean(input.requirements, 600),
    changelog: clean(input.changelog, 6000),
    icon: clean(input.icon, 600),
    cover: clean(input.cover, 600),
    screenshots: (Array.isArray(input.screenshots) ? input.screenshots : []).map((s) => clean(s, 600)).filter(Boolean).slice(0, 30),
    video: clean(input.video, 1000),
    keywords: (Array.isArray(input.keywords) ? input.keywords : String(input.keywords || "").split(/[,،\n]/))
      .map((k) => clean(k, 50).replace(/^#/, ""))
      .filter(Boolean)
      .slice(0, 40),
    platforms,
    platformNotes,
    editions,
    featured: !!input.featured,
    published: input.published !== false,
    createdAt: old.createdAt || now(),
    updatedAt: now(),
    downloads: old.downloads || 0,
    views: old.views || 0,
    ratingSum: old.ratingSum || 0,
    ratingCount: old.ratingCount || 0,
    clicks: oldClicks,
    ...(old.iconHash ? { iconHash: old.iconHash } : {}),
    ...(old.metaHash ? { metaHash: old.metaHash } : {}),
  };
}

const publicApp = (a) => {
  const { clicks, mirrorLog, ratingSum, ratingCount, iconHash, metaHash, ...rest } = a;
  // تنظيف أي HTML تسرّب من استيراد قديم حتى ينعرض نظيف
  rest.name = stripHtml(rest.name);
  rest.tagline = stripHtml(rest.tagline);
  rest.description = stripHtml(rest.description);
  if (Array.isArray(rest.features)) rest.features = rest.features.map(stripHtml).filter(Boolean);
  return { ...rest, rating: { avg: ratingCount ? +(ratingSum / ratingCount).toFixed(1) : 0, count: ratingCount || 0 } };
};
const loadRaters = () => getJSON("data", "raters", {});
const saveRaters = (r) => setJSON("data", "raters", r);

/* ---------- التعليقات على منشورات البرامج ---------- */
const loadComments = (appId) => getJSON("comments", "app:" + appId, []);
const saveComments = (appId, list) => setJSON("comments", "app:" + appId, list);
const BAD_WORDS = /\b(fuck|shit|porn)\b/i; // التعليقات الثانية يراجعها المدير من اللوحة
const publicComment = (c, viewer, raters) => ({
  id: c.id, author: c.author, registered: !!c.username, text: c.text, stars: (raters && raters[c.viewer]) || c.stars || 0,
  createdAt: c.createdAt, editedAt: c.editedAt || "", reply: c.reply || "", replyAt: c.replyAt || "", pinned: !!c.pinned,
  likes: (c.likes || []).length, liked: !!(viewer && (c.likes || []).includes(viewer)), mine: !!(viewer && c.viewer === viewer),
});
/* ---------- الطلبات (طلبات التطبيقات) ---------- */
const publicReq = (r, viewer, appsById) => ({
  id: r.id,
  title: r.title,
  details: r.details,
  platform: r.platform,
  author: r.author,
  registered: !!r.username,
  status: r.status,
  reply: r.reply,
  votes: r.votes?.length || 0,
  voted: viewer ? (r.votes || []).includes(viewer) : false,
  createdAt: r.createdAt,
  mine: viewer && r.username ? r.username === viewer.replace(/^u:/, "") : false,
  app: r.appId && appsById && appsById[r.appId]
    ? { slug: appsById[r.appId].slug, name: appsById[r.appId].name, icon: appsById[r.appId].icon || "" }
    : null,
});

/* ---------- الراوتر ---------- */
export default async (req, context) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api/, "").replace(/\/+$/, "") || "/";
  const m = req.method;
  if (m === "OPTIONS") return new Response(null, { status: 204, headers: CORS }); // preflight للتضمين الخارجي
  let body = {};
  if (m === "POST" || m === "PUT" || m === "PATCH") {
    try { body = await req.json(); } catch { body = {}; }
  }
  const ip = (context?.ip || req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "0").split(",")[0].trim();

  try {
    /* ===== عام ===== */
    if (path === "/settings" && m === "GET") return json({ ...(await loadSettings()), nav: await loadNav() });

    // تسجيل زيارة (مرة لكل جلسة من المتصفح)
    if (path === "/visit" && m === "POST") {
      const st = await loadStats();
      const d = bagdadDay();
      st.total = (st.total || 0) + 1;
      st.days = st.days || {};
      st.days[d] = (st.days[d] || 0) + 1;
      // تنظيف: نحتفظ بآخر ~400 يوم
      const keys = Object.keys(st.days).sort();
      if (keys.length > 400) for (const k of keys.slice(0, keys.length - 400)) delete st.days[k];
      await saveStats(st);
      return json({ ok: true });
    }

    if (path === "/apps" && m === "GET") {
      const apps = (await loadApps()).filter((a) => a.published).map(publicApp);
      apps.sort((a, b) => (b.featured - a.featured) || b.updatedAt.localeCompare(a.updatedAt));
      return json(apps);
    }

    let mm;

    if (path === "/mini-config" && m === "GET") return json(await loadMini());
    // تطبيق IBRA ANDROID يقرا من هنا شنو يعرض (قراءة فقط)
    if (path === "/android-store" && m === "GET") return json(await loadAS(), 200, { "cache-control": "public, max-age=60" });
    // برنامج IBRA PROGRAM للويندوز يقرا من هنا (قراءة فقط)
    if (path === "/windows-store" && m === "GET") return json(await loadWS(), 200, { "cache-control": "public, max-age=60" });
    if (path === "/iphone-store" && m === "GET") return json(await loadIS(), 200, { "cache-control": "public, max-age=60" });

    /* ===== تحميل أونلاين: استخراج رابط مباشر عبر محرّك cobalt ===== */
    if (path === "/dl" && m === "POST") {
      const target = clean(body.url, 2000);
      if (!/^https?:\/\//i.test(target)) return json({ error: "رابط غير صالح" }, 400);
      const instances = [process.env.COBALT_API, "https://cobalt-api.kwiatekmiki.com", "https://dwnld.nichind.dev", "https://capi.oak.li", "https://co.otomir23.me"]
        .filter(Boolean).map((s) => s.replace(/\/+$/, ""));
      const payload = JSON.stringify({ url: target, videoQuality: /^(144|240|360|480|720|1080|1440|2160|max)$/.test(body.quality || "") ? body.quality : "720", downloadMode: body.audio ? "audio" : "auto", filenameStyle: "basic" });
      for (const base of instances) {
        try {
          const r = await fetch(base + "/", { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: payload, signal: AbortSignal.timeout(12000) });
          const d = await r.json().catch(() => null);
          if (!d || d.status === "error") continue;
          if ((d.status === "tunnel" || d.status === "redirect" || d.status === "stream") && d.url) return json({ ok: 1, url: d.url, filename: clean(d.filename, 200) });
          if (d.status === "picker" && Array.isArray(d.picker) && d.picker.length) return json({ ok: 1, picker: d.picker.filter((x) => x && x.url).slice(0, 25).map((x) => ({ url: x.url, type: clean(x.type, 20) })), filename: clean(d.filename, 200) });
        } catch (e) { /* جرّب المحرّك التالي */ }
      }
      return json({ error: "no-service" }, 502);
    }
    /* ===== محمّل الفيديو ===== */
    if (path === "/dl/probe" && m === "POST") {
      const url = clean(body.url, 600); if (!/^https?:\/\//i.test(url)) return err("حط رابط صحيح");
      const [kind, , label] = dlSite(url);
      if (kind === "tiktok") { const t = await tikwm(url); if (t) return json({ kind, label, ...t, ok: true, via: "tikwm" }); }
      const meta = (await oembed(kind, url)) || {};
      /* يوتيوب: جرّب cobalt + Piped + Invidious بنفس اللحظة، وخذ أول واحد ينجح */
      if (kind === "youtube") {
        const id = YT_ID(url);
        const [cob, pip, inv] = await Promise.all([
          cobaltRun(url, { videoQuality: "720", downloadMode: "auto", youtubeVideoCodec: "h264" }, 7000).catch(() => ({ status: "error" })),
          id ? pipedStreams(id, 7000).catch(() => null) : Promise.resolve(null),
          id ? invidiousVideo(id, 7000).catch(() => null) : Promise.resolve(null),
        ]);
        if (cob && cob.status !== "error") {
          const Q = ["2160", "1440", "1080", "720", "480", "360", "240", "144"];
          const options = cob.status === "picker"
            ? cob.picker.map((p, i) => ({ id: "p" + i, label: (p.type === "photo" ? "صورة " : "فيديو ") + (i + 1), kind: p.type === "photo" ? "photo" : "video", url: p.url, thumb: p.thumb || "" }))
            : Q.map((q) => ({ id: q, label: q + "p" + (q === "2160" ? " (4K)" : q === "1440" ? " (2K)" : ""), kind: "video", q }));
          if (cob.status !== "picker" || cob.audio) options.push({ id: "mp3", label: "الصوت فقط MP3", kind: "audio", q: "mp3" });
          return json({ kind, label, ...meta, ok: true, options, filename: cob.filename || "", via: "cobalt" });
        }
        if (pip) { const options = pipedOptions(pip); if (options.length) return json({ kind, label, title: pip.title || meta.title || "", thumb: pip.thumbnailUrl || meta.thumb || "", author: pip.uploader || meta.author || "", duration: pip.duration || 0, ok: true, options, via: "piped" }); }
        if (inv) { const options = invidiousOptions(inv); if (options.length) return json({ kind, label, title: inv.title || meta.title || "", thumb: (inv.videoThumbnails && inv.videoThumbnails[0] && inv.videoThumbnails[0].url) || meta.thumb || "", author: inv.author || meta.author || "", duration: inv.lengthSeconds || 0, ok: true, options, via: "invidious" }); }
        return json({ kind, label, ...meta, ok: false, msg: "كل خوادم يوتيوب مشغولة أو محجوبة هسه — جرّب بعد دقائق، وأغلب الأحيان تنجح بالمحاولة الثانية" });
      }
      const test = await cobaltRun(url, { videoQuality: "720", downloadMode: "auto", youtubeVideoCodec: "h264" }, 8000);
      if (test.status === "error")
        return json({ kind, label, ...meta, ok: false, msg: DL_ERR[test.code] || DL_ERR["error.api." + test.code] || "ما كدرت أجيب هذا الرابط", code: test.code, tried: test.tried });
      const Q = kind === "youtube" ? ["2160", "1440", "1080", "720", "480", "360", "240", "144"] : ["max", "1080", "720", "480"];
      const options = test.status === "picker"
        ? test.picker.map((p, i) => ({ id: "p" + i, label: (p.type === "photo" ? "صورة " : "فيديو ") + (i + 1), kind: p.type === "photo" ? "photo" : "video", url: p.url, thumb: p.thumb || "" }))
        : Q.map((q) => ({ id: q, label: q === "max" ? "أعلى جودة متوفرة" : q + "p" + (q === "2160" ? " (4K)" : q === "1440" ? " (2K)" : ""), kind: "video", q }));
      if (test.status !== "picker" || test.audio) options.push({ id: "mp3", label: "الصوت فقط MP3", kind: "audio", q: "mp3" });
      return json({ kind, label, ...meta, ok: true, options, filename: test.filename || "" });
    }
    if (path === "/dl/get" && m === "POST") {
      const url = clean(body.url, 600), q = clean(body.q, 10); if (!/^https?:\/\//i.test(url)) return err("حط رابط صحيح");
      const audio = q === "mp3", h = parseInt(q, 10);
      const opts = audio ? { downloadMode: "audio", audioFormat: "mp3", audioBitrate: "320" } : { downloadMode: "auto", videoQuality: q === "max" || !h ? "max" : String(h), youtubeVideoCodec: h > 1080 || q === "max" ? "vp9" : "h264" };
      const r = await cobaltRun(url, { ...opts, filenameStyle: "pretty" });
      if (r.status === "error") return json({ ok: false, msg: DL_ERR[r.code] || DL_ERR["error.api." + r.code] || "ما كدرت أحمّل هذا الرابط" });
      if (r.status === "picker") return json({ ok: true, picker: r.picker.map((p) => ({ url: p.url, type: p.type, thumb: p.thumb || "" })) });
      return json({ ok: true, url: r.url, filename: r.filename || "" });
    }
    /* فحص نسخة الاختصار (رابط iCloud شغال وموقّع؟) */
    if ((mm = path.match(/^\/shortcuts\/([^/]+)\/check$/)) && (m === "POST" || m === "GET")) {
      const list = await loadSC(); const x = list.find((y) => y.id === mm[1] && y.published);
      if (!x) return err("الاختصار غير موجود", 404);
      if (x.check && Date.now() - Date.parse(x.check.at) < 10 * 60e3) return json(x.check);
      x.check = await checkShortcut(x); await saveSC(list); return json(x.check);
    }

    /* ===== اختصارات الآيفون ===== */
    if (path === "/shortcuts" && m === "GET") {
      const list = (await loadSC()).filter((x) => x.published);
      list.sort((a, b) => (b.featured - a.featured) || b.createdAt.localeCompare(a.createdAt));
      return json(list);
    }
    if ((mm = path.match(/^\/shortcuts\/([^/]+)\/get$/)) && m === "POST") {
      const list = await loadSC();
      const x = list.find((y) => y.id === mm[1] && y.published);
      if (!x) return err("الاختصار غير موجود", 404);
      if (!x.link) return err("هذا الاختصار يتسوّى يدوياً — شوف الخطوات بالصفحة");
      x.gets = (x.gets || 0) + 1;
      await saveSC(list);
      return json({ link: x.link, gets: x.gets });
    }

    /* ===== الأخبار التقنية ===== */
    if (path === "/news" && m === "GET") {
      let list = (await loadNews()).filter((n) => n.published);
      const cat = url.searchParams.get("category");
      const q = (url.searchParams.get("q") || "").toLowerCase();
      if (cat && cat !== "all") list = list.filter((n) => n.category === cat);
      if (q) list = list.filter((n) => [n.title, n.excerpt, n.body, n.category].join(" ").toLowerCase().includes(q));
      list.sort((a, b) => (b.pinned - a.pinned) || b.createdAt.localeCompare(a.createdAt));
      const lim = Math.min(+url.searchParams.get("limit") || 200, 200);
      return json(list.slice(0, lim).map(publicNews));
    }
    if ((mm = path.match(/^\/news\/([^/]+)$/)) && m === "GET") {
      const key = decodeURIComponent(mm[1]);
      const news = await loadNews();
      const n = news.find((x) => (x.slug === key || x.id === key) && x.published);
      if (!n) return err("الخبر غير موجود", 404);
      if (url.searchParams.get("view") === "1") { n.views = (n.views || 0) + 1; await saveNews(news); }
      return json(publicNews(n));
    }
    if ((mm = path.match(/^\/apps\/([^/]+)$/)) && m === "GET") {
      const key = decodeURIComponent(mm[1]);
      const apps = await loadApps();
      const a = apps.find((x) => (x.slug === key || x.id === key) && x.published);
      if (!a) return err("التطبيق غير موجود", 404);
      if (url.searchParams.get("view") === "1") {
        a.views = (a.views || 0) + 1;
        await saveApps(apps);
      }
      const u0 = await getUser(req);
      const viewer0 = u0 ? "u:" + u0.username : "ip:" + crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      const raters0 = await loadRaters();
      const out = publicApp(a);
      out.rating.mine = raters0[a.id]?.[viewer0] || 0;
      return json(out);
    }

    // التعليقات
    if ((mm = path.match(/^\/apps\/([^/]+)\/comments$/)) && (m === "GET" || m === "POST")) {
      const apps = await loadApps();
      const a = apps.find((x) => (x.id === mm[1] || x.slug === decodeURIComponent(mm[1])) && x.published);
      if (!a) return err("التطبيق غير موجود", 404);
      const u = await getUser(req);
      const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      const viewer = u ? "u:" + u.username : "ip:" + ipHash;
      const raters = (await loadRaters())[a.id] || {};
      let list = await loadComments(a.id);
      if (m === "GET") {
        const vis = list.filter((c) => !c.hidden).sort((x, y) => (y.pinned - x.pinned) || y.createdAt.localeCompare(x.createdAt));
        return json({ count: vis.length, items: vis.map((c) => publicComment(c, viewer, raters)) });
      }
      if (body.website) return json({ ok: true }); // فخ السبام
      const text = clean(body.text, 1500).replace(/\n{3,}/g, "\n\n");
      if (text.length < 2) return err("اكتب تعليقك أول");
      const recent = list.filter((c) => c.ipHash === ipHash && Date.now() - Date.parse(c.createdAt) < 30_000);
      if (recent.length) return err("انتظر شوية قبل تعليق ثاني", 429);
      if (list.filter((c) => c.ipHash === ipHash && Date.now() - Date.parse(c.createdAt) < 86_400_000).length >= 10) return err("وصلت الحد اليومي للتعليقات على هذا البرنامج", 429);
      const stars = Math.round(+body.stars || 0);
      const c = {
        id: uid(10), author: u ? u.name : (clean(body.name, 40) || "زائر"), username: u ? u.username : null, viewer, ipHash,
        text, stars: stars >= 1 && stars <= 5 ? stars : 0, likes: [], reply: "", hidden: BAD_WORDS.test(text), flagged: BAD_WORDS.test(text), createdAt: now(),
      };
      // التقييم ويه التعليق ينحسب بتقييم البرنامج (نفس نظام النجوم)
      if (c.stars) {
        const all = await loadRaters(); const byApp = (all[a.id] = all[a.id] || {}); const prev = byApp[viewer] || 0;
        a.ratingSum = (a.ratingSum || 0) + c.stars - prev; if (!prev) a.ratingCount = (a.ratingCount || 0) + 1;
        byApp[viewer] = c.stars; raters[viewer] = c.stars; await saveRaters(all);
      }
      list.push(c); await saveComments(a.id, list);
      a.commentsCount = list.filter((x) => !x.hidden).length; await saveApps(apps);
      return json({ ...publicComment(c, viewer, raters), pending: c.hidden, rating: { avg: a.ratingCount ? +(a.ratingSum / a.ratingCount).toFixed(1) : 0, count: a.ratingCount || 0, mine: raters[viewer] || 0 } });
    }
    if ((mm = path.match(/^\/apps\/([^/]+)\/comments\/([^/]+)(\/like)?$/)) && (m === "DELETE" || m === "PUT" || (m === "POST" && mm[3]))) {
      const apps = await loadApps();
      const a = apps.find((x) => x.id === mm[1] && x.published); if (!a) return err("غير موجود", 404);
      const u = await getUser(req);
      const viewer = u ? "u:" + u.username : "ip:" + crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      const list = await loadComments(a.id); const c = list.find((x) => x.id === mm[2]); if (!c || c.hidden) return err("التعليق غير موجود", 404);
      if (mm[3]) { c.likes = c.likes || []; const i = c.likes.indexOf(viewer); if (i >= 0) c.likes.splice(i, 1); else c.likes.push(viewer); await saveComments(a.id, list); return json({ likes: c.likes.length, liked: i < 0 }); }
      if (c.viewer !== viewer) return err("ما تكدر تعدّل تعليق غيرك", 403);
      if (m === "DELETE") { list.splice(list.indexOf(c), 1); await saveComments(a.id, list); a.commentsCount = list.filter((x) => !x.hidden).length; await saveApps(apps); return json({ ok: true }); }
      const text = clean(body.text, 1500); if (text.length < 2) return err("اكتب تعليقك أول");
      c.text = text; c.editedAt = now(); if (BAD_WORDS.test(text)) c.hidden = c.flagged = true;
      await saveComments(a.id, list); return json(publicComment(c, viewer, (await loadRaters())[a.id] || {}));
    }

    // تقييم بالنجوم
    if ((mm = path.match(/^\/apps\/([^/]+)\/rate$/)) && m === "POST") {
      const stars = Math.round(+body.stars);
      if (!(stars >= 1 && stars <= 5)) return err("تقييم غير صحيح");
      const apps = await loadApps();
      const a = apps.find((x) => x.id === mm[1] && x.published);
      if (!a) return err("غير موجود", 404);
      const u = await getUser(req);
      const viewer = u ? "u:" + u.username : "ip:" + crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      const raters = await loadRaters();
      const byApp = (raters[a.id] = raters[a.id] || {});
      const prev = byApp[viewer] || 0;
      a.ratingSum = (a.ratingSum || 0) + stars - prev;
      if (!prev) a.ratingCount = (a.ratingCount || 0) + 1;
      byApp[viewer] = stars;
      await saveRaters(raters);
      await saveApps(apps);
      return json({ avg: a.ratingCount ? +(a.ratingSum / a.ratingCount).toFixed(1) : 0, count: a.ratingCount || 0, mine: stars });
    }

    // عدّاد التحميل + تحويل للرابط
    if ((mm = path.match(/^\/go\/([^/]+)\/([^/]+)$/)) && m === "GET") {
      const apps = await loadApps();
      const a = apps.find((x) => x.id === mm[1]);
      if (!a) return err("غير موجود", 404);
      let link = null;
      for (const p of Object.keys(a.platforms || {})) {
        const f = a.platforms[p].find((l) => l.id === mm[2]);
        if (f) { link = f; break; }
      }
      // ابحث أيضاً بروابط النسخ القديمة حتى تبقى قابلة للتحميل
      if (!link) for (const v of (a.versions || [])) {
        for (const p of Object.keys(v.platforms || {})) {
          const f = (v.platforms[p] || []).find((l) => l.id === mm[2]);
          if (f) { link = f; break; }
        }
        if (link) break;
      }
      if (!link) return err("الرابط غير موجود", 404);
      a.downloads = (a.downloads || 0) + 1;
      a.clicks = a.clicks || {};
      a.clicks[link.id] = (a.clicks[link.id] || 0) + 1;
      await saveApps(apps);
      return new Response(null, { status: 302, headers: { location: link.url, "cache-control": "no-store" } });
    }

    // الصور المرفوعة
    if ((mm = path.match(/^\/media\/([A-Za-z0-9_-]+)$/)) && m === "GET") {
      const res = await store("media").getWithMetadata(mm[1], { type: "arrayBuffer" });
      if (!res) return err("غير موجود", 404);
      return new Response(res.data, {
        headers: {
          "content-type": res.metadata?.type || "image/webp",
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
    }

    /* ===== المستخدمين (اختياري) ===== */
    if (path === "/register" && m === "POST") {
      const username = clean(body.username, 30).toLowerCase();
      const name = clean(body.name, 50);
      const pass = String(body.password || "");
      if (!/^[a-z0-9_.]{3,30}$/.test(username)) return err("اسم المستخدم لازم يكون إنكليزي (3 أحرف أو أكثر) بدون مسافات");
      if (name.length < 2) return err("اكتب اسمك");
      if (pass.length < 6) return err("كلمة السر لازم 6 أحرف أو أكثر");
      if (await getJSON("users", "user:" + username, null)) return err("اسم المستخدم محجوز، اختار غيره");
      await setJSON("users", "user:" + username, { username, name, pass: hashPass(pass), createdAt: now() });
      const token = uid(32);
      await setJSON("users", "session:" + token, { u: username, t: now() });
      return json({ token, user: { username, name } });
    }
    if (path === "/login" && m === "POST") {
      const username = clean(body.username, 30).toLowerCase();
      const u = await getJSON("users", "user:" + username, null);
      if (!u || !checkPass(String(body.password || ""), u.pass)) return err("اسم المستخدم أو كلمة السر غلط", 401);
      const token = uid(32);
      await setJSON("users", "session:" + token, { u: username, t: now() });
      return json({ token, user: { username, name: u.name } });
    }
    if (path === "/me" && m === "GET") {
      const u = await getUser(req);
      return u ? json({ user: u }) : err("غير مسجل", 401);
    }
    if (path === "/logout" && m === "POST") {
      const tok = req.headers.get("x-user-token");
      if (tok) await store("users").delete("session:" + tok);
      return json({ ok: true });
    }

    /* ===== طلبات التطبيقات ===== */
    if (path === "/requests" && m === "GET") {
      const u = await getUser(req);
      const viewer = u ? "u:" + u.username : "ip:" + crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      const reqs = (await loadReqs()).filter((r) => !r.hidden);
      reqs.sort((a, b) => (b.votes?.length || 0) - (a.votes?.length || 0) || b.createdAt.localeCompare(a.createdAt));
      const appsById = Object.fromEntries((await loadApps()).filter((a) => a.published).map((a) => [a.id, a]));
      return json(reqs.map((r) => publicReq(r, viewer, appsById)));
    }
    if (path === "/requests" && m === "POST") {
      if (body.website) return json({ ok: true }); // فخ للسبام
      const u = await getUser(req);
      const title = clean(body.title, 120);
      const details = clean(body.details, 3000);
      if (title.length < 3) return err("اكتب عنوان الطلب");
      const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      const reqs = await loadReqs();
      const recent = reqs.filter((r) => r.ipHash === ipHash && Date.now() - Date.parse(r.createdAt) < 60_000);
      if (recent.length >= 3) return err("انتظر دقيقة قبل إرسال طلب جديد", 429);
      const r = {
        id: uid(10),
        title,
        details,
        platform: clean(body.platform, 30),
        author: u ? u.name : clean(body.name, 50) || "زائر",
        username: u ? u.username : null,
        contact: clean(body.contact, 120),
        status: "new",
        reply: "",
        votes: [u ? "u:" + u.username : "ip:" + ipHash],
        ipHash,
        createdAt: now(),
      };
      reqs.push(r);
      await saveReqs(reqs);
      return json(publicReq(r, r.votes[0]));
    }
    if ((mm = path.match(/^\/requests\/([^/]+)\/vote$/)) && m === "POST") {
      const u = await getUser(req);
      const viewer = u ? "u:" + u.username : "ip:" + crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      const reqs = await loadReqs();
      const r = reqs.find((x) => x.id === mm[1]);
      if (!r) return err("غير موجود", 404);
      r.votes = r.votes || [];
      const i = r.votes.indexOf(viewer);
      if (i >= 0) r.votes.splice(i, 1); else r.votes.push(viewer);
      await saveReqs(reqs);
      return json(publicReq(r, viewer));
    }

    /* ===== الإبلاغ عن رابط معطّل ===== */
    if (path === "/report" && m === "POST") {
      const apps = await loadApps();
      const a = apps.find((x) => x.id === body.appId && x.published);
      if (!a) return err("التطبيق غير موجود", 404);
      let link = null, plat = "";
      for (const p of Object.keys(a.platforms || {})) {
        const f = (a.platforms[p] || []).find((l) => l.id === body.linkId);
        if (f) { link = f; plat = p; break; }
      }
      if (!link) return err("الرابط غير موجود", 404);
      const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);
      const reports = await loadReports();
      // منع التكرار: نفس الشخص لنفس الرابط خلال ساعة
      const dup = reports.find((r) => r.linkId === body.linkId && r.ipHash === ipHash && Date.now() - Date.parse(r.at) < 3600_000);
      if (dup) return json({ ok: true, already: true });
      // حد ضد السبام
      const recent = reports.filter((r) => r.ipHash === ipHash && Date.now() - Date.parse(r.at) < 60_000);
      if (recent.length >= 6) return err("انتظر دقيقة", 429);
      reports.unshift({
        id: uid(10), appId: a.id, appName: a.name, appSlug: a.slug,
        platform: plat, linkId: link.id, host: link.host, label: link.label || "", url: link.url,
        note: clean(body.note, 300), ipHash, at: now(), status: "open",
      });
      await saveReports(reports.slice(0, 500));
      return json({ ok: true });
    }

    /* ===== الإدارة ===== */
    if (path.startsWith("/admin")) {
      // حماية من التخمين: 5 محاولات غلط = قفل 15 دقيقة لنفس الـ IP
      const lockKey = "lock:" + crypto.createHash("sha256").update(ip).digest("hex").slice(0, 20);
      const lock = await getJSON("security", lockKey, { fails: 0, until: 0 });
      if (lock.until > Date.now()) {
        const mins = Math.ceil((lock.until - Date.now()) / 60000);
        return err(`محاولات كثيرة غلط — انقفل الدخول ${mins} دقيقة`, 429);
      }
      if (!isAdmin(req)) {
        lock.fails = (lock.fails || 0) + 1;
        if (lock.fails >= 5) { lock.until = Date.now() + 15 * 60_000; lock.fails = 0; }
        await setJSON("security", lockKey, lock);
        return err("كلمة سر الإدارة غلط", 401);
      }
      if (lock.fails) await store("security").delete(lockKey);

      if (path === "/admin/check") return json({ ok: true });

      /* ===== متجر IBRA ANDROID ===== */
      if (path === "/admin/android-store" && m === "GET") return json(await loadAS());
      if (path === "/admin/windows-store" && m === "GET") return json(await loadWS());
      if (path === "/admin/iphone-store" && m === "GET") return json(await loadIS());
      if (path === "/admin/iphone-store" && m === "PUT") {
        const v = normalizeAS(body);
        await setJSON("data", "iphoneStore", v);
        return json(v);
      }
      if (path === "/admin/windows-store" && m === "PUT") {
        const v = normalizeAS(body);
        await setJSON("data", "windowsStore", v);
        return json(v);
      }
      if (path === "/admin/android-store" && m === "PUT") {
        const v = normalizeAS(body);
        await setJSON("data", "androidStore", v);
        return json(v);
      }

      /* ===== إدارة الأخبار ===== */
      if (path === "/admin/news" && m === "GET") return json(await loadNews());
      if (path === "/admin/news" && m === "POST") {
        if (!clean(body.title)) return err("اكتب عنوان الخبر");
        const news = await loadNews();
        const n = normalizeNews(body);
        while (news.some((x) => x.slug === n.slug)) n.slug += "-" + uid(3).toLowerCase();
        news.unshift(n);
        await saveNews(news);
        return json(n);
      }
      // استقبال أخبار مجلوبة تلقائياً (من workflow) — قبل مطابقة :id
      if (path === "/admin/news/ingest" && m === "POST") {
        const news = await loadNews();
        const seen = new Set(news.map((n) => n.sourceUrl).filter(Boolean));
        const seenT = new Set(news.map((n) => (n.title || "").trim()));
        let added = 0;
        for (const it of (Array.isArray(body.items) ? body.items : []).slice(0, 40)) {
          const su = clean(it.sourceUrl, 2000);
          if (!clean(it.title) || (su && seen.has(su)) || seenT.has(clean(it.title, 200))) continue;
          const n = normalizeNews({ ...it, published: body.autoPublish !== false });
          while (news.some((x) => x.slug === n.slug)) n.slug += "-" + uid(3).toLowerCase();
          news.unshift(n); seen.add(su); seenT.add(n.title); added++;
        }
        await saveNews(news.slice(0, 400));
        return json({ ok: true, added });
      }

      /* ===== إعدادات الأخبار التلقائية (تحكم كامل من اللوحة) ===== */
      if (path === "/admin/news/auto" && m === "GET") return json(await loadNA());
      if (path === "/admin/news/auto" && m === "PUT") {
        const cur = await loadNA();
        const next = normalizeNA(body, cur);
        await saveNA(next);
        return json(next);
      }
      // تشغيل فوري: جلب عدد مختار من الأخبار الآن (يعوّض أخبار الصبح/الأيام الفايتة)
      if (path === "/admin/news/run-now" && m === "POST") {
        const count = Math.min(30, Math.max(1, Math.round(+body.count || 5)));
        const na = await loadNA();
        na.force = { count };
        await saveNA(na);
        const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPO;
        if (!token || !repo)
          return json({ ok: true, dispatched: false, count, note: "تم ضبط الطلب. راح يُنفّذ بأقرب تشغيل تلقائي (كل ساعة)، أو شغّل workflow «news» يدوياً من GitHub الآن." });
        const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/news.yml/dispatches`, {
          method: "POST",
          headers: { authorization: "Bearer " + token, accept: "application/vnd.github+json", "user-agent": "ibra-store", "content-type": "application/json" },
          body: JSON.stringify({ ref: process.env.GITHUB_BRANCH || "main" }),
        });
        if (r.status !== 204) return err("GitHub رفض الطلب: " + r.status + " " + (await r.text()).slice(0, 200), 502);
        return json({ ok: true, dispatched: true, count, actions: `https://github.com/${repo}/actions/workflows/news.yml` });
      }

      // خطة التشغيل: يسألها الـ workflow كل ساعة ليقرر هل ينشر الآن وكم
      if (path === "/admin/news/plan" && m === "GET") {
        const na = await loadNA();
        // طلب فوري له الأولوية: يتجاوز الفاصل والنافذة والإيقاف
        if (na.force && na.force.count > 0) {
          const count = Math.min(30, na.force.count);
          na.force = null; na.lastRunAt = now();
          await saveNA(na);
          return json({ run: true, count, perFeed: Math.min(20, Math.max(na.perFeed, count)), autoPublish: na.autoPublish, feeds: na.feeds.filter((f) => f.enabled), forced: true });
        }
        if (!na.enabled) return json({ run: false, reason: "النشر التلقائي موقوف" });
        const h = bagdadHour();
        const inWindow = na.startHour <= na.endHour
          ? (h >= na.startHour && h < na.endHour)
          : (h >= na.startHour || h < na.endHour);
        if (!inWindow) return json({ run: false, reason: "خارج نافذة النشر" });
        const elapsed = na.lastRunAt ? Date.now() - new Date(na.lastRunAt).getTime() : Infinity;
        if (elapsed < na.intervalHours * 3600_000 - 300_000) return json({ run: false, reason: "لم يحن موعد الدفعة التالية" });
        na.lastRunAt = now(); // نحجز الموعد حتى لا تتكرر الدفعة
        await saveNA(na);
        return json({
          run: true,
          count: na.perRun,
          perFeed: na.perFeed,
          autoPublish: na.autoPublish,
          feeds: na.feeds.filter((f) => f.enabled),
        });
      }
      // تعديل/حذف خبر — بعد ingest حتى لا تبتلع "ingest"
      if ((mm = path.match(/^\/admin\/news\/([^/]+)$/))) {
        const news = await loadNews();
        const i = news.findIndex((n) => n.id === mm[1]);
        if (i < 0) return err("الخبر غير موجود", 404);
        if (m === "PUT") {
          const n = normalizeNews(body, news[i]);
          if (n.slug !== news[i].slug) while (news.some((x, j) => j !== i && x.slug === n.slug)) n.slug += "-" + uid(3).toLowerCase();
          news[i] = n;
          await saveNews(news);
          return json(n);
        }
        if (m === "DELETE") {
          news.splice(i, 1);
          await saveNews(news);
          return json({ ok: true });
        }
      }

      if (path === "/admin/mini-config" && m === "GET") return json(await loadMini());
      if (path === "/admin/mini-config" && m === "PUT") { const v = normalizeMini(body); await setJSON("data", "miniCfg", v); return json(v); }
      /* ===== إدارة اختصارات الآيفون ===== */
      if (path === "/admin/shortcuts/check-all" && m === "POST") {
        const list = await loadSC(); const off = Math.max(0, +body.offset || 0);
        const part = list.filter((x) => x.icloudId).slice(off, off + 8);
        await Promise.all(part.map(async (x) => { x.check = await checkShortcut(x); }));
        await saveSC(list);
        const total = list.filter((x) => x.icloudId).length;
        return json({ done: off + part.length, total, bad: list.filter((x) => x.check && x.check.ok === false).map((x) => x.name) });
      }

      if (path === "/admin/shortcuts" && m === "GET") return json(await loadSC());
      if (path === "/admin/shortcuts/icloud" && m === "POST") {
        try { return json(await icloudMeta(body.url)); } catch (e) { return err(e.message); }
      }
      // لصق روابط كثيرة مرة وحدة: كل سطر «رابط» أو «الاسم | رابط» — يطابق بالاسم ويحط الرابط
      if (path === "/admin/shortcuts/bulk" && m === "POST") {
        const norm = (t) => String(t || "").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
        const list = await loadSC();
        const out = [];
        for (const line of String(body.text || "").split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 120)) {
          const id = icloudId(line);
          if (!id) { out.push({ line, ok: false, msg: "ماكو رابط iCloud بهذا السطر" }); continue; }
          const link = `https://www.icloud.com/shortcuts/${id}`;
          let name = line.includes("|") ? line.split("|")[0].trim() : "";
          let meta = null;
          try { meta = await icloudMeta(link); } catch {}
          if (!name) name = meta?.name || "";
          const x = list.find((y) => norm(y.name) === norm(name) && name) || list.find((y) => y.icloudId === id);
          if (x) {
            x.link = link; x.icloudId = id; x.published = true; x.updatedAt = now();
            if (meta?.icon && !x.icon) x.icon = meta.icon;
            out.push({ line, ok: true, msg: "انحط الرابط على «" + x.name + "»" });
          } else if (name) {
            const n = normalizeSC({ name, link, color: meta?.color || "#e60012", icon: meta?.icon || "", category: "أدوات" });
            while (list.some((y) => y.slug === n.slug)) n.slug += "-" + uid(3).toLowerCase();
            list.unshift(n);
            out.push({ line, ok: true, msg: "انضاف اختصار جديد «" + name + "» — كمّل وصفه من التعديل" });
          } else out.push({ line, ok: false, msg: "ما عرفت اسم الاختصار — اكتبه هيج: الاسم | الرابط" });
        }
        await saveSC(list);
        return json({ results: out });
      }
      // يجيب أيقونات الاختصارات من iCloud على دفعات (كل طلب 6)
      if (path === "/admin/shortcuts/icons" && m === "POST") {
        const list = await loadSC();
        const todo = list.filter((x) => x.icloudId && !x.icon && !x.iconTried).slice(0, 6);
        await Promise.all(todo.map(async (x) => { x.iconTried = true; try { const r = await icloudMeta(x.link); if (r.icon) x.icon = r.icon; } catch {} }));
        await saveSC(list);
        return json({ done: todo.length, left: list.filter((x) => x.icloudId && !x.icon && !x.iconTried).length });
      }
      if (path === "/admin/shortcuts" && m === "POST") {
        if (!clean(body.name)) return err("اكتب اسم الاختصار");
        if (!icloudId(body.link) && !(Array.isArray(body.actions) && body.actions.length)) return err("حط رابط iCloud للاختصار أو خطوات صنعه");
        const list = await loadSC();
        const x = normalizeSC(body);
        while (list.some((y) => y.slug === x.slug)) x.slug += "-" + uid(3).toLowerCase();
        list.unshift(x);
        await saveSC(list);
        return json(x);
      }
      if ((mm = path.match(/^\/admin\/shortcuts\/([^/]+)$/))) {
        const list = await loadSC();
        const i = list.findIndex((y) => y.id === mm[1]);
        if (i < 0) return err("الاختصار غير موجود", 404);
        if (m === "PUT") {
          const x = normalizeSC(body, list[i]);
          if (x.slug !== list[i].slug) while (list.some((y, j) => j !== i && y.slug === x.slug)) x.slug += "-" + uid(3).toLowerCase();
          list[i] = x; await saveSC(list); return json(x);
        }
        if (m === "DELETE") { list.splice(i, 1); await saveSC(list); return json({ ok: true }); }
      }

      if (path === "/admin/apps" && m === "GET") return json(await loadApps());

      if (path === "/admin/apps" && m === "POST") {
        const apps = await loadApps();
        if (!clean(body.name)) return err("اكتب اسم التطبيق");
        const a = normalizeApp(body);
        while (apps.some((x) => x.slug === a.slug)) a.slug += "-" + uid(3).toLowerCase();
        apps.push(a);
        await saveApps(apps);
        return json(a);
      }
      if ((mm = path.match(/^\/admin\/apps\/([^/]+)$/))) {
        const apps = await loadApps();
        const i = apps.findIndex((x) => x.id === mm[1]);
        if (i < 0) return err("غير موجود", 404);
        if (m === "PUT") {
          if (!clean(body.name)) return err("اكتب اسم التطبيق");
          const prev = apps[i];
          const a = normalizeApp(body, prev);
          // سجل النسخ: إذا تغيّر رقم النسخة يدوياً، ادفع القديمة للسجل مع روابطها
          if (a.version && prev.version && a.version !== prev.version && !(a.versions || []).some((v) => v.version === prev.version)) {
            a.versions = [{ version: prev.version, date: prev.updatedAt || now(), changelog: prev.changelog || "", platforms: prev.platforms || {} }, ...(a.versions || [])].slice(0, 100);
          }
          while (apps.some((x, j) => j !== i && x.slug === a.slug)) a.slug += "-" + uid(3).toLowerCase();
          apps[i] = a;
          await saveApps(apps);
          return json(a);
        }
        if (m === "DELETE") {
          apps.splice(i, 1);
          await saveApps(apps);
          return json({ ok: true });
        }
      }

      // إضافة روابط لتطبيق (يستخدمها نظام الرفع التلقائي من GitHub)
      if ((mm = path.match(/^\/admin\/apps\/([^/]+)\/links$/)) && m === "POST") {
        const apps = await loadApps();
        const a = apps.find((x) => x.id === mm[1]);
        if (!a) return err("غير موجود", 404);
        const p = PLATFORMS.includes(body.platform) ? body.platform : "windows";
        const incoming = (Array.isArray(body.links) ? body.links : [])
          .map((l) => ({ id: uid(8), host: clean(l.host, 40), label: clean(l.label, 60), variant: clean(l.variant, 60), url: clean(l.url, 2000), note: clean(l.note, 200) }))
          .filter((l) => /^https?:\/\//i.test(l.url));
        a.platforms = a.platforms || {};
        a.platforms[p] = a.platforms[p] || [];
        for (const l of incoming) {
          const same = a.platforms[p].findIndex((x) => x.host === l.host);
          if (same >= 0 && body.replace !== false) a.platforms[p][same] = { ...l, id: a.platforms[p][same].id };
          else a.platforms[p].push(l);
        }
        if (body.size) a.size = clean(body.size, 40);
        a.mirrorLog = [{ at: now(), platform: p, ok: incoming.length, errors: clean(body.errors, 1000) }, ...(a.mirrorLog || [])].slice(0, 10);
        a.updatedAt = now();
        await saveApps(apps);
        return json({ ok: true, added: incoming.length });
      }

      // تحديث تلقائي: جلب آخر إصدار من GitHub ورفعه على المواقع وتحديث النسخة والتحديثات
      if ((mm = path.match(/^\/admin\/apps\/([^/]+)\/github-update$/)) && m === "POST") {
        const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPO;
        if (!token || !repo) return err("لازم تضيف GITHUB_TOKEN و GITHUB_REPO بإعدادات Netlify (شوف ملف الشرح)");
        const apps = await loadApps();
        const a = apps.find((x) => x.id === mm[1]);
        if (!a) return err("احفظ التطبيق أولاً");
        if (!a.github) return err("اكتب اسم مستودع GitHub للتطبيق أولاً (مثال: ibrata2/ibra-lens)");
        const hosts = (Array.isArray(body.hosts) && body.hosts.length ? body.hosts : ["gofile", "buzzheavier"]).filter((h) => ["gdrive", "gofile", "catbox", "pixeldrain", "buzzheavier"].includes(h));
        if (!hosts.length) return err("اختار موقع رفع واحد على الأقل");
        const site = clean(body.siteUrl, 300) || url.origin;
        const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/github-update.yml/dispatches`, {
          method: "POST",
          headers: { authorization: "Bearer " + token, accept: "application/vnd.github+json", "user-agent": "ibra-store", "content-type": "application/json" },
          body: JSON.stringify({ ref: process.env.GITHUB_BRANCH || "main", inputs: { app_id: a.id, source_repo: a.github, hosts: hosts.join(","), site_url: site } }),
        });
        if (r.status !== 204) return err("GitHub رفض الطلب: " + r.status + " " + (await r.text()).slice(0, 300), 502);
        return json({ ok: true, actions: `https://github.com/${repo}/actions/workflows/github-update.yml` });
      }

      // استقبال نتيجة التحديث من الـ workflow: رقم النسخة + التحديثات + الروابط لكل منصة
      if ((mm = path.match(/^\/admin\/apps\/([^/]+)\/github-apply$/)) && m === "POST") {
        const apps = await loadApps();
        const a = apps.find((x) => x.id === mm[1]);
        if (!a) return err("غير موجود", 404);
        const newVer = clean(body.version, 40), newLog = clean(body.changelog, 6000);
        if (newVer && newVer !== a.version) {
          if (a.version && !(a.versions || []).some((v) => v.version === a.version))
            a.versions = [{ version: a.version, date: a.updatedAt || now(), changelog: a.changelog || "", platforms: JSON.parse(JSON.stringify(a.platforms || {})) }, ...(a.versions || [])].slice(0, 100);
          a.version = newVer;
        }
        if (newLog) a.changelog = newLog;
        const plats = body.platforms && typeof body.platforms === "object" ? body.platforms : {};
        a.platforms = a.platforms || {};
        for (const p of Object.keys(plats)) {
          if (!PLATFORMS.includes(p)) continue;
          const incoming = (Array.isArray(plats[p]) ? plats[p] : [])
            .map((l) => ({ id: uid(8), host: clean(l.host, 40), label: clean(l.label, 60), variant: clean(l.variant, 60), url: clean(l.url, 2000), note: clean(l.note, 200) }))
            .filter((l) => /^https?:\/\//i.test(l.url));
          if (incoming.length) a.platforms[p] = incoming; // روابط جديدة تستبدل القديمة لنفس المنصة
        }
        if (body.size) a.size = clean(body.size, 40);

        // مزامنة تفاصيل التطبيق من المستودع (أيقونة إذا تغيّرت، صور، وصف، مميزات، كلمات) — اختيارية ولا توقف التحديث
        let synced = { icon: false, shots: 0, text: false, meta: false };
        if (a.github && /^[^/]+\/[^/]+$/.test(a.github)) {
          try {
            const token = process.env.GITHUB_TOKEN, repo = a.github;
            const info = await ghJSON(`https://api.github.com/repos/${repo}`, token);
            if (info) {
              const branch = info.default_branch || "main";
              let readmeMd = "";
              const rd = await ghJSON(`https://api.github.com/repos/${repo}/readme`, token);
              if (rd && rd.content) readmeMd = Buffer.from(rd.content, "base64").toString("utf8");
              if (!readmeMd) for (const b of [branch, "main", "master"]) { const r = await fetchBytes(`https://raw.githubusercontent.com/${repo}/${b}/README.md`); if (r) { readmeMd = r.buf.toString("utf8"); break; } }

              // store.json بالمستودع: إذا تغيّر محتواه نطبّقه كامل (اسم، شرح كامل، مميزات، أقسام، صور…)
              const sm = await ghStoreMeta(repo, branch);
              // «ما الجديد» من store.json (أنظف من نص الإصدار التقني) — ينطبق كل تحديث
              if (sm && sm.meta.changelog) { const cl = Array.isArray(sm.meta.changelog) ? sm.meta.changelog.join("\n") : sm.meta.changelog; if (clean(cl)) a.changelog = clean(cl, 6000); }
              if (sm && sm.hash !== a.metaHash) {
                Object.assign(a, metaFields(sm.meta));
                if (Array.isArray(a.categories) && a.categories.length) a.category = a.categories[0];
                const im = await metaImages(sm.meta, repo, sm.branch);
                if (im.icon) { a.icon = im.icon; synced.icon = true; }
                if (im.screenshots.length) { a.screenshots = im.screenshots; synced.shots = im.screenshots.length; }
                if (im.cover) a.cover = im.cover; else if (im.screenshots.length && !a.cover) a.cover = im.screenshots[0];
                // سكرينات الإصدارات (موبايل/حاسبة): حمّل روابطها وخزّنها بالموقع
                if (a.editions && typeof a.editions === "object") {
                  for (const ed of ["mobile", "desktop"]) {
                    const e = a.editions[ed]; if (!e || !Array.isArray(e.screenshots) || !e.screenshots.length) continue;
                    const stored = [];
                    for (const u of e.screenshots.slice(0, 12)) { if (/^\/api\/media\//.test(u)) { stored.push(u); continue; } const s = await storeImageFrom(u); if (s) stored.push(s); }
                    e.screenshots = stored;
                  }
                }
                a.metaHash = sm.hash; synced.text = true; synced.meta = true;
              }

              // سياسة: نضيف الناقص فقط ولا نستبدل ما ضبطه المطوّر يدوياً.
              // (التطبيقات المشتقّة مثل IBMC من "أدوات" يبقى شكلها كما صمّمه المطوّر،
              //  ولا تُسحب صور/وصف الـ README الأصلي فوق محتواه.)
              // نص: نملأ فقط إذا كان فاضياً
              if (!clean(a.tagline, 200)) { const tg = clean(info.description, 200) || readmeTagline(readmeMd, a.name); if (tg) { a.tagline = tg; synced.text = true; } }
              if (!clean(a.description, 50)) { const ds = readmeMd ? mdToText(readmeMd).slice(0, 20000) : ""; if (ds) { a.description = ds; synced.text = true; } }
              if (!(a.features || []).length) { const fts = readmeFeatures(readmeMd); if (fts && fts.length) a.features = fts; }
              if (!(a.keywords || []).filter((k) => k && k !== "ابراهيم الخزرجي").length) {
                const topics = [...new Set([...(Array.isArray(info.topics) ? info.topics : []), "ابراهيم الخزرجي"])].map((k) => clean(k, 50)).filter(Boolean).slice(0, 20);
                if (topics.length > 1) a.keywords = topics;
              }

              // الصور (لقطات التطبيق): نملأ فقط إذا ما عنده أي صور — لا نستبدل صور المطوّر
              if (!(a.screenshots || []).length) {
                const imgUrls = readmeImages(readmeMd, repo, branch);
                const shots = [];
                for (const u of imgUrls.slice(0, 8)) { if (shots.length >= 5) break; const s = await storeImageFrom(u); if (s) shots.push(s); }
                if (shots.length) { a.screenshots = shots; if (!a.cover) a.cover = shots[0]; synced.shots = shots.length; }
              }

              // الأيقونة: ارفع الجديدة فقط إذا تغيّر محتواها (مقارنة بصمة sha256)
              let iconBuf = null, iconType = "";
              for (const p of ["build/icon.png", "icon.png", "assets/icon.png", "public/icon.png", "src-tauri/icons/128x128.png", "assets/logo.png", "logo.png"]) {
                const r = await fetchBytes(`https://raw.githubusercontent.com/${repo}/${branch}/${p}`);
                if (r && r.buf.length >= 200 && r.buf.length <= 5 * 1024 * 1024 && (/^image\//.test(r.ct) || /\.(png|jpe?g|webp|gif|svg)$/i.test(p))) { iconBuf = r.buf; iconType = /^image\//.test(r.ct) ? r.ct : "image/png"; break; }
              }
              if (iconBuf && !(sm && sm.meta && sm.meta.icon)) {
                const h = crypto.createHash("sha256").update(iconBuf).digest("hex");
                if (h !== a.iconHash) { // تغيّرت الأيقونة → ارفعها واستبدلها
                  const key = uid(14);
                  await store("media").set(key, iconBuf, { metadata: { type: iconType, name: "github-icon", at: now() } });
                  a.icon = "/api/media/" + key; a.iconHash = h; synced.icon = true;
                }
              }
            }
          } catch (e) { /* المزامنة اختيارية */ }
        }

        a.mirrorLog = [{ at: now(), platform: "github", version: newVer, ok: 1, errors: clean(body.errors, 1000) }, ...(a.mirrorLog || [])].slice(0, 10);
        a.updatedAt = now();
        await saveApps(apps);
        return json({ ok: true, version: a.version, synced });
      }

      // اكتشاف مستودعات GitHub غير المنشورة بعد
      if (path === "/admin/github-discover" && m === "GET") {
        const token = process.env.GITHUB_TOKEN, ghrepo = process.env.GITHUB_REPO;
        const owner = (ghrepo || "").split("/")[0];
        if (!owner) return err("لازم تضيف GITHUB_REPO بإعدادات Netlify (owner/repo)");
        let repos = [];
        for (let p = 1; p <= 3; p++) {
          const page = await ghJSON(`https://api.github.com/users/${owner}/repos?per_page=100&sort=updated&page=${p}`, token);
          if (!Array.isArray(page) || !page.length) break;
          repos = repos.concat(page);
          if (page.length < 100) break;
        }
        if (!repos.length) return err("تعذّر جلب المستودعات — تأكد من GITHUB_REPO", 502);
        const apps = await loadApps();
        const used = new Set(apps.map((a) => (a.github || "").toLowerCase()).filter(Boolean));
        const skip = new Set([(ghrepo || "").toLowerCase()]);
        const list = repos
          .filter((r) => !r.fork && !r.archived && !used.has(r.full_name.toLowerCase()) && !skip.has(r.full_name.toLowerCase()))
          .map((r) => ({ repo: r.full_name, name: r.name, description: r.description || "", language: r.language || "", pushedAt: r.pushed_at }));
        return json({ owner, count: list.length, repos: list });
      }

      // جلب تطبيق جديد كامل من GitHub (اسم، شرح، نسخة، تحديثات، كلمات، أيقونة، صور) + رفع الملفات
      if (path === "/admin/github-import" && m === "POST") {
        const token = process.env.GITHUB_TOKEN, ghrepo = process.env.GITHUB_REPO;
        const repo = clean(body.repo, 120).replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "").replace(/\/+$/, "");
        if (!/^[^/]+\/[^/]+$/.test(repo)) return err("اكتب اسم المستودع بصيغة owner/repo");
        const info = await ghJSON(`https://api.github.com/repos/${repo}`, token);
        if (!info) return err("ما لگيت المستودع — تأكد من الاسم (وإذا خاص أضف GH_PAT)", 404);
        const branch = info.default_branch || "main";
        const [rel, sm] = await Promise.all([ghLatestRelease(repo, token), ghStoreMeta(repo, branch)]);
        // README (جرّب الفرع الافتراضي ثم main/master مباشرة)
        let readmeMd = "";
        const rd = await ghJSON(`https://api.github.com/repos/${repo}/readme`, token);
        if (rd && rd.content) readmeMd = Buffer.from(rd.content, "base64").toString("utf8");
        if (!readmeMd) for (const b of [branch, "main", "master"]) { const r = await fetchBytes(`https://raw.githubusercontent.com/${repo}/${b}/README.md`); if (r) { readmeMd = r.buf.toString("utf8"); break; } }

        // النصوص: store.json أولاً، ثم وصف المستودع و README
        const mf = sm ? metaFields(sm.meta) : {};
        const name = mf.name || readmeTitle(readmeMd) || clean(info.name, 120).replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        const tagline = mf.tagline || clean(info.description, 200) || readmeTagline(readmeMd, name);
        const description = mf.description || (readmeMd ? mdToText(readmeMd).slice(0, 20000) : clean(info.description, 20000));
        const features = mf.features || readmeFeatures(readmeMd);
        const version = rel ? clean(rel.tag_name || rel.name, 40).replace(/^v/i, "") : "";
        const keywords = mf.keywords || [...new Set([...(Array.isArray(info.topics) ? info.topics : []), "ابراهيم الخزرجي"])].map((k) => clean(k, 50)).filter(Boolean).slice(0, 20);
        const cat = guessAppCat(name + " " + tagline + " " + description.slice(0, 500) + " " + keywords.join(" "));

        // الصور: من store.json، وإلا من README (بالتوازي)
        let icon = "", cover = "", shots = [];
        if (sm) { const im = await metaImages(sm.meta, repo, sm.branch); icon = im.icon; cover = im.cover; shots = im.screenshots; }
        if (!shots.length) {
          const imgUrls = readmeImages(readmeMd, repo, branch).slice(0, 8);
          shots = (await Promise.all(imgUrls.map((u) => storeImageFrom(u)))).filter(Boolean).slice(0, 5);
        }
        // الأيقونة: مسارات شائعة ثم أول صورة ثم صورة المالك
        if (!icon) {
          const tries = await Promise.all(["build/icon.png", "icon.png", "assets/icon.png", "public/icon.png", "src-tauri/icons/128x128.png", "assets/logo.png", "logo.png"]
            .map((p) => storeImageFrom(`https://raw.githubusercontent.com/${repo}/${branch}/${p}`)));
          icon = tries.find(Boolean) || "";
        }
        if (!icon && shots.length) icon = shots[0];
        if (!icon && info.owner && info.owner.avatar_url) icon = await storeImageFrom(info.owner.avatar_url);

        const apps = await loadApps();
        const draft = normalizeApp({
          name: name || repo.split("/")[1],
          tagline, description,
          features,
          version, changelog: (sm && sm.meta.changelog) ? clean(Array.isArray(sm.meta.changelog) ? sm.meta.changelog.join("\n") : sm.meta.changelog, 6000) : (rel ? clean(rel.body, 6000) : ""),
          github: repo, keywords,
          categories: mf.categories || (cat ? [cat] : []),
          language: mf.language, requirements: mf.requirements, video: mf.video, size: mf.size, status: mf.status,
          icon, cover: cover || shots[0] || "", screenshots: shots,
          platformNotes: mf.platformNotes || { android: "هذي النسخة تشتغل على كل أجهزة الأندرويد — الأجهزة البسيطة والقوية، متوافقة مع الاثنين." },
          published: false, // مسودة حتى يراجعها ويضغط نشر
        });
        if (sm) draft.metaHash = sm.hash;
        while (apps.some((x) => x.slug === draft.slug)) draft.slug += "-" + uid(3).toLowerCase();
        apps.push(draft);
        await saveApps(apps);

        // رفع ملفات آخر إصدار تلقائياً إذا أمكن
        let mirror = false;
        if (token && ghrepo && rel) {
          const rr = await fetch(`https://api.github.com/repos/${ghrepo}/actions/workflows/github-update.yml/dispatches`, {
            method: "POST", headers: { authorization: "Bearer " + token, accept: "application/vnd.github+json", "user-agent": "ibra-store", "content-type": "application/json" },
            body: JSON.stringify({ ref: process.env.GITHUB_BRANCH || "main", inputs: { app_id: draft.id, source_repo: repo, hosts: "gofile,buzzheavier", site_url: clean(body.siteUrl, 300) || url.origin } }),
          });
          mirror = rr.status === 204;
        }
        return json({ ok: true, app: draft, mirror, hasRelease: !!rel, prerelease: !!(rel && rel.prerelease), meta: !!sm, icon: !!icon, shots: shots.length });
      }

      // تشغيل الرفع من رابط GitHub عبر GitHub Actions
      if (path === "/admin/mirror" && m === "POST") {
        const token = process.env.GITHUB_TOKEN;
        const repo = process.env.GITHUB_REPO; // مثال: ibrata2/ibra-store
        if (!token || !repo) return err("لازم تضيف GITHUB_TOKEN و GITHUB_REPO بإعدادات Netlify (شوف ملف الشرح)");
        const fileUrl = clean(body.url, 2000);
        if (!/^https:\/\//.test(fileUrl)) return err("الرابط غير صحيح");
        const apps = await loadApps();
        const a = apps.find((x) => x.id === body.appId);
        if (!a) return err("احفظ التطبيق أولاً");
        const hosts = (Array.isArray(body.hosts) ? body.hosts : []).filter((h) => ["gdrive", "gofile", "catbox", "pixeldrain", "buzzheavier"].includes(h));
        if (!hosts.length) return err("اختار موقع رفع واحد على الأقل");
        const site = clean(body.siteUrl, 300) || url.origin;
        const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/mirror.yml/dispatches`, {
          method: "POST",
          headers: { authorization: "Bearer " + token, accept: "application/vnd.github+json", "user-agent": "ibra-store", "content-type": "application/json" },
          body: JSON.stringify({
            ref: process.env.GITHUB_BRANCH || "main",
            inputs: { file_url: fileUrl, app_id: a.id, platform: PLATFORMS.includes(body.platform) ? body.platform : "windows", hosts: hosts.join(","), site_url: site, file_name: clean(body.fileName, 200) },
          }),
        });
        if (r.status !== 204) return err("GitHub رفض الطلب: " + r.status + " " + (await r.text()).slice(0, 300), 502);
        return json({ ok: true, actions: `https://github.com/${repo}/actions/workflows/mirror.yml` });
      }

      if (path === "/admin/upload" && m === "POST") {
        // صورة مضغوطة من المتصفح كـ dataURL
        const mt = String(body.data || "").match(/^data:(image\/(?:webp|png|jpeg|gif|svg\+xml));base64,(.+)$/);
        if (!mt) return err("صيغة الصورة غير مدعومة");
        const buf = Buffer.from(mt[2], "base64");
        if (buf.length > 4.5 * 1024 * 1024) return err("الصورة كبيرة جداً");
        const key = uid(14);
        await store("media").set(key, buf, { metadata: { type: mt[1], name: clean(body.name, 120), at: now() } });
        return json({ url: "/api/media/" + key, key });
      }

      if (path === "/admin/requests" && m === "GET") return json(await loadReqs());
      if ((mm = path.match(/^\/admin\/requests\/([^/]+)$/))) {
        const reqs = await loadReqs();
        const i = reqs.findIndex((x) => x.id === mm[1]);
        if (i < 0) return err("غير موجود", 404);
        if (m === "PUT") {
          if (body.status !== undefined) reqs[i].status = clean(body.status, 20);
          if (body.reply !== undefined) reqs[i].reply = clean(body.reply, 2000);
          if (body.hidden !== undefined) reqs[i].hidden = !!body.hidden;
          if (body.appId !== undefined) {
            reqs[i].appId = clean(body.appId, 20) || null;
            if (reqs[i].appId && reqs[i].status === "new") reqs[i].status = "done"; // ربط تطبيق = تم التنفيذ
          }
          await saveReqs(reqs);
          return json(reqs[i]);
        }
        if (m === "DELETE") {
          reqs.splice(i, 1);
          await saveReqs(reqs);
          return json({ ok: true });
        }
      }

      // عدّاد الزوار
      if (path === "/admin/stats" && m === "GET") {
        const st = await loadStats();
        const today = bagdadDay();
        const ym = today.slice(0, 7);
        const days = st.days || {};
        const month = Object.entries(days).reduce((s, [k, v]) => s + (k.startsWith(ym) ? v : 0), 0);
        // آخر 14 يوم للرسم البياني الصغير
        const chart = [];
        for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() + 3 * 3600_000 - i * 86400_000).toISOString().slice(0, 10); chart.push({ d, v: days[d] || 0 }); }
        return json({ today: days[today] || 0, month, total: st.total || 0, chart });
      }

      // بلاغات الروابط
      if (path === "/admin/reports" && m === "GET") return json(await loadReports());
      if (path === "/admin/reports/clear" && m === "POST") {
        // حذف كل بلاغات رابط معيّن (بعد الإصلاح)
        const reports = (await loadReports()).filter((r) => r.linkId !== clean(body.linkId, 20));
        await saveReports(reports);
        return json({ ok: true });
      }
      if ((mm = path.match(/^\/admin\/reports\/([^/]+)$/)) && m === "DELETE") {
        const reports = (await loadReports()).filter((r) => r.id !== mm[1]);
        await saveReports(reports);
        return json({ ok: true });
      }

      if (path === "/admin/comments" && m === "GET") {
        const apps = await loadApps(); const out = [];
        for (const a of apps) for (const c of await loadComments(a.id)) out.push({ ...c, appId: a.id, appName: a.name, appSlug: a.slug, likes: (c.likes || []).length, viewer: undefined, ipHash: undefined });
        out.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
        return json(out.slice(0, 500));
      }
      if ((mm = path.match(/^\/admin\/comments\/([^/]+)\/([^/]+)$/)) && (m === "PUT" || m === "DELETE")) {
        const apps = await loadApps(); const a = apps.find((x) => x.id === mm[1]); if (!a) return err("غير موجود", 404);
        const list = await loadComments(a.id); const c = list.find((x) => x.id === mm[2]); if (!c) return err("التعليق غير موجود", 404);
        if (m === "DELETE") list.splice(list.indexOf(c), 1);
        else {
          if (body.reply !== undefined) { c.reply = clean(body.reply, 1500); c.replyAt = c.reply ? now() : ""; }
          if (body.hidden !== undefined) { c.hidden = !!body.hidden; if (!c.hidden) c.flagged = false; }
          if (body.pinned !== undefined) c.pinned = !!body.pinned;
        }
        await saveComments(a.id, list); a.commentsCount = list.filter((x) => !x.hidden).length; await saveApps(apps);
        return json({ ok: true });
      }
      if (path === "/admin/nav" && m === "GET") return json(await loadNav());
      if (path === "/admin/nav" && m === "PUT") {
        const items = normalizeNav(body.items);
        await setJSON("data", "nav", items);
        return json(items);
      }
      if (path === "/admin/nav/reset" && m === "POST") { await setJSON("data", "nav", DEFAULT_NAV); return json(DEFAULT_NAV); }
      if (path === "/admin/settings" && m === "PUT") {
        const cur = await loadSettings();
        const next = { ...cur };
        for (const k of Object.keys(DEFAULT_SETTINGS)) if (body[k] !== undefined) next[k] = clean(body[k], 4000);
        await setJSON("data", "settings", next);
        return json(next);
      }

      if (path === "/admin/backup" && m === "GET") {
        const data = { apps: await loadApps(), requests: await loadReqs(), reports: await loadReports(), raters: await loadRaters(), stats: await loadStats(), news: await loadNews(), newsAuto: await loadNA(), shortcuts: await loadSC(), miniCfg: await loadMini(), androidStore: await loadAS(), windowsStore: await loadWS(), iphoneStore: await loadIS(), settings: await loadSettings(), nav: await loadNav(), at: now() };
        // ?save=1 يحفظ نسخة داخل الموقع (آخر 10 نسخ)
        if (url.searchParams.get("save") === "1") {
          const id = bagdadDay() + "-" + uid(4);
          await store("snapshots").setJSON("snap:" + id, data);
          const idx = await getJSON("data", "snapIndex", []);
          idx.unshift({ id, at: data.at, apps: data.apps.length, size: JSON.stringify(data).length });
          for (const old of idx.slice(12)) { try { await store("snapshots").delete("snap:" + old.id); } catch {} }
          await setJSON("data", "snapIndex", idx.slice(0, 12));
        }
        return json(data);
      }
      if (path === "/admin/snapshots" && m === "GET") return json(await getJSON("data", "snapIndex", []));
      if ((mm = path.match(/^\/admin\/snapshot\/([^/]+)$/))) {
        if (m === "GET") { const d = await store("snapshots").get("snap:" + mm[1], { type: "json" }); return d ? json(d) : err("غير موجودة", 404); }
        if (m === "DELETE") {
          try { await store("snapshots").delete("snap:" + mm[1]); } catch {}
          await setJSON("data", "snapIndex", (await getJSON("data", "snapIndex", [])).filter((x) => x.id !== mm[1]));
          return json({ ok: true });
        }
      }
      if (path === "/admin/restore" && m === "POST") {
        if (Array.isArray(body.apps)) await saveApps(body.apps);
        if (Array.isArray(body.requests)) await saveReqs(body.requests);
        if (Array.isArray(body.reports)) await saveReports(body.reports);
        if (body.raters && typeof body.raters === "object") await saveRaters(body.raters);
        if (body.stats && typeof body.stats === "object") await saveStats(body.stats);
        if (Array.isArray(body.news)) await saveNews(body.news);
        if (Array.isArray(body.shortcuts)) await saveSC(body.shortcuts);
        if (body.miniCfg && typeof body.miniCfg === "object") await setJSON("data", "miniCfg", normalizeMini(body.miniCfg));
        if (body.newsAuto && typeof body.newsAuto === "object") await saveNA(normalizeNA(body.newsAuto, {}));
        if (body.androidStore && typeof body.androidStore === "object") await setJSON("data", "androidStore", normalizeAS(body.androidStore));
        if (body.windowsStore && typeof body.windowsStore === "object") await setJSON("data", "windowsStore", normalizeAS(body.windowsStore));
        if (body.iphoneStore && typeof body.iphoneStore === "object") await setJSON("data", "iphoneStore", normalizeAS(body.iphoneStore));
        if (body.settings) await setJSON("data", "settings", body.settings);
        if (Array.isArray(body.nav)) await setJSON("data", "nav", normalizeNav(body.nav));
        return json({ ok: true });
      }
    }

    return err("المسار غير موجود", 404);
  } catch (e) {
    console.error(e);
    return err("خطأ بالخادم: " + (e?.message || e), 500);
  }
};
