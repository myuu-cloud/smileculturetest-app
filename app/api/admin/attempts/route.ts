import { adminOnly, json } from "@/lib/session";
import { store } from "@/lib/db";
import { tabs, sheetUrl } from "@/lib/sheets";
import { usersOf, summarize } from "@/lib/attempts";
import { PLAY_TAB } from "@/lib/plays";
import { allAttempts } from "@/lib/merge";

export async function GET(req: Request) {
  const g = await adminOnly(req); if (g.res) return g.res;
  const [a, p] = await Promise.all([store.read(tabs().attempts, { org: g.org.slug, omit: ["answers_json"] }), store.read(PLAY_TAB, { org: g.org.slug })]), list = allAttempts(a, p);
  return json({ sheetUrl: g.superAdmin ? sheetUrl() : null, summary: summarize(list), users: usersOf(list),
    attempts: list.map((a) => ({ attemptId: a.attempt_id, userId: a.user_id, email: a.email, name: a.display_name, attemptNumber: +a.attempt_number, startedAt: a.started_at, completedAt: a.completed_at,
      durationSeconds: +a.duration_seconds, score: +a.total_score, maxScore: +a.maximum_score, main: a.main_result, sub: a.secondary_result, version: a.quiz_version, pct: (JSON.parse(a.result_json || "{}").pct) || {} })) });
}
