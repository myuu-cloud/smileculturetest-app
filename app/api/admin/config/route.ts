import { adminOnly, json } from "@/lib/session";
import { readConfig, writeConfig } from "@/lib/sheets";
import { store, dbUrl, draftInfo, saveDraft } from "@/lib/db";
import { configKey, liveConfig } from "@/lib/live";
import { applyLocks } from "@/lib/rules";
import { diffConfig } from "@/lib/history";
import { checkConfig } from "@/lib/validate";

export async function GET(req: Request) {
  const g = await adminOnly(req); if (g.res) return g.res;
  const key = configKey(g.org.slug, "draft");
  if (!dbUrl()) return json({ config: await readConfig(store, key) });
  const d = await draftInfo(key);
  return json({ config: d ? JSON.parse(d.value) : null, rev: d?.rev ?? 0 });
}
export async function PUT(req: Request) {
  const g = await adminOnly(req); if (g.res) return g.res;
  const body = await req.json().catch(() => null), err = checkConfig(body?.config, false);
  if (err) return json({ error: err }, 400);
  const key = configKey(g.org.slug, "draft");
  if (!dbUrl()) { await writeConfig(store, { [key]: body.config }); return json({ ok: true }); }
  const prev = await draftInfo(key), old = prev && JSON.parse(prev.value), next = g.superAdmin ? body.config : applyLocks(body.config, old, g.org.features);
  // before the first save the home organization shows its published quiz, so that is what the change is measured from
  const changes = diffConfig(old ?? (await liveConfig(g.org.slug)), next);
  // body.rev: the revision this page loaded; null only when the admin chose to replace someone else's save
  const rev = await saveDraft(key, JSON.stringify(next), body.rev === null ? null : Number(body.rev) || 0, g.u.email, changes.length ? { entry: { ...g.by, action: "save", changes } } : {});
  if (rev === null) { const d = await draftInfo(key); return json({ error: "someone else saved first", code: "conflict", by: d?.by, at: d?.at }, 409); }
  return json({ ok: true, rev });
}
