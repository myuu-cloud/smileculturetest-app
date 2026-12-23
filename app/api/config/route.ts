import { unstable_cache } from "next/cache";
import { json } from "@/lib/session";
import { liveConfig } from "@/lib/live";

// Kept between requests so the page does not wait for the Google Sheet; publishing clears it at once (tag "quiz").
// The 5-minute limit only matters when someone edits the Config tab by hand.
const cached = unstable_cache(liveConfig, ["live-config"], { tags: ["quiz"], revalidate: 300 });

// Public: the published quiz holds no personal data and the start page shows its characters before sign-in.
export async function GET() {
  try { return json({ config: await cached() }); } catch (e) { console.error(e); return json({ error: "config unavailable" }, 503); }
}
