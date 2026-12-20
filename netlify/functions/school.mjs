// דיווח יומי מבית הספר: הסשן במחשב של אבא שולח לכאן סיכום יומי ושיעורים חדשים
// הם נשמרים בתוך מצב הכספת (schoolReports, schoolCourses) בכתיבה מותנית עם ניסיונות חוזרים
import { getStore } from "@netlify/blobs";

const CODE_HASH = "da567b5f09f055a646df0e74c6014785930a8d207b22964868153f872b9bf9cf";
async function sha256(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const str = (x, n) => (typeof x === "string" ? x.slice(0, n) : "");
// ציור (מערכת צירים / צורה) – רק מספרים ותוויות קצרות
function cleanFig(f) {
  if (!f || typeof f !== "object") return undefined;
  const n = (v) => Math.max(-50, Math.min(50, Number(v)));
  const pt = (p) => (Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])) ? [n(p[0]), n(p[1]), ...(p[2] != null ? [str(String(p[2]), 14)] : [])] : null);
  const arr = (a, k) => (Array.isArray(a) ? a.slice(0, k) : []);
  const fig = { axes: f.axes !== false,
    pts: arr(f.pts, 12).map(pt).filter(Boolean),
    polys: arr(f.polys, 4).map((a) => arr(a, 12).map(pt).filter(Boolean).map((p) => p.slice(0, 2))).filter((a) => a.length > 1),
    segs: arr(f.segs, 8).map((a) => arr(a, 2).map(pt).filter(Boolean).map((p) => p.slice(0, 2))).filter((a) => a.length === 2),
    texts: arr(f.texts, 12).map(pt).filter((p) => p && p.length === 3) };
  return fig.pts.length || fig.polys.length || fig.segs.length || fig.texts.length ? fig : undefined;
}
function cleanStep(s) {
  const r = cleanStep0(s);
  if (r && s.fig) { const f = cleanFig(s.fig); if (f) r.fig = f; }
  return r;
}
function cleanStep0(s) {
  if (!s || typeof s !== "object") return null;
  if (s.t === "card") return s.text ? { t: "card", text: str(s.text, 1200) } : null;
  if (s.t === "mc") {
    const o = Array.isArray(s.o) ? s.o.map((x) => str(String(x), 200)).filter(Boolean).slice(0, 6) : [];
    const a = Number(s.a);
    if (!s.q || o.length < 2 || !(a >= 0 && a < o.length)) return null;
    return { t: "mc", q: str(s.q, 400), o, a, why: str(s.why, 500) };
  }
  if (s.t === "tf") return s.q && typeof s.a === "boolean" ? { t: "tf", q: str(s.q, 400), a: s.a, why: str(s.why, 500) } : null;
  if (s.t === "num") {
    const a = Number(s.a);
    return s.q && Number.isFinite(a) ? { t: "num", q: str(s.q, 400), a, why: str(s.why, 500) } : null;
  }
  return null;
}
function cleanCourse(c) {
  if (!c || !c.id || !Array.isArray(c.lessons)) return null;
  const id = "w-" + String(c.id).replace(/^w-/, "").replace(/[^\w-]/g, "").slice(0, 40);
  const lessons = c.lessons.slice(0, 8).map((l, i) => {
    const steps = (Array.isArray(l.steps) ? l.steps : []).map(cleanStep).filter(Boolean).slice(0, 30);
    const lid = String(l.id || i).replace(id + "-", "").replace(/[^\w-]/g, "").slice(0, 20) || i; // מזהה מלא שנשלח שוב לא יוכפל
    return { id: id + "-" + lid, title: str(l.title, 80) || "שיעור", steps };
  }).filter((l) => l.steps.some((s) => s.t !== "card"));
  if (!lessons.length) return null;
  return { id, icon: str(c.icon, 4) || "🏫", title: str(c.title, 60) || "מבית הספר", desc: str(c.desc, 160), lessons, review: !!c.review, added: new Date().toISOString() };
}

