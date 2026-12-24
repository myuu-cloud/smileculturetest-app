import postgres from "postgres";
import { tabs, sheetStore, type ReadOpts, type Store } from "./sheets.ts";
import { ATTEMPT_HEADERS } from "./attempts.ts";
import { PLAY_HEADERS, PLAY_TAB } from "./plays.ts";

// Supabase Postgres (server-only). Vercel's Supabase integration sets POSTGRES_URL.
// Production and everything else use separate schemas, so a preview or a local run never touches real results.
// These schemas are not exposed by Supabase's public REST API, and RLS is on with no policies as a second lock.
export const dbUrl = () => process.env.POSTGRES_URL || "";
export const schemaName = (env = process.env) => (env.VERCEL_ENV === "production" ? "quiz" : "quiz_preview");

let client: postgres.Sql | null = null;
export function sql() {
  if (client) return client;
  const u = new URL(dbUrl()), local = /^(localhost|127\.0\.0\.1)$/.test(u.hostname);
  u.search = ""; // the integration adds parameters (sslmode, supa) that the driver would send on to Postgres
  // prepare: false is required by Supabase's transaction pooler
  client = postgres(u.toString(), { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10, ssl: local ? false : "require", onnotice: () => {} });
  return client;
}
export const closeDb = async () => { await client?.end(); client = null; };

type Table = { name: string; cols: readonly string[] };
function tableOf(tab: string): Table | null {
  const T = tabs();
  if (tab === T.attempts) return { name: "attempts", cols: ATTEMPT_HEADERS };
  if (tab === PLAY_TAB) return { name: "plays", cols: PLAY_HEADERS };
  if (tab === T.config) return { name: "config", cols: ["key", "value"] };
  return null; // Users and Summary are worked out from attempts; only the Google Sheet copy stores them
}

// Values stay text, exactly as the Sheet held them (ISO dates sort correctly as text).
export async function createTables() {
  const q = sql(), s = schemaName(), cols = (l: readonly string[], key: string) => l.map((c) => `${c} text not null${c === key ? "" : " default ''"}`).join(", ");
  await q.unsafe(`
    create schema if not exists ${s};
    create table if not exists ${s}.attempts (seq bigint generated always as identity, ${cols(ATTEMPT_HEADERS, "attempt_id")}, primary key (attempt_id));
    create index if not exists attempts_user on ${s}.attempts (user_id);
    create table if not exists ${s}.plays (seq bigint generated always as identity, ${cols(PLAY_HEADERS, "play_id")}, primary key (play_id, played_at));
    create table if not exists ${s}.config (key text primary key, value text not null);
    create table if not exists ${s}.meta (key text primary key, at timestamptz not null);
    alter table ${s}.attempts enable row level security;
    alter table ${s}.plays enable row level security;
    alter table ${s}.config enable row level security;
    alter table ${s}.meta enable row level security;`);
}

export const dbStore: Store = {
  async read(tab, o: ReadOpts = {}) {
    const t = tableOf(tab); if (!t) return [];
    const q = sql(), cols = t.cols.filter((c) => !o.omit?.includes(c)), any = Object.entries(o.any ?? {});
    const where = any.length ? q`where ${any.map(([k, v], i) => q`${i ? q`or` : q``} ${q(k)} = ${v}`)}` : q``;
    const rows = await q`select ${q([...cols])} from ${q(schemaName())}.${q(t.name)} ${where} ${t.name === "config" ? q`` : q`order by seq`}`;
    return [[...cols], ...rows.map((r) => cols.map((c) => String(r[c])))];
  },
  // a row that is already there is left alone, so a retry or a repeated import never doubles anything
  async append(tab, rows) {
    const t = tableOf(tab), body = rows.filter((r) => r[0] !== t?.cols[0]); if (!t) return;
    const q = sql();
    for (let i = 0; i < body.length; i += 500) {
      const part = body.slice(i, i + 500).map((r) => Object.fromEntries(t.cols.map((c, j) => [c, String(r[j] ?? "").replaceAll("\0", "")])));
      await q`insert into ${q(schemaName())}.${q(t.name)} ${q(part, ...t.cols)} on conflict do nothing`;
    }
  },
  async replace(tab) { if (tableOf(tab)) throw new Error("replace is not supported for " + tab); },
  async put(tab, key, value) {
    const t = tableOf(tab); if (t?.name !== "config") throw new Error("put is only for config");
    const q = sql();
    await q`insert into ${q(schemaName())}.config (key, value) values (${key}, ${value}) on conflict (key) do update set value = excluded.value`;
  },
};

// Without a database (local development) the app still runs on the Google Sheet.
export const store: Store = dbUrl() ? dbStore : sheetStore;
