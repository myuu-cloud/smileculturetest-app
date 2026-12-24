import { test, after } from "node:test";
import assert from "node:assert/strict";
import type { Store } from "../lib/sheets.ts";

// Needs an empty Postgres: TEST_POSTGRES_URL=postgres://user:pass@localhost:5432/db npm test
const url = process.env.TEST_POSTGRES_URL;
if (url) { process.env.POSTGRES_URL = url; delete process.env.VERCEL_ENV; }
const { closeDb, createTables, dbStore, schemaName, sql } = await import("../lib/db.ts");
const { copyToSheet, dailyBackup, importSheet } = await import("../lib/backup.ts");
const { ATTEMPT_HEADERS, parseAttempts, submitAttempt } = await import("../lib/attempts.ts");
const { PLAY_HEADERS, parsePlays, savePlay, saveTeamName, teamName } = await import("../lib/plays.ts");
const { readConfig, writeConfig } = await import("../lib/sheets.ts");
const { liveQuestions } = await import("../lib/scoring.ts");
after(closeDb);

const memory = (tabs: Record<string, string[][]> = {}) => {
  const s: Store = { async read(t) { return (tabs[t] ?? []).map((r) => [...r]); }, async append(t, rows) { (tabs[t] ??= []).push(...rows.map((r) => r.map(String))); }, async replace(t, rows) { tabs[t] = rows.map((r) => r.map(String)); } };
  return { tabs, s };
};
const row = (id: string, user: string, at: string) => ATTEMPT_HEADERS.map((h) => ({ submission_id: "s-" + id, attempt_id: id, user_id: user, email: "-", display_name: "มายด์", attempt_number: "1", completed_at: at, started_at: at, created_at: at, duration_seconds: "1", total_score: "3", maximum_score: "9", main_result: "wow", secondary_result: "speed", answers_json: "{}", result_json: "{}", quiz_version: "1", status: "completed", org: "" })[h]);
const cfg = { version: 1, cultures: [{ id: "wow" }, { id: "speed" }, { id: "smile" }], questions: [{ a: "wow", b: "speed" }, { a: "wow", b: "smile" }, { a: "speed", b: "smile" }] };
const qs = liveQuestions(cfg), answers = { order: qs.map((q) => q.id), swap: Object.fromEntries(qs.map((q) => [q.id, false])), ans: Object.fromEntries(qs.map((q) => [q.id, -3])) };

test("production and other environments use separate schemas", () => {
  assert.equal(schemaName({ VERCEL_ENV: "production" } as never), "quiz");
  assert.equal(schemaName({ VERCEL_ENV: "preview" } as never), "quiz_preview");
  assert.equal(schemaName({} as never), "quiz_preview");
});