export default async (req) => {
  const store = getStore({ name: "ben-vault", consistency: "strong" });
  if (req.method === "GET") {
    const code = new URL(req.url).searchParams.get("code") || "";
    if ((await sha256(code)) !== CODE_HASH) return json({ error: "bad_code" }, 403);
    if (new URL(req.url).searchParams.get("raw")) {
      // נתונים גולמיים מוובטופ, שהסקריפט במחשב של רון שולח (נשמר בנפרד מה-state של האפליקציה)
      const idx = (await store.get("webtop-raw-index", { type: "json" })) || [];
      const want = new URL(req.url).searchParams.get("raw");
      const key = idx.includes("webtop-raw-" + want) ? "webtop-raw-" + want : idx[idx.length - 1];
      return json({ index: idx, latest: key ? await store.get(key, { type: "json" }) : null });
    }
    const r = await store.get("state", { type: "json" });
    return json({
      courses: (r?.schoolCourses || []).map((c) => ({ id: c.id, title: c.title, lessons: c.lessons.map((l) => l.title), added: c.added })),
      reports: (r?.schoolReports || []).slice(-10),
    });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  if ((await sha256(body.code || "")) !== CODE_HASH) return json({ error: "bad_code" }, 403);

  if (body.raw && typeof body.raw === "object") {
    const s = JSON.stringify(body.raw);
    if (s.length > 2_000_000) return json({ error: "too_big" }, 413);
    const date = str(body.raw.date || new Date().toISOString().slice(0, 10), 10).replace(/[^\d-]/g, "");
    const key = "webtop-raw-" + date;
    await store.setJSON(key, { ...body.raw, receivedAt: new Date().toISOString() });
    const all = ((await store.get("webtop-raw-index", { type: "json" })) || []).filter((k) => k !== key).concat(key);
    await store.setJSON("webtop-raw-index", all.slice(-30));
    for (const old of all.slice(0, -30)) await store.delete(old);
    return json({ ok: true, raw: key });
  }
  const report = body.report && body.report.text
    ? { id: "rep-" + str(body.report.date || new Date().toISOString().slice(0, 10), 10), date: str(body.report.date || new Date().toISOString().slice(0, 10), 10),
        text: str(body.report.text, 4000), news: !!body.report.news, ts: Date.now() }
    : null;
  const courses = (Array.isArray(body.courses) ? body.courses : []).map(cleanCourse).filter(Boolean).slice(0, 5);
  if (!report && !courses.length) return json({ error: "nothing_valid" }, 400);

  for (let i = 0; i < 6; i++) {
    const r = await store.getWithMetadata("state", { type: "json" });
    if (!r) return json({ error: "no_state" }, 409);
    const d = r.data;
    if (report) {
      // אותו יום: לא מוחקים את מה שכבר דווח – מוסיפים רק שורות חדשות (ריצה שנייה באותו יום מדווחת רק "מה השתנה")
      const old = (d.schoolReports || []).find((x) => x.id === report.id);
      let rep = report;
      if (old) {
        const have = new Set(String(old.text).split("\n").map((s) => s.trim()));
        const add = report.text.split("\n").map((s) => s.trim()).filter((s) => s && !have.has(s) && !/^אין |אין חדש|בדיקה חוזרת/.test(s));
        rep = { ...report, text: (old.text + (add.length ? "\n" + add.join("\n") : "")).slice(0, 4000), news: !!(old.news || report.news) };
      }
      d.schoolReports = [...(d.schoolReports || []).filter((x) => x.id !== report.id), rep].slice(-60);
    }
    if (courses.length) {
      const ids = new Set(courses.map((c) => c.id));
      // קורס קיים: לא מוחקים שיעורים שכבר יש בו – שיעור עם אותו id מתעדכן, שיעור חדש נוסף בסוף
      const prev = new Map((d.schoolCourses || []).map((c) => [c.id, c]));
      const merged = courses.map((c) => {
        const o = prev.get(c.id);
        if (!o) return c;
        const nl = new Map(c.lessons.map((l) => [l.id, l]));
        const lessons = [...o.lessons.map((l) => nl.get(l.id) || l), ...c.lessons.filter((l) => !o.lessons.some((x) => x.id === l.id))].slice(0, 12);
        return { ...o, ...c, lessons };
      });
      const all = [...merged, ...(d.schoolCourses || []).filter((c) => !ids.has(c.id))];
      // חומר עדכני ומבחנים קודם, חזרה על חומר ישן (review) אחריו
      d.schoolCourses = [...all.filter((c) => !c.review), ...all.filter((c) => c.review)].slice(0, 40);
    }
    const { modified } = await store.setJSON("state", d, { onlyIfMatch: r.etag });
    if (modified) return json({ ok: true, report: report?.id || null, courses: courses.map((c) => ({ id: c.id, lessons: c.lessons.length })) });
    await new Promise((res) => setTimeout(res, 300 + i * 300));
  }
  return json({ error: "busy" }, 503);
};

export const config = { path: "/api/school" };
