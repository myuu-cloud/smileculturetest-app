import { parseAttempts, usersOf, type Attempt } from "./attempts.ts";
import { PLAY_IDS, isSeat, parsePlays } from "./plays.ts";

export const NO_NAME = "ไม่ระบุชื่อ", GUEST = "guest:";

// Everyone who finished, signed in or not. Two sources: Attempts, plus older /play rows that only exist in Plays.
export function allAttempts(attemptRows: string[][], playRows: string[][]): Attempt[] {
  const plays = parsePlays(playRows), name = new Map(plays.map((p) => [p.play_id, p.name])), list = parseAttempts(attemptRows), have = new Set(list.map((a) => a.attempt_id));
  // a guest may add or fix the nickname after the result was saved
  const now = list.map((a) => (a.user_id.startsWith(GUEST) && name.get(a.attempt_id) ? { ...a, display_name: name.get(a.attempt_id)! } : a));
  // those players were told only their character is kept, so their team nickname is not shown to admins
  const old = plays.filter((p) => !isSeat(p) && !have.has(p.play_id)).map((p): Attempt => { const top = p.top3.split(",").filter(Boolean);
    return { submission_id: "", attempt_id: p.play_id, user_id: "play:" + p.play_id, email: "-", display_name: NO_NAME, attempt_number: "1", started_at: p.played_at, completed_at: p.played_at, duration_seconds: "0",
      total_score: "0", maximum_score: "0", main_result: p.main, secondary_result: top[1] || p.main, answers_json: "", result_json: "{}", quiz_version: "", status: "completed", created_at: p.played_at, org: p.org }; });
  return [...now, ...old].sort((a, b) => a.completed_at.localeCompare(b.completed_at));
}

// latest result of each person, counted per Culture
export function peopleCount(list: Attempt[]) {
  const byMain: Record<string, number> = Object.fromEntries(PLAY_IDS.map((id) => [id, 0])), users = usersOf(list);
  for (const u of users) byMain[u.latest_result] = (byMain[u.latest_result] || 0) + 1;
  return { total: users.length, byMain };
}
