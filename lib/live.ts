import { unstable_cache } from "next/cache";
import { readConfig } from "./sheets.ts";
import { store } from "./db.ts";
import { HOME, getOrg, type Org } from "./orgs.ts";
import type { Config } from "./scoring.ts";
import fallback from "./default-config.json";

export const configKey = (org: string, kind: "live" | "draft") => (org === HOME ? kind : org + ":" + kind);

// Published quiz. Before the home organization publishes anything it is the built-in default (same as the client's DEFAULT_CFG);
// any other organization has no quiz until its admins publish one.
export async function liveConfig(org: string): Promise<Config | null> {
  const c = await readConfig(store, configKey(org, "live"));
  return c && Array.isArray(c.cultures) && c.cultures.length >= 2 ? c : org === HOME ? (fallback as Config) : null;
}
// Kept between requests so nobody waits for storage; publishing or changing an organization clears it at once (tag "quiz").
export const cachedQuiz = unstable_cache(async (slug: string): Promise<{ org: Org; config: Config | null } | null> => {
  const org = await getOrg(slug); if (!org) return null;
  const config = await liveConfig(slug);
  return { org, config: config && !org.features.team ? { ...config, meta: { ...config.meta, team: false } } : config };
}, ["org-quiz"], { tags: ["quiz"], revalidate: 300 });

export const orgParam = (req: Request) => new URL(req.url).searchParams.get("org") || HOME;
