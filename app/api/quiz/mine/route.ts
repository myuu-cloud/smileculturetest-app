import { me, json, denied } from "@/lib/session";
import { store } from "@/lib/db";
import { tabs } from "@/lib/sheets";
import { orgParam } from "@/lib/live";
import { parseAttempts } from "@/lib/attempts";

// The signed-in user's own attempts only.
export async function GET(req: Request) {
  const u = await me(); if (!u) return denied(false);
  const mine = parseAttempts(await store.read(tabs().attempts, { org: orgParam(req), omit: ["answers_json"], any: { user_id: u.id } })).filter((a) => a.user_id === u.id)
    .map((a) => ({ attemptNumber: +a.attempt_number, completedAt: a.completed_at, version: a.quiz_version, result: JSON.parse(a.result_json || "{}") }));
  return json({ attempts: mine });
}
