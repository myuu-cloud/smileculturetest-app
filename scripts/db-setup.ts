// Runs before every build: creates the tables and copies in anything the database does not have yet from the Google Sheet.
// If the database cannot be reached the build fails, and Vercel keeps serving the previous version.
import { closeDb, createTables, dbStore, dbUrl, schemaName, sql } from "../lib/db.ts";
import { importSheet } from "../lib/backup.ts";
import { sheetStore } from "../lib/sheets.ts";

if (!dbUrl()) {
  if (process.env.VERCEL_ENV === "production") { console.error("POSTGRES_URL is missing: connect Supabase to this Vercel project"); process.exit(1); }
  console.log("No POSTGRES_URL: using the Google Sheet"); process.exit(0);
}
await createTables();
const [done] = await sql()`select 1 from ${sql()(schemaName())}.meta where key = 'final_import'`;
if (done) console.log("Database ready");
else if (process.env.GOOGLE_SHEETS_SPREADSHEET_ID) console.log("Database ready; read from the Sheet:", await importSheet(sheetStore, dbStore));
else if (process.env.VERCEL_ENV === "production") { console.error("GOOGLE_SHEETS_SPREADSHEET_ID is missing: existing results cannot be copied"); process.exit(1); }
await closeDb();
