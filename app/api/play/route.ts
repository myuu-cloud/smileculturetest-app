import { json } from "@/lib/session";
import { store } from "@/lib/db";
import { tabs } from "@/lib/sheets";
import { allAttempts, peopleCount } from "@/lib/merge";
import { PLAY_TAB, parsePlays, playStats, savePlay, saveTeamName, teamName, validatePlay, validateTeamName } from "@/lib/plays";

// Public: how many people got each Culture, and the members of one team link. Nothing here needs or reveals an email.
type Rows = { plays: string[][]; attempts: string[][] };
let cache: { at: number; rows: Rows } | null = null;
async function rows() {
  if (cache && Date.now() - cache.at < 20_000) return cache.rows;
  const [plays, attempts] = await Promise.all([store.read(PLAY_TAB), store.read(tabs().attempts, { omit: ["answers_json", "result_json"] })]), r = { plays, attempts }; cache = { at: Date.now(), rows: r }; return r;
}

const board = (r: Rows, team: string) => ({ ...peopleCount(allAttempts(r.attempts, r.plays)), team: playStats(parsePlays(r.plays), team).team, teamName: teamName(r.plays, team) });

export async function GET(req: Request) {
  const team = new URL(req.url).searchParams.get("team") || "";
  try { return json(board(await rows(), /^[a-z0-9]{6,12}$/.test(team) ? team : "")); }
  catch (e) { console.error(e); return json({ error: "unavailable" }, 503); }
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (b && typeof b === "object" && "teamName" in b) {
    try {
      cache = null; const t = validateTeamName(b, parsePlays((await rows()).plays));
      if (typeof t === "string") return json({ error: t }, 400);
      await saveTeamName(store, t); cache = null; return json(board(await rows(), t.team));
    } catch (e) { console.error(e); return json({ error: "could not save" }, 503); }
  }
  const p = validatePlay(b);
  if (typeof p === "string") return json({ error: p }, 400);
  try { await savePlay(store, p); cache = null; return json(board(await rows(), p.team)); }
  catch (e) { console.error(e); return json({ error: "could not save" }, 503); }
}
