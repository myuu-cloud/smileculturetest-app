import { json } from "@/lib/session";
import { sheetStore, tabs } from "@/lib/sheets";
import { PLAY_TAB } from "@/lib/plays";
import { usersOf } from "@/lib/attempts";
import { allAttempts } from "@/lib/merge";

// Aggregate only (latest main result per person) for the "how many people are like you" panel. No names or emails.
export async function GET() {
  const [a, p] = await Promise.all([sheetStore.read(tabs().attempts), sheetStore.read(PLAY_TAB)]);
  return json({ mains: usersOf(allAttempts(a, p)).map((x) => x.latest_result) });
}
