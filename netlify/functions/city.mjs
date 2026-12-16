// הכספת של בן: משחקים ותוצאות של מנצ'סטר סיטי (מקור: ה-API הציבורי של ESPN), שמור במטמון של Netlify ל-10 דקות
const TEAM = 382;
const LEAGUES = { "eng.1": "פרמייר ליג", "uefa.champions": "ליגת האלופות", "eng.fa": "גביע אנגלי", "eng.league_cup": "גביע הליגה" };

async function grab(league, fixture) {
  try {
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/teams/${TEAM}/schedule?fixture=${fixture}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.events || []).map((e) => {
      const c = (e.competitions || [])[0] || {};
      const side = (h) => {
        const x = (c.competitors || []).find((t) => t.homeAway === h) || {};
        const s = x.score && typeof x.score === "object" ? x.score.displayValue : x.score;
        return {
          id: x.team && x.team.id,
          name: x.team && (x.team.shortDisplayName || x.team.displayName),
          logo: x.team && ((x.team.logos || [])[0] || {}).href,
          score: s == null || s === "" ? null : String(s),
        };
      };
      const st = (c.status && c.status.type) || {};
      return {
        id: e.id,
        date: e.date,
        comp: LEAGUES[league],
        lg: league,
        venue: (c.venue || {}).fullName || "",
        home: side("home"),
        away: side("away"),
        state: st.state || "pre", // pre | in | post
        detail: st.shortDetail || "",
        clock: (c.status || {}).displayClock || "",
      };
    });
  } catch {
    return [];
  }
}

const J = async (u) => {
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
};

// טבלת הפרמייר ליג
async function table() {
  const d = await J("https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings");
  const E = d && d.children && d.children[0] && d.children[0].standings && d.children[0].standings.entries;
  if (!E) return null;
  return E.map((e) => {
    const s = Object.fromEntries((e.stats || []).map((x) => [x.name, x.value]));
    return { id: e.team.id, name: e.team.shortDisplayName, logo: ((e.team.logos || [])[0] || {}).href, rank: s.rank, pts: s.points, gp: s.gamesPlayed, w: s.wins, d: s.ties, l: s.losses, gd: s.pointDifferential };
  }).sort((a, b) => a.rank - b.rank);
}

// לפני משחק: סיכויים (מיחס ההימורים, מנורמל לאחוזים), כושר ב-5 המשחקים האחרונים, מלכי שערים והרכבים כשהם מתפרסמים
const prob = (ml) => (ml == null ? null : ml < 0 ? -ml / (-ml + 100) : 100 / (ml + 100));
async function preview(g) {
  const d = await J(`https://site.api.espn.com/apis/site/v2/sports/soccer/${g.lg}/summary?event=${g.id}`);
  if (!d) return null;
  const out = { id: g.id };
  const o = (d.odds || d.pickcenter || [])[0];
  if (o) {
    const h = prob(o.homeTeamOdds && o.homeTeamOdds.moneyLine), a = prob(o.awayTeamOdds && o.awayTeamOdds.moneyLine), x = prob(o.drawOdds && o.drawOdds.moneyLine);
    if (h && a && x) { const s = h + a + x; out.odds = { home: Math.round((h / s) * 100), draw: Math.round((x / s) * 100), away: Math.round((a / s) * 100) }; }
  }
  out.form = Object.fromEntries((d.lastFiveGames || []).map((t) => [t.team.id, (t.events || []).map((e) => e.gameResult).filter(Boolean)]));
  out.scorers = Object.fromEntries((d.leaders || []).map((t) => {
    const gl = (t.leaders || []).find((c) => c.name === "goals" || c.displayName === "Goals");
    const l = gl && gl.leaders && gl.leaders[0];
    const n = l && /Goals:\s*(\d+)/.exec(l.displayValue || "");
    return [t.team && t.team.id, l ? { name: l.athlete.displayName, goals: n ? +n[1] : null } : null];
  }));
  out.lineups = Object.fromEntries((d.rosters || []).map((r) => [r.team.id, (r.roster || []).filter((p) => p.starter).map((p) => (p.athlete && (p.athlete.lastName || p.athlete.displayName)) || "").filter(Boolean)]));
  return out;
}

export default async () => {
  const all = (await Promise.all(Object.keys(LEAGUES).flatMap((l) => [grab(l, true), grab(l, false)]))).flat();
  const seen = new Map();
  for (const g of all) if (g.id && g.date) seen.set(g.id, g);
  const games = [...seen.values()].sort((a, b) => a.date.localeCompare(b.date));
  const nx = games.find((g) => g.state !== "post");
  const soon = nx && new Date(nx.date) - Date.now() < 40 * 3600e3;
  const [tbl, pv] = await Promise.all([table(), soon ? preview(nx) : null]);
  return new Response(JSON.stringify({ updated: new Date().toISOString(), games, table: tbl, preview: pv }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=60",
      "netlify-cdn-cache-control": "public, s-maxage=600, stale-while-revalidate=3600",
    },
  });
};

export const config = { path: "/api/city" };