test("database: import, play, back up", { skip: !url && "TEST_POSTGRES_URL not set" }, async () => {
  await sql()`drop schema if exists quiz_preview cascade`;
  await createTables(); await createTables();
  const { tabs, s } = memory({ Attempts: [[...ATTEMPT_HEADERS], row("old-att-1", "u1", "2026-12-01T00:00:00Z")], Plays: [[...PLAY_HEADERS], ["play-0001", "2026-12-02T00:00:00Z", "wow", "wow", "team01", "บอส"]], Config: [["live", '{"b":1,', '"a":2}']] });
  await importSheet(s, dbStore); await importSheet(s, dbStore);
  assert.equal(parseAttempts(await dbStore.read("Attempts")).length, 1);
  assert.equal(JSON.stringify(await readConfig(dbStore, "live")), '{"b":1,"a":2}');

  // double click / retry: one row, and numbering continues from the imported attempts
  const go = () => submitAttempt(dbStore, { user: { id: "u1", email: "-", name: "'; drop table x;--" }, attemptId: "new-att-1", startedAt: "", answers, cfg });
  await Promise.all([go(), go()]); const again = await go();
  assert.equal(again.duplicate, true); assert.equal(again.attempt.attempt_number, "2");
  assert.equal(parseAttempts(await dbStore.read("Attempts")).length, 2);
  await assert.rejects(submitAttempt(dbStore, { user: { id: "u2", email: "-", name: "x" }, attemptId: "new-att-1", startedAt: "", answers, cfg }), /another user/);

  await savePlay(dbStore, { play_id: "play-0001", played_at: "", main: "wow", top3: "wow", team: "", name: "บอสใหม่", org: "" });
  await saveTeamName(dbStore, { team: "team01", name: "ทีมเรา" });
  const plays = await dbStore.read("Plays");
  assert.equal(teamName(plays, "team01"), "ทีมเรา"); assert.deepEqual(parsePlays(plays).map((p) => [p.name, p.team]), [["บอสใหม่", "team01"]]);
  await writeConfig(dbStore, { draft: { x: "y" } }); assert.equal((await readConfig(dbStore, "live")).a, 2);

  // a result that reached the Sheet during the switch arrives with the first backup
  tabs.Attempts.push(row("late-att-1", "u3", "2026-12-03T00:00:00Z"));
  assert.deepEqual(await dailyBackup(dbStore, s), { skipped: false, attempts: 1, plays: 2 });
  assert.deepEqual(await dailyBackup(dbStore, s), { skipped: true });
  assert.equal(parseAttempts(await dbStore.read("Attempts")).length, 3); assert.equal(tabs.Attempts.length, 4);
  assert.deepEqual(await copyToSheet(dbStore, s), { attempts: 0, plays: 0 });
  assert.equal((await readConfig(s, "live")).b, 1); assert.equal((await readConfig(s, "draft")).x, "y");

  // organizations never see each other's rows, and the same person can play in both
  const { getOrg, orgsFor, saveOrg, cleanFeatures } = await import("../lib/orgs.ts"), { draftInfo, saveDraft } = await import("../lib/db.ts");
  process.env.ADMIN_EMAILS = "boss@x.com"; process.env.SUPER_ADMIN_EMAILS = "";
  const boss = { email: "boss@x.com", name: "Boss", system: true };
  const acme = { slug: "acme", name: "Acme", active: true, features: cleanFeatures({ ai: false }), emails: ["hr@acme.com"] };
  assert.equal(await saveOrg(acme, true, boss), true); assert.equal(await saveOrg(acme, true, boss), false);
  assert.equal((await getOrg("acme"))!.features.ai, false); assert.equal(await getOrg("nope"), null);
  assert.deepEqual((await orgsFor("hr@acme.com")).map((o) => o.slug), ["acme"]); assert.deepEqual((await orgsFor("boss@x.com")).map((o) => o.slug), ["smileculture", "acme"]); assert.equal((await orgsFor("x@x.com")).length, 0);
  process.env.SUPER_ADMIN_EMAILS = "me@x.com"; assert.deepEqual((await orgsFor("boss@x.com")).map((o) => o.slug), ["smileculture"]); process.env.SUPER_ADMIN_EMAILS = "";
  const inAcme = await submitAttempt(dbStore, { user: { id: "u1", email: "-", name: "x" }, attemptId: "acme-att-1", startedAt: "", answers, cfg, org: "acme", once: true });
  assert.equal(inAcme.attempt.attempt_number, "1");
  await assert.rejects(submitAttempt(dbStore, { user: { id: "u1", email: "-", name: "x" }, attemptId: "acme-att-2", startedAt: "", answers, cfg, org: "acme", once: true }), /already played/);
  assert.equal(parseAttempts(await dbStore.read("Attempts", { org: "acme" })).length, 1); assert.equal(parseAttempts(await dbStore.read("Attempts", { org: "smileculture" })).length, 3);
  // two admins: the second save on an old revision is refused, unless they choose to replace
  assert.equal(await saveDraft("acme:draft", "{}", 0, "a"), 1); assert.equal(await saveDraft("acme:draft", "{}", 1, "a"), 2);
  assert.equal(await saveDraft("acme:draft", "{}", 1, "b"), null); assert.equal(await saveDraft("acme:draft", "{}", 0, "b"), null); assert.equal((await draftInfo("acme:draft"))!.by, "a"); assert.equal(await saveDraft("acme:draft", "{}", null, "b"), 3);
  // the history is written with the change: a refused save leaves nothing behind, and organizations stay apart
  const { readHistory, readPeople } = await import("../lib/history.ts"), entry = { org: "acme", email: "hr@acme.com", name: "H", system: false, action: "publish" as const, changes: [{ what: "x" }] };
  assert.equal(await saveDraft("acme:draft", '{"v":4}', 3, "hr@acme.com", { live: "acme:live", entry }), 4); assert.equal((await readConfig(dbStore, "acme:live")).v, 4);
  assert.equal(await saveDraft("acme:draft", '{"v":5}', 3, "hr@acme.com", { live: "acme:live", entry }), null); assert.equal((await readConfig(dbStore, "acme:live")).v, 4);
  assert.equal(await saveOrg({ ...acme, emails: ["hr@acme.com", "new@acme.com"] }, false, boss), true); assert.equal(await saveOrg({ ...acme, emails: ["hr@acme.com", "new@acme.com"] }, false, boss), true);
  const log = await readHistory({ org: "acme" });
  assert.deepEqual(log.items.map((e) => [e.email, e.action, e.system]), [["boss@x.com", "org_edit", true], ["hr@acme.com", "publish", false], ["boss@x.com", "org_create", true]]);
  assert.deepEqual(log.items[0].changes, [{ what: "เพิ่ม Admin new@acme.com" }]);
  assert.equal((await readHistory({ org: "smileculture" })).items.length, 0); assert.equal((await readHistory({ org: null, by: "hr@acme.com" })).items.length, 1); assert.equal((await readHistory({ org: null, before: log.items[0].id })).items.length, 2);
  const people = await readPeople("acme"); assert.deepEqual([people.active.map((e) => e.email), people.idle], [["boss@x.com", "hr@acme.com"], ["new@acme.com"]]);
  assert.equal((await copyToSheet(dbStore, s)).attempts, 1); assert.equal(tabs.Attempts.at(-1)!.at(-1), "acme");

  // an emptied database must not wipe the copy
  await sql()`truncate quiz_preview.attempts, quiz_preview.plays, quiz_preview.config`;
  const before = JSON.stringify(tabs); await copyToSheet(dbStore, s); assert.equal(JSON.stringify(tabs), before);
});
