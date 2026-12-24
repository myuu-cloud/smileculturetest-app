import { revalidateTag } from "next/cache";
import { adminOnly, json } from "@/lib/session";
import { writeConfig } from "@/lib/sheets";
import { store, dbUrl, draftInfo, saveDraft } from "@/lib/db";
import { configKey, liveConfig } from "@/lib/live";
import { applyLocks } from "@/lib/rules";
import { diffConfig } from "@/lib/history";
import { checkConfig } from "@/lib/validate";

export async function POST(req: Request) {
  const g = await adminOnly(req); if (g.res) return g.res;
  const body = await req.json().catch(() => null), key = configKey(g.org.slug, "draft");
  const prev = dbUrl() ? await draftInfo(key) : null, old = prev && JSON.parse(prev.value);
  let next = body?.config, err = checkConfig(next, true);
  if (err) return json({ error: err }, 400);
  if (dbUrl() && !g.superAdmin) { next = applyLocks(next, old, g.org.features); err = checkConfig(next, true); if (err) return json({ error: err }, 400); }
  // keep the version the admin's page already applied, so their own next submit is not rejected as stale
  const v = next.version, live = { ...next, version: Number.isFinite(v) && v > 0 ? v : Date.now() };
  let rev: number | null = 0;
  if (dbUrl()) {
    rev = await saveDraft(key, JSON.stringify(live), body.rev === null ? null : Number(body.rev) || 0, g.u.email,
      { live: configKey(g.org.slug, "live"), entry: { ...g.by, action: "publish", changes: diffConfig(old ?? (await liveConfig(g.org.slug)), live) } });
    if (rev === null) { const d = await draftInfo(key); return json({ error: "someone else saved first", code: "conflict", by: d?.by, at: d?.at }, 409); }
  } else await writeConfig(store, { live, draft: live });
  revalidateTag("quiz");
  return json({ ok: true, version: live.version, rev });
}
