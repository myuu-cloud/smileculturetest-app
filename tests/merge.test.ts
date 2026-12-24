import { test } from "node:test";
import assert from "node:assert/strict";
import { allAttempts, peopleCount, NO_NAME } from "../lib/merge.ts";
import { ATTEMPT_HEADERS, summarize } from "../lib/attempts.ts";
import { PLAY_HEADERS } from "../lib/plays.ts";

const att = (id: string, user: string, email: string, name: string, main: string, at: string) => ATTEMPT_HEADERS.map((h) => ({ attempt_id: id, user_id: user, email, display_name: name, main_result: main, secondary_result: main, total_score: "10", maximum_score: "20", completed_at: at, result_json: "{}", status: "completed" } as Record<string, string>)[h] ?? "");
const A = [[...ATTEMPT_HEADERS], att("att-00001", "g-1", "a@x.com", "A", "wow", "2026-12-23"), att("play-0002", "guest:dev1", "-", NO_NAME, "speed", "2026-12-24"), att("play-0004", "guest:dev1", "-", "มายด์", "smile", "2026-12-25")];
const P = [[...PLAY_HEADERS], ["play-0001", "2026-12-22", "wow", "wow,speed", "team01", "พี่วาว"], ["play-0002", "2026-12-24", "speed", "speed", "", "มายด์"], ["m-seat0001", "2026-12-24", "wow", "wow", "team01", "A"], ["t-team01", "2026-12-24", "", "", "team01", "ทีมเรา"]];

test("signed-in, guest and older /play results are one list, each play once", () => {
  const l = allAttempts(A, P);
  assert.deepEqual(l.map((a) => a.attempt_id), ["play-0001", "att-00001", "play-0002", "play-0004"]);
  assert.deepEqual(l.map((a) => a.display_name), [NO_NAME, "A", "มายด์", "มายด์"]);
  assert.equal(l[0].email, "-");
});
test("people are counted once, by their latest result", () => {
  const c = peopleCount(allAttempts(A, P));
  assert.equal(c.total, 3); assert.equal(c.byMain.wow, 2); assert.equal(c.byMain.smile, 1); assert.equal(c.byMain.speed, 0);
});
test("older /play rows have no score and do not pull the average down", () => {
  const s = summarize(allAttempts(A, P)); assert.equal(s.avgScorePct, 50); assert.equal(s.totalAttempts, 4);
});
