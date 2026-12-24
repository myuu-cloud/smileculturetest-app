import postgres from "postgres";
import { tabs, sheetStore, type ReadOpts, type Store } from "./sheets.ts";
import { ATTEMPT_HEADERS } from "./attempts.ts";
import { PLAY_HEADERS, PLAY_TAB } from "./plays.ts";
import type { Entry } from "./history.ts";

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
  const q = sql(), s = schemaName(), cols = (l: readonly string[], key: string) => l.map((c) => `${c} text not null${c === key ? "" : c === "org" ? " default 'smileculture'" : " default ''"}`).join(", ");
  await q.unsafe(`
    create schema if not exists ${s};
    create table if not exists ${s}.attempts (seq bigint generated always as identity, ${cols(ATTEMPT_HEADERS, "attempt_id")}, primary key (attempt_id));
    create index if not exists attempts_user on ${s}.attempts (user_id);
    create table if not exists ${s}.plays (seq bigint generated always as identity, ${cols(PLAY_HEADERS, "play_id")}, primary key (play_id, played_at));
    create table if not exists ${s}.config (key text primary key, value text not null);
    alter table ${s}.attempts add column if not exists org text not null default 'smileculture';
    alter table ${s}.plays add column if not exists org text not null default 'smileculture';
    create index if not exists attempts_org on ${s}.attempts (org);
    create index if not exists plays_org on ${s}.plays (org);
    alter table ${s}.config add column if not exists rev integer not null default 1, add column if not exists saved_by text not null default '', add column if not exists saved_at timestamptz not null default now();
    create table if not exists ${s}.orgs (slug text primary key, name text not null, active boolean not null default true, features text not null default '{}', created_at timestamptz not null default now());
    create table if not exists ${s}.org_admins (org text not null references ${s}.orgs (slug), email text not null, primary key (org, email));
    insert into ${s}.orgs (slug, name) values ('smileculture', 'smileCULTURE') on conflict do nothing;
    create table if not exists ${s}.history (id bigint generated always as identity primary key, at timestamptz not null default now(), org text not null, email text not null, name text not null default '', system boolean not null default false, action text not null, changes text not null default '[]');
    create index if not exists history_org on ${s}.history (org, id desc);
    alter table ${s}.history enable row level security;
    create table if not exists ${s}.meta (key text primary key, at timestamptz not null);
    alter table ${s}.attempts enable row level security;
    alter table ${s}.plays enable row level security;
    alter table ${s}.config enable row level security;
    alter table ${s}.orgs enable row level security;
    alter table ${s}.org_admins enable row level security;
    alter table ${s}.meta enable row level security;`);
}

export const dbStore: Store = {
  async read(tab, o: ReadOpts = {}) {
    const t = tableOf(tab); if (!t) return [];
    const q = sql(), cols = t.cols.filter((c) => !o.omit?.includes(c)), any = Object.entries(o.any ?? {});
    const where = q`where ${o.org ? q`org = ${o.org}` : q`true`} and (${any.length ? any.map(([k, v], i) => q`${i ? q`or` : q``} ${q(k)} = ${v}`) : q`true`})`;
    const rows = await q`select ${q([...cols])} from ${q(schemaName())}.${q(t.name)} ${where} ${t.name === "config" ? q`` : q`order by seq`}`;
    return [[...cols], ...rows.map((r) => cols.map((c) => String(r[c])))];
  },
  // a row that is already there is left alone, so a retry or a repeated import never doubles anything
  async append(tab, rows) {
    const t = tableOf(tab), body = rows.filter((r) => r[0] !== t?.cols[0]); if (!t) return;
    const q = sql();
    for (let i = 0; i < body.length; i += 500) {
      const part = body.slice(i, i + 500).map((r) => Object.fromEntries(t.cols.map((c, j) => [c, String(r[j] || (c === "org" ? "smileculture" : "")).replaceAll("\0", "")])));
      await q`insert into ${q(schemaName())}.${q(t.name)} ${q(part, ...t.cols)} on conflict do nothing`;
    }
  },
  async replace(tab) { if (tableOf(tab)) throw new Error("replace is not supported for " + tab); },
  async put(tab, key, value) {
    const t = tableOf(tab); if (t?.name !== "config") throw new Error("put is only for config");
    const q = sql();
    await q`insert into ${q(schemaName())}.config as c (key, value) values (${key}, ${value}) on conflict (key) do update set value = excluded.value, rev = c.rev + 1, saved_at = now()`;
  },
};

// Written in the same transaction as the change itself, so a change is never stored without its entry.
export const addHistory = (q: postgres.TransactionSql, e: Entry) =>
  q`insert into ${q(schemaName())}.history (org, email, name, system, action, changes) values (${e.org}, ${e.email}, ${e.name}, ${e.system}, ${e.action}, ${JSON.stringify(e.changes)})`;

// The draft carries a revision so that two admins cannot silently overwrite each other.
// rev: the revision the browser loaded (0 = none yet); null = overwrite on purpose. Returns the new revision, or null on a conflict.
// live: also publish this value under that key; entry: what to write in the history. All of it is stored, or none.
export async function saveDraft(key: string, value: string, rev: number | null, by: string, also: { live?: string; entry?: Entry } = {}): Promise<number | null> {
  return sql().begin(async (q) => {
    const t = q`${q(schemaName())}.config`;
    const insert = () => q`insert into ${t} (key, value, saved_by) values (${key}, ${value}, ${by}) on conflict do nothing returning rev`;
    const update = () => q`update ${t} set value = ${value}, rev = rev + 1, saved_by = ${by}, saved_at = now() where key = ${key} and (${rev === null} or rev = ${rev ?? 0}) returning rev`;
    let r = rev === 0 ? await insert() : await update();
    if (!r.length && rev === null) r = await insert();
    if (!r.length) return null;
    if (also.live) await q`insert into ${t} as c (key, value, saved_by) values (${also.live}, ${value}, ${by}) on conflict (key) do update set value = excluded.value, rev = c.rev + 1, saved_by = excluded.saved_by, saved_at = now()`;
    if (also.entry) await addHistory(q, also.entry);
    return r[0].rev as number;
  });
}
export async function draftInfo(key: string) {
  const [r] = await sql()`select value, rev, saved_by, saved_at from ${sql()(schemaName())}.config where key = ${key}`;
  return r ? { value: r.value as string, rev: r.rev as number, by: r.saved_by as string, at: (r.saved_at as Date).toISOString() } : null;
}

// Without a database (local development) the app still runs on the Google Sheet.
export const store: Store = dbUrl() ? dbStore : sheetStore;
