import { json } from "@/lib/session";
import { sheetStore } from "@/lib/sheets";
import { PLAY_TAB, parsePlays, playStats, savePlay, saveTeamName, teamName, validatePlay, validateTeamName } from "@/lib/plays";

// Public: counts for /play and the members of one team link. Nothing here needs or reveals an email.
let cache: { at: number; rows: string[][] } | null = null;
async function rows() {
  if (cache && Date.now() - cache.at < 20_000) return cache.rows;
  const r = await sheetStore.read(PLAY_TAB); cache = { at: Date.now(), rows: r }; return r;
}

const board = (r: string[][], team: string) => ({ ...playStats(parsePlays(r), team), teamName: teamName(r, team) });

export async function GET(req: Request) {
  const team = new URL(req.url).searchParams.get("team") || "";
  try { return json(board(await rows(), /^[a-z0-9]{6,12}$/.test(team) ? team : "")); }
  catch (e) { console.error(e); return json({ error: "unavailable" }, 503); }
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (b && typeof b === "object" && "teamName" in b) {
    try {
      cache = null; const t = validateTeamName(b, parsePlays(await rows()));
      if (typeof t === "string") return json({ error: t }, 400);
      await saveTeamName(sheetStore, t); cache = null; return json(board(await rows(), t.team));
    } catch (e) { console.error(e); return json({ error: "could not save" }, 503); }
  }
  const p = validatePlay(b);
  if (typeof p === "string") return json({ error: p }, 400);
  try { await savePlay(sheetStore, p); cache = null; return json(board(await rows(), p.team)); }
  catch (e) { console.error(e); return json({ error: "could not save" }, 503); }
}
