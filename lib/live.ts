import { unstable_cache } from "next/cache";
import { readConfig } from "./sheets.ts";
import { store } from "./db.ts";
import type { Config } from "./scoring.ts";
import fallback from "./default-config.json";

// Published quiz; before HR publishes anything it is the built-in default (same as the client's DEFAULT_CFG).
export async function liveConfig(): Promise<Config> {
  const c = await readConfig(store, "live");
  return c && Array.isArray(c.cultures) && c.cultures.length >= 2 ? c : (fallback as Config);
}

// Kept between requests so nobody waits for storage; publishing clears it at once (tag "quiz").
export const cachedLiveConfig = unstable_cache(liveConfig, ["live-config"], { tags: ["quiz"], revalidate: 300 });
