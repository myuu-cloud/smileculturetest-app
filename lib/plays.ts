import type { Store } from "./sheets.ts";

// Public /play results: no sign-in, no email. One row per play; a later row with the same play_id (a name added) wins.
export const PLAY_TAB = process.env.GOOGLE_SHEETS_PLAYS_TAB || "Plays";
export const PLAY_HEADERS = ["play_id", "played_at", "main", "top3", "team", "name"] as const;
export const PLAY_IDS = ["learning", "change", "ownership", "positive", "smile", "speed", "values", "wow"];
export type Play = { play_id: string; played_at: string; main: string; top3: string; team: string; name: string };

const ID = /^[A-Za-z0-9-]{8,64}$/, TEAM = /^[a-z0-9]{6,12}$/, CULTURE = /^[a-z0-9_-]{1,40}$/i;
// keep names short and plain; they are shown to everyone holding the team link
export const cleanName = (s: unknown) => String(s ?? "").replace(/[<>\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);

export function validatePlay(b: unknown): Play | string {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  if (typeof o.playId !== "string" || !ID.test(o.playId)) return "playId required";
  // a team seat ("m-") may hold a Culture HR added; public plays only use the eight built-in ones
  const seat = o.playId.startsWith("m-"), known = (x: unknown): x is string => typeof x === "string" && (seat ? CULTURE.test(x) : PLAY_IDS.includes(x));
  if (!known(o.main)) return "main required";
  const top3 = Array.isArray(o.top3) ? o.top3.filter(known).slice(0, 3) : [];
  const team = typeof o.team === "string" && TEAM.test(o.team) ? o.team : "";
  return { play_id: o.playId, played_at: "", main: o.main, top3: top3.join(","), team, name: cleanName(o.name) };
}

// a seat only places someone on a team board (signed-in results, or a second team), so it is never counted as a play
const isSeat = (p: Play) => p.play_id.startsWith("m-");

export function parsePlays(rows: string[][]): Play[] {
  const latest = new Map<string, Play>();
  for (const r of rows.slice(1)) {
    const p = Object.fromEntries(PLAY_HEADERS.map((h, i) => [h, r[i] ?? ""])) as Play;
    if (!p.play_id || !(PLAY_IDS.includes(p.main) || (isSeat(p) && CULTURE.test(p.main)))) continue;
    const prev = latest.get(p.play_id);
    latest.set(p.play_id, prev ? { ...prev, ...p, played_at: prev.played_at, name: p.name || prev.name, team: p.team || prev.team } : p);
  }
  return [...latest.values()];
}

// A team's name is a row of its own ("t-<team>"); the newest one wins. parsePlays skips these rows, they are nobody's play.
export function teamName(rows: string[][], team: string) {
  if (!team) return "";
  for (let i = rows.length - 1; i > 0; i--) if (rows[i][0] === "t-" + team && rows[i][5]) return rows[i][5];
  return "";
}
// only someone already on the board can name it: the request must carry that person's own full play id
export function validateTeamName(b: unknown, list: Play[]): { team: string; name: string } | string {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>, name = cleanName(o.teamName);
  if (typeof o.team !== "string" || !TEAM.test(o.team)) return "team required";
  if (!name) return "name required";
  if (!list.some((p) => p.team === o.team && p.play_id === o.playId)) return "not in this team";
  return { team: o.team, name };
}
export async function saveTeamName(store: Store, t: { team: string; name: string }, now = new Date()) {
  await store.append(PLAY_TAB, [["t-" + t.team, now.toISOString(), "", "", t.team, t.name]]);
}

export function playStats(list: Play[], team = "") {
  const byMain: Record<string, number> = Object.fromEntries(PLAY_IDS.map((id) => [id, 0]));
  const plays = list.filter((p) => !isSeat(p));
  for (const p of plays) byMain[p.main]++;
  const members = team ? list.filter((p) => p.team === team).sort((a, b) => a.played_at.localeCompare(b.played_at)).map((p) => ({ id: p.play_id.slice(-6), name: p.name, main: p.main })) : [];
  return { total: plays.length, byMain, team: members };
}

export async function savePlay(store: Store, p: Play, now = new Date()) {
  const rows = await store.read(PLAY_TAB);
  if (!rows.length) await store.append(PLAY_TAB, [[...PLAY_HEADERS]]);
  await store.append(PLAY_TAB, [[p.play_id, now.toISOString(), p.main, p.top3, p.team, p.name]]);
}
