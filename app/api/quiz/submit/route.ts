import { me, json } from "@/lib/session";
import { store } from "@/lib/db";
import { cachedQuiz, orgParam } from "@/lib/live";
import { mayPlay, quizState } from "@/lib/rules";
import { validateAnswers, computeScores } from "@/lib/scoring";
import { submitAttempt } from "@/lib/attempts";
import { cleanName } from "@/lib/plays";
import { GUEST, NO_NAME } from "@/lib/merge";

const ID = /^[A-Za-z0-9-]{8,64}$/;
const no = (code: string, status: number) => json({ error: code, code }, status);

export async function POST(req: Request) {
  const b = await req.json().catch(() => null), signed = await me();
  if (!b || typeof b.attemptId !== "string" || !ID.test(b.attemptId)) return json({ error: "attemptId required" }, 400);
  const q = await cachedQuiz(orgParam(req)), cfg = q?.config; if (!q || !cfg) return no("noorg", 404);
  if (!q.org.active || quizState(cfg.meta) !== "open") return no("closed", 403);
  // a guest is one browser (random id) with a nickname; the organization's rules decide who may play
  const guest = typeof b.guest === "string" && ID.test(b.guest) ? { id: GUEST + b.guest, email: "-", name: cleanName(b.name) || NO_NAME, named: !!cleanName(b.name) } : null;
  const ok = mayPlay(cfg.meta, signed, guest); if ("code" in ok) return no(ok.code, ok.status);
  const u = ok.as === "signed" ? signed! : guest!;
  if (String(b.version ?? "") !== String(cfg.version ?? "")) return json({ error: "quiz updated", code: "stale" }, 409);
  const answers = validateAnswers(cfg, b.answers);
  if (typeof answers === "string") return json({ error: answers }, 400);
  try {
    const r = await submitAttempt(store, { user: { id: u.id, email: u.email, name: u.name }, attemptId: b.attemptId, startedAt: String(b.startedAt ?? ""), answers, cfg, org: q.org.slug, once: cfg.meta?.once === true });
    const sc = r.duplicate ? JSON.parse(r.attempt.result_json) : computeScores(cfg, answers);
    return json({ ok: true, duplicate: r.duplicate, attemptNumber: +r.attempt.attempt_number, result: { rank: sc.rank, pct: sc.pct } });
  } catch (e) {
    const { status: st, code } = e as { status?: number; code?: string };
    if (code === "once") return no("once", 409);
    console.error(e); return json({ error: st === 409 ? "conflict" : "could not save" }, st || 503);
  }
}
