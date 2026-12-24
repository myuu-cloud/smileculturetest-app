import { json } from "@/lib/session";
import { cachedQuiz, orgParam } from "@/lib/live";
import { quizState } from "@/lib/rules";

// Public: the published quiz holds no personal data and the start page shows its characters before sign-in.
export async function GET(req: Request) {
  try {
    const q = await cachedQuiz(orgParam(req)); if (!q) return json({ error: "not found", code: "noorg" }, 404);
    return json({ config: q.config, org: { slug: q.org.slug, name: q.org.name }, state: !q.org.active ? "closed" : !q.config ? "unpublished" : quizState(q.config.meta) });
  } catch (e) { console.error(e); return json({ error: "config unavailable" }, 503); }
}
