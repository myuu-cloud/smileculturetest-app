import type { Store } from "./sheets.ts";

// Public /play results: no sign-in, no email. One row per play; a later row with the same play_id (a name added) wins.
export const PLAY_TAB = process.env.GOOGLE_SHEETS_PLAYS_TAB || "Plays";
export const PLAY_HEADERS = ["play_id", "played_at", "main", "top3", "team", "name"] as const;
export const PLAY_IDS = ["learning", "change", "ownership", "positive", "smile", "speed", "values", "wow"];
export type Play = { play_id: string; played_at: string; main: string; top3: string; team: string; name: string };

const ID = /^[A-Za-z0-9-]{8,64}$/, TEAM = /^[a-z0-9]{6,12}$/;
// keep names short and plain; they are shown to everyone holding the team link
export const cleanName = (s: unknown) => String(s ?? "").replace(/[<>\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);

export function validatePlay(b: unknown): Play | string {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  if (typeof o.playId !== "string" || !ID.test(o.playId)) return "playId required";
  if (typeof o.main !== "string" || !PLAY_IDS.includes(o.main)) return "main required";
  const top3 = Array.isArray(o.top3) ? o.top3.filter((x): x is string => typeof x === "string" && PLAY_IDS.includes(x)).slice(0, 3) : [];
  const team = typeof o.team === "string" && TEAM.test(o.team) ? o.team : "";
  return { play_id: o.playId, played_at: "", main: o.main, top3: top3.join(","), team, name: cleanName(o.name) };
}

export function parsePlays(rows: string[][]): Play[] {
  const latest = new Map<string, Play>();
  for (const r of rows.slice(1)) {
    const p = Object.fromEntries(PLAY_HEADERS.map((h, i) => [h, r[i] ?? ""])) as Play;
    if (!p.play_id || !PLAY_IDS.includes(p.main)) continue;
    const prev = latest.get(p.play_id);
    latest.set(p.play_id, prev ? { ...prev, ...p, played_at: prev.played_at, name: p.name || prev.name, team: p.team || prev.team } : p);
  }
  return [...latest.values()];
}

export function playStats(list: Play[], team = "") {
  const byMain: Record<string, number> = Object.fromEntries(PLAY_IDS.map((id) => [id, 0]));
  for (const p of list) byMain[p.main]++;
  const members = team ? list.filter((p) => p.team === team).sort((a, b) => a.played_at.localeCompare(b.played_at)).map((p) => ({ id: p.play_id.slice(-6), name: p.name, main: p.main })) : [];
  return { total: list.length, byMain, team: members };
}

export async function savePlay(store: Store, p: Play, now = new Date()) {
  const rows = await store.read(PLAY_TAB);
  if (!rows.length) await store.append(PLAY_TAB, [[...PLAY_HEADERS]]);
  await store.append(PLAY_TAB, [[p.play_id, now.toISOString(), p.main, p.top3, p.team, p.name]]);
}
