import { json } from "@/lib/session";
import { dbStore, dbUrl } from "@/lib/db";
import { sheetStore } from "@/lib/sheets";
import { dailyBackup } from "@/lib/backup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called daily by Vercel Cron (vercel.json). It also keeps the free Supabase project from pausing.
// Safe without a secret: it runs at most once per 20 hours and returns only counts. Set CRON_SECRET to close it to everyone else.
export async function GET(req: Request) {
  const s = process.env.CRON_SECRET;
  if (s && req.headers.get("authorization") !== "Bearer " + s) return json({ error: "forbidden" }, 403);
  if (!dbUrl()) return json({ error: "no database" }, 503);
  try { return json({ ok: true, ...(await dailyBackup(dbStore, sheetStore)) }); }
  catch (e) { console.error("backup failed", e); return json({ error: "backup failed" }, 503); }
}
