import { adminOrg, me, json } from "@/lib/session";
import { sheetUrl } from "@/lib/sheets";

export async function GET(req: Request) {
  const u = await me();
  if (!u) return json({ signedIn: false });
  const a = await adminOrg(req, u.email), base = { signedIn: true, name: u.name, email: u.email, image: u.image, isAdmin: !!a.org };
  if (!a.org) return json(base);
  return json({ ...base, superAdmin: a.superAdmin, org: a.org, orgs: a.orgs.map((o) => ({ slug: o.slug, name: o.name })),
    ai: !!process.env.ANTHROPIC_API_KEY, can: a.superAdmin ? { edit: true, settings: true, team: true, ai: true } : a.org.features,
    // the Sheet copy holds every organization, so only the Admin System gets the link
    ...(a.superAdmin ? { sheetUrl: sheetUrl() } : {}) });
}
