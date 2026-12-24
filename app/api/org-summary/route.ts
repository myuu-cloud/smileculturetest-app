import { json } from "@/lib/session";
import { store } from "@/lib/db";
import { tabs } from "@/lib/sheets";
import { PLAY_TAB } from "@/lib/plays";
import { usersOf } from "@/lib/attempts";
import { allAttempts } from "@/lib/merge";

// Aggregate only (latest main result per person) for the "how many people are like you" panel. No names or emails.
export async function GET() {
  const [a, p] = await Promise.all([store.read(tabs().attempts, { omit: ["answers_json", "result_json"] }), store.read(PLAY_TAB)]);
  return json({ mains: usersOf(allAttempts(a, p)).map((x) => x.latest_result) });
}
