import { auth } from "@/auth";
import { isSuper, orgsFor, type Org } from "./orgs.ts";

// Identity always comes from the server session, never from the request body.
export async function me() {
  const s = await auth(), u = s?.user as { id?: string; email?: string | null; name?: string | null; image?: string | null } | undefined;
  if (!u?.email || !u.id) return null;
  return { id: u.id, email: u.email.toLowerCase(), name: u.name || u.email, image: u.image || null };
}
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
export const denied = (signedIn: boolean) => json({ error: signedIn ? "forbidden" : "sign-in required" }, signedIn ? 403 : 401);

// Which organization this admin is working in: ?org=, or the first one they manage. Anything they do not manage is refused.
export async function adminOrg(req: Request, email: string): Promise<{ orgs: Org[]; org: Org | undefined; superAdmin: boolean }> {
  const want = new URL(req.url).searchParams.get("org"), orgs = await orgsFor(email);
  return { orgs, org: want ? orgs.find((o) => o.slug === want) : orgs[0], superAdmin: isSuper(email) };
}
export async function adminOnly(req: Request) {
  const u = await me(); if (!u) return { res: denied(false) };
  const a = await adminOrg(req, u.email); if (!a.org) return { res: denied(true) };
  // who to name in the history
  const by = { org: a.org.slug, email: u.email, name: u.name, system: a.superAdmin };
  // the Admin System is never limited by an organization's own switches
  return { u, by, org: a.org, superAdmin: a.superAdmin, can: (f: keyof Org["features"]) => a.superAdmin || a.org!.features[f] };
}
export async function superOnly() { const u = await me(); return u && isSuper(u.email) ? { u } : { res: denied(!!u) }; }
