import { addHistory, dbUrl, schemaName, sql } from "./db.ts";
import { diffOrg, type Entry } from "./history.ts";
import { isAdminEmail } from "./access.ts";

// Each organization has its own quiz, link (/q/<slug>), results and admins. The original site is the home organization.
export const HOME = "smileculture";
export const SLUG = /^[a-z0-9](?:-?[a-z0-9]){1,29}$/;
// What the Admin System lets an organization's admins do. Everything is on unless switched off.
export const FEATURES = ["edit", "settings", "team", "ai"] as const;
export type Features = Record<(typeof FEATURES)[number], boolean>;
export type Org = { slug: string; name: string; active: boolean; features: Features };

export const cleanFeatures = (x: unknown): Features => Object.fromEntries(FEATURES.map((k) => [k, (x as Record<string, unknown> | null)?.[k] !== false])) as Features;
export const cleanEmails = (x: unknown): string[] => [...new Set((Array.isArray(x) ? x.join(",") : String(x ?? "")).toLowerCase().split(/[,;\s]+/).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))].slice(0, 50);
const homeOnly: Org = { slug: HOME, name: "smileCULTURE", active: true, features: cleanFeatures(null) };
const toOrg = (r: Record<string, unknown>): Org => ({ slug: String(r.slug), name: String(r.name), active: r.active === true, features: cleanFeatures(JSON.parse(String(r.features || "{}"))) });
const T = (name: string) => { const q = sql(); return q`${q(schemaName())}.${q(name)}`; };

export async function getOrg(slug: string): Promise<Org | null> {
  if (slug === HOME && !dbUrl()) return homeOnly;
  if (!SLUG.test(slug) || !dbUrl()) return null;
  const [r] = await sql()`select * from ${T("orgs")} where slug = ${slug}`;
  return r ? toOrg(r) : null;
}
// SUPER_ADMIN_EMAILS sees every organization; until it is set, ADMIN_EMAILS does. ADMIN_EMAILS always manages the home organization.
export const isSuper = (email: string) => isAdminEmail(email, process.env.SUPER_ADMIN_EMAILS || process.env.ADMIN_EMAILS || "");
export async function orgsFor(email: string): Promise<Org[]> {
  const sup = isSuper(email), home = sup || isAdminEmail(email);
  if (!dbUrl()) return home ? [homeOnly] : [];
  const rows = await sql()`select * from ${T("orgs")} where ${sup} or (${home} and slug = ${HOME}) or slug in (select org from ${T("org_admins")} where email = ${email.toLowerCase()}) order by slug <> ${HOME}, name`;
  return rows.map(toOrg);
}

export async function listOrgs() {
  const rows = await sql()`select o.*, (select count(distinct user_id) from ${T("attempts")} a where a.org = o.slug and a.status = 'completed')::int as people,
    (select max(completed_at) from ${T("attempts")} a where a.org = o.slug) as last_at,
    exists (select 1 from ${T("config")} c where c.key = case when o.slug = ${HOME} then 'live' else o.slug || ':live' end) as published,
    array(select email from ${T("org_admins")} m where m.org = o.slug order by email) as emails
    from ${T("orgs")} o order by o.slug <> ${HOME}, o.created_at desc`;
  return rows.map((r) => ({ ...toOrg(r), people: r.people as number, lastAt: (r.last_at as string) || "", published: r.published === true || r.slug === HOME, emails: r.emails as string[] }));
}
export async function saveOrg(o: { slug: string; name: string; active: boolean; features: Features; emails: string[] }, create: boolean, by: Pick<Entry, "email" | "name" | "system">) {
  return sql().begin(async (q) => {
    const t = (n: string) => q`${q(schemaName())}.${q(n)}`, f = JSON.stringify(o.features);
    const [was] = await q`select * from ${t("orgs")} where slug = ${o.slug} for update`, emails = (await q`select email from ${t("org_admins")} where org = ${o.slug} order by email`).map((x) => String(x.email));
    const r = create
      ? await q`insert into ${t("orgs")} (slug, name, active, features) values (${o.slug}, ${o.name}, ${o.active}, ${f}) on conflict do nothing returning slug`
      : await q`update ${t("orgs")} set name = ${o.name}, active = ${o.active}, features = ${f} where slug = ${o.slug} returning slug`;
    if (!r.length) return false;
    await q`delete from ${t("org_admins")} where org = ${o.slug}`;
    if (o.emails.length) await q`insert into ${t("org_admins")} ${q(o.emails.map((email) => ({ org: o.slug, email })))}`;
    const changes = diffOrg(create ? null : { ...toOrg(was), emails }, o);
    if (create || changes.length) await addHistory(q, { ...by, org: o.slug, action: create ? "org_create" : "org_edit", changes });
    return true;
  });
}
