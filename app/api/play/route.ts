import { json } from "@/lib/session";
import { sheetStore } from "@/lib/sheets";
import { PLAY_TAB, parsePlays, playStats, savePlay, validatePlay } from "@/lib/plays";

// Public: counts for /play and the members of one team link. Nothing here needs or reveals an email.
let cache: { at: number; rows: string[][] } | null = null;
async function rows() {
  if (cache && Date.now() - cache.at < 20_000) return cache.rows;
  const r = await sheetStore.read(PLAY_TAB); cache = { at: Date.now(), rows: r }; return r;
}

export async function GET(req: Request) {
  const team = new URL(req.url).searchParams.get("team") || "";
  try { return json(playStats(parsePlays(await rows()), /^[a-z0-9]{6,12}$/.test(team) ? team : "")); }
  catch (e) { console.error(e); return json({ error: "unavailable" }, 503); }
}

export async function POST(req: Request) {
  const p = validatePlay(await req.json().catch(() => null));
  if (typeof p === "string") return json({ error: p }, 400);
  try { await savePlay(sheetStore, p); cache = null; return json(playStats(parsePlays(await rows()), p.team)); }
  catch (e) { console.error(e); return json({ error: "could not save" }, 503); }
}
