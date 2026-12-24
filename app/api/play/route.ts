import { json } from "@/lib/session";
import { store } from "@/lib/db";
import { tabs } from "@/lib/sheets";
import { allAttempts, peopleCount } from "@/lib/merge";
import { cachedQuiz, orgParam } from "@/lib/live";
import { quizState } from "@/lib/rules";
import { PLAY_TAB, parsePlays, playStats, savePlay, saveTeamName, teamName, validatePlay, validateTeamName } from "@/lib/plays";

// Public: how many people got each Culture, and the members of one team link. Nothing here needs or reveals an email.
type Rows = { plays: string[][]; attempts: string[][] };
const cache = new Map<string, { at: number; rows: Rows }>();
async function rows(org: string) {
  const c = cache.get(org); if (c && Date.now() - c.at < 20_000) return c.rows;
  const [plays, attempts] = await Promise.all([store.read(PLAY_TAB, { org }), store.read(tabs().attempts, { org, omit: ["answers_json", "result_json"] })]), r = { plays, attempts };
  if (cache.size > 200) cache.clear(); cache.set(org, { at: Date.now(), rows: r }); return r;
}

const board = (r: Rows, team: string) => ({ ...peopleCount(allAttempts(r.attempts, r.plays)), team: playStats(parsePlays(r.plays), team).team, teamName: teamName(r.plays, team) });

export async function GET(req: Request) {
  const team = new URL(req.url).searchParams.get("team") || "", org = orgParam(req);
  try {
    const q = await cachedQuiz(org); if (!q) return json({ error: "not found" }, 404);
    return json(board(await rows(org), q.config?.meta?.team !== false && /^[a-z0-9]{6,12}$/.test(team) ? team : ""));
  } catch (e) { console.error(e); return json({ error: "unavailable" }, 503); }
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null), org = orgParam(req);
  try {
    const q = await cachedQuiz(org); if (!q?.config) return json({ error: "not found" }, 404);
    if (!q.org.active || quizState(q.config.meta) === "soon") return json({ error: "closed" }, 403);
    const teams = q.config.meta?.team !== false;
    if (b && typeof b === "object" && "teamName" in b) {
      if (!teams) return json({ error: "teams are off" }, 403);
      cache.delete(org); const t = validateTeamName(b, parsePlays((await rows(org)).plays));
      if (typeof t === "string") return json({ error: t }, 400);
      await saveTeamName(store, t, org); cache.delete(org); return json(board(await rows(org), t.team));
    }
    const p = validatePlay(b);
    if (typeof p === "string") return json({ error: p }, 400);
    if (!teams) p.team = "";
    await savePlay(store, p, org); cache.delete(org); return json(board(await rows(org), p.team));
  } catch (e) { console.error(e); return json({ error: "could not save" }, 503); }
}
