import { ATTEMPT_HEADERS, USER_HEADERS, parseAttempts, summarize, summaryRows, usersOf } from "./attempts.ts";
import { allAttempts } from "./merge.ts";
import { PLAY_HEADERS, PLAY_TAB } from "./plays.ts";
import { schemaName, sql } from "./db.ts";
import { readConfig, tabs, writeConfig, type Store } from "./sheets.ts";

// Google Sheet -> database. Safe to repeat: rows and settings that already exist in the database are kept.
export async function importSheet(sheet: Store, db: Store) {
  const T = tabs(), [a, p] = [await sheet.read(T.attempts), await sheet.read(PLAY_TAB)], list = parseAttempts(a), plays = p.slice(1).filter((r) => r[0]);
  await db.append(T.attempts, list.map((x) => ATTEMPT_HEADERS.map((h) => x[h] ?? "")));
  await db.append(PLAY_TAB, plays);
  for (const k of ["live", "draft"] as const) {
    if (await readConfig(db, k)) continue;
    const c = await readConfig(sheet, k); if (c) await writeConfig(db, { [k]: c });
  }
  return { attempts: list.length, plays: plays.length };
}

// Database -> Google Sheet. Results are only ever added, so an empty or damaged database cannot wipe the copy.
export async function copyToSheet(db: Store, sheet: Store) {
  const T = tabs(), a = await db.read(T.attempts), p = await db.read(PLAY_TAB), sa = await sheet.read(T.attempts), sp = await sheet.read(PLAY_TAB);
  const col = Math.max(0, (sa[0] ?? []).indexOf("attempt_id")), haveA = new Set(sa.map((r) => r[sa.length ? col : 1])), key = (r: string[]) => r[0] + "|" + r[1], haveP = new Set(sp.map(key));
  const newA = a.slice(1).filter((r) => !haveA.has(r[1])), newP = p.slice(1).filter((r) => !haveP.has(key(r)));
  // sheets made before organizations existed lack the last column's title
  if (sa.length && !sa[0].includes("org")) await sheet.header?.(T.attempts, [...ATTEMPT_HEADERS]);
  if (sp.length && !sp[0].includes("org")) await sheet.header?.(PLAY_TAB, [...PLAY_HEADERS]);
  if (newA.length) await sheet.append(T.attempts, [...(sa.length ? [] : [[...ATTEMPT_HEADERS]]), ...newA]);
  if (newP.length) await sheet.append(PLAY_TAB, [...(sp.length ? [] : [[...PLAY_HEADERS]]), ...newP]);
  const list = allAttempts(a, p);
  if (list.length) {
    const live = (await readConfig(db, "live")) as { cultures?: { id: string; name?: string }[] } | null, names = Object.fromEntries((live?.cultures ?? []).map((c) => [c.id, c.name || c.id]));
    await sheet.replace(T.users, [[...USER_HEADERS], ...usersOf(list).map((x) => USER_HEADERS.map((h) => x[h]))]);
    await sheet.replace(T.summary, summaryRows(summarize(list), names));
  }
  const cfg: Record<string, unknown> = {};
  for (const [k, v] of (await db.read(T.config)).slice(1)) cfg[k] = JSON.parse(v);
  if (Object.keys(cfg).length) await writeConfig(sheet, cfg);
  return { attempts: newA.length, plays: newP.length };
}

const claim = async (key: string, hours: number) =>
  (await sql()`insert into ${sql()(schemaName())}.meta as m (key, at) values (${key}, now()) on conflict (key) do update set at = now() where m.at < now() - ${hours + " hours"}::interval returning key`).length > 0;
const release = (key: string) => sql()`delete from ${sql()(schemaName())}.meta where key = ${key}`;

// At most one run per 20 hours, whoever calls it.
export async function dailyBackup(db: Store, sheet: Store) {
  if (!(await claim("backup", 20))) return { skipped: true };
  try {
    // the first run also picks up results that reached the Sheet while the switch to the database was being deployed
    const first = await claim("final_import", 24 * 36500);
    if (first) try { await importSheet(sheet, db); } catch (e) { await release("final_import"); throw e; }
    return { skipped: false, ...(await copyToSheet(db, sheet)) };
  } catch (e) { await release("backup"); throw e; }
}
