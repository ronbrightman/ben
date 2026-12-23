# ben-vault ("הכספת של בן")

Ben's points-based chores/rewards app. Static `index.html` + Netlify Function
`netlify/functions/vault.mjs` (Netlify Blobs store `ben-vault`). Live target:
`https://ben.dreamtube.life`. DNS for `dreamtube.life` is at name.com.
Never commit the family code; only its SHA-256 (`CODE_HASH`) lives in the repo.
Do not refactor the source files without Ron asking.

## Working with Ron (same standing rules as the DreamTube repos)
- Ron works online only (GitHub + Netlify + phone). Reply in Hebrew, short and plain.
- **Bold every line Ron actually needs to read**: the bottom line, each finding, each action.
- When Ron must do something, give a FULL numbered click-by-click process:
  where to start (exact URL), what to click, what to type/paste (exact values),
  what he should see if it worked, and what to send back. Never a one-line
  "go add X in settings".
- Never give vendor UI paths (Netlify, name.com, GitHub) from memory OR from
  docs: docs labels drifted from Ron's real screens (2026-11-18, Ron: "you're
  imagining again"). Give click-by-click button names ONLY when read off a
  screenshot of Ron's actual screen; otherwise ask for one step's screenshot,
  then give the exact next click from it, one screen at a time.
- Verify state at source (curl/git) before claiming anything is live or works;
  after deploy, prove it with a real check.
- When you find a bug, fix it; still ask before money/irreversible actions.
- "Always" from Ron = standing rule; record it here.
- Standing rule (Ron, "תמיד"): anything time-relevant for Ben from the Webtop reports
  (homework, upcoming tests with a date) pops up to Ben when he enters the vault,
  once per item, and also when a new report arrives while the app is open.

## Netlify credits (team Brightman: 300 credits/month, each production deploy = 15 = ~20 deploys/month)
- **Until 2026-12-29 only ONE deploy is left (Ron, 2026-12-20): do NOT push code to `main` unless it is truly unavoidable (real breakage for Ben). Do everything possible via the API (no deploy); commit code locally and hold it. `*.md`-only pushes are skipped by `ignore` and are OK.**
- Waiting for the next deploy (after 12-29): branch `hold-after-1229` (sync downloads only when the vault changed; tested). Merge it into `main` together with the next needed code change.
- Every push to `main` is a deploy. Batch all changes of a work round into ONE push; never push fix-by-fix.
- Content (lessons, reports, readings additions) goes through `/api/school` / the vault API (Blobs) — no deploy. Do not add content by editing `learn.json`/`readings.json` unless code must change anyway.
- `netlify.toml` `ignore` skips deploys when only `*.md` files changed.
- Small, non-urgent tweaks (Ron, 2026-12-16): commit locally and HOLD the push until the next change Ron asks for; ship them together. Push right away only for real bugs/breakage or things Ron needs now. Tell Ron what is waiting.
- Standing rule (Ron, 2026-12-18): lesson cards/questions about shapes, coordinates, lengths, area/perimeter or angles carry a `fig` so the app draws them (`figSvg` in index.html; spec: axes, pts, polys, segs, texts). Never draw something that gives the answer away.
- Standing rule (Ron, 2026-12-20): the daily learning goal stays 80 stars ALWAYS (xpPct=0, no weekly growth). Difficulty grows through harder questions / fewer stars per item, never a higher goal.
- Standing rule (Ron, 2026-12-20): explanation cards give 0 stars; stars come only from answers. New lessons get harder (typed answers, multi-step, "why" questions, close distractors). Every question restates all its data, never relying on a previous question (Ben forgets part 1; mixed review shuffles questions).
- Standing rule (Ron, 2026-12-23, "תמיד"): the daily school update is ALWAYS also sent in Ron's main chat (scheduled task trig_01Vt5qwt5mrUsXEoosAAZn3c, 15:15). Webtop processing (trig_01Kyo7ZoDLqyj52gfsYsXF1H) runs ~15:00 and adds lessons from today's material, teacher materials and every test in the next 10 days. Ron's PC script must send the data before 15:00 (~14:30).
