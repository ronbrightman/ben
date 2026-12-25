// הכספת של בן: שער דולר-שקל + מחירי מניות + חיפוש מניה (מקורות ציבוריים, במטמון קצר)
// GET /api/market?s=NVDA,TTWO   → { usdils, fxTime, quotes:{SYM:{price,name,currency,time}} }
// GET /api/market?q=take two    → { results:[{sym,name,type,exch}] }
const UA = { "user-agent": "Mozilla/5.0 (compatible; ben-vault/1.0)" };
const j = (obj, maxAge) =>
  new Response(JSON.stringify(obj), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=60",
      "netlify-cdn-cache-control": `public, s-maxage=${maxAge}${maxAge >= 60 ? ", stale-while-revalidate=600" : ""}`,
    },
  });

async function fx() {
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(7000) });
    const d = await r.json();
    if (d.rates && d.rates.ILS) return { usdils: d.rates.ILS, fxTime: d.time_last_update_utc };
  } catch {}
  try {
    const r = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=ILS", { signal: AbortSignal.timeout(7000) });
    const d = await r.json();
    if (d.rates && d.rates.ILS) return { usdils: d.rates.ILS, fxTime: d.date };
  } catch {}
  return { usdils: null, fxTime: null };
}

async function quote(sym) {
  try {
    // כולל מסחר לפני פתיחה ואחרי סגירה (04:00–20:00 שעון ניו יורק), כמו באיטורו
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=5m&includePrePost=true`, {
      headers: UA,
      signal: AbortSignal.timeout(7000),
    });
    const res = (await r.json()).chart.result[0], m = res.meta;
    if (m && m.regularMarketPrice) {
      const ts = res.timestamp || [], cl = (res.indicators && res.indicators.quote && res.indicators.quote[0] && res.indicators.quote[0].close) || [];
      let i = cl.length - 1;
      while (i >= 0 && !(cl[i] > 0)) i--;
      const ext = i >= 0 && ts[i] > m.regularMarketTime;
      return { price: ext ? cl[i] : m.regularMarketPrice, ext, regular: m.regularMarketPrice, name: m.longName || m.shortName || sym, currency: m.currency, time: ext ? ts[i] : m.regularMarketTime };
    }
  } catch {}
  return null;
}

export default async (req) => {
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") || "").trim();
  if (q) {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`, {
        headers: UA,
        signal: AbortSignal.timeout(7000),
      });
      const d = await r.json();
      const results = (d.quotes || [])
        .filter((x) => (x.quoteType === "EQUITY" || x.quoteType === "ETF") && x.symbol && !x.symbol.includes("."))
        .map((x) => ({ sym: x.symbol, name: x.shortname || x.longname || x.symbol, type: x.quoteType, exch: x.exchDisp || x.exchange }));
      return j({ results }, 3600);
    } catch {
      return j({ results: [] }, 60);
    }
  }
  const syms = (u.searchParams.get("s") || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z0-9.\-^]{1,12}$/.test(s))
    .slice(0, 20);
  const [f, ...qs] = await Promise.all([fx(), ...syms.map(quote)]);
  const quotes = {};
  syms.forEach((s, i) => qs[i] && (quotes[s] = qs[i]));
  // מחיר שנכשל (Yahoo לא ענה) לא נשמר במטמון 5 דקות: מטמון קצר כדי שהבקשה הבאה תנסה שוב
  return j({ ...f, quotes }, f.usdils && Object.keys(quotes).length === syms.length ? 300 : 20);
};

export const config = { path: "/api/market" };
