import { adminOnly, json } from "@/lib/session";
import { dbUrl } from "@/lib/db";
import { readHistory, readPeople } from "@/lib/history";

// An organization's admins see their own organization; ?all=1 (every organization) is for the Admin System only.
export async function GET(req: Request) {
  const g = await adminOnly(req); if (g.res) return g.res;
  if (!dbUrl()) return json({ error: "no database" }, 503);
  const p = new URL(req.url).searchParams, all = p.get("all") === "1";
  if (all && !g.superAdmin) return json({ error: "forbidden" }, 403);
  const org = all ? null : g.org.slug, before = Number(p.get("before")) || undefined;
  const [h, people] = await Promise.all([readHistory({ org, by: p.get("by") || undefined, before }), before ? null : readPeople(org)]);
  return json({ ...h, people });
}
