import { revalidateTag } from "next/cache";
import { json, superOnly } from "@/lib/session";
import { dbUrl, saveDraft } from "@/lib/db";
import { ACCESS_KEYS } from "@/lib/rules";
import { configKey, liveConfig } from "@/lib/live";
import { HOME, SLUG, cleanEmails, cleanFeatures, listOrgs, saveOrg } from "@/lib/orgs";

// Admin System only: every organization, its admins and what they may do.
export async function GET() {
  const g = await superOnly(); if (g.res) return g.res;
  if (!dbUrl()) return json({ error: "no database" }, 503);
  return json({ orgs: await listOrgs() });
}
export async function POST(req: Request) {
  const g = await superOnly(); if (g.res) return g.res;
  if (!dbUrl()) return json({ error: "no database" }, 503);
  const b = await req.json().catch(() => null), slug = String(b?.slug ?? ""), name = String(b?.name ?? "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 60), create = b?.create === true;
  if (!SLUG.test(slug)) return json({ error: "bad slug", code: "slug" }, 400);
  if (!name) return json({ error: "name required", code: "name" }, 400);
  const ok = await saveOrg({ slug, name, active: slug === HOME || b.active !== false, features: cleanFeatures(b.features), emails: cleanEmails(b.emails) }, create, { email: g.u.email, name: g.u.name, system: true });
  if (!ok) return json({ error: create ? "slug taken" : "not found", code: create ? "taken" : "noorg" }, create ? 409 : 404);
  if (create) {
    // starts as a copy of the smileCULTURE quiz; later changes to either one never touch the other
    const c = (await liveConfig(HOME))!, meta: Record<string, unknown> = { ...c.meta, brand: name, title: "ในทีมนี้ คุณคือมนุษย์ออฟฟิศแบบไหน?", sub: "ห้าโมงเย็นวันศุกร์ หัวหน้าทักมาแบบนี้ คุณจะตอบยังไง?" };
    for (const k of ACCESS_KEYS) delete meta[k];
    await saveDraft(configKey(slug, "draft"), JSON.stringify({ ...c, version: 0, meta }), 0, g.u.email);
  }
  revalidateTag("quiz");
  return json({ orgs: await listOrgs() });
}
