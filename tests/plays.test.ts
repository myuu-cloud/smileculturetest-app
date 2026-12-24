import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePlay, parsePlays, playStats, cleanName, teamName, validateTeamName, PLAY_HEADERS } from "../lib/plays.ts";

test("play input is checked", () => {
  assert.equal(validatePlay({ playId: "x", main: "wow" }), "playId required");
  assert.equal(validatePlay({ playId: "abcdefgh12", main: "<boss>" }), "main required");
  const p = validatePlay({ playId: "abcdefgh12", main: "wow", top3: ["wow", "<evil>", "speed"], team: "BAD TEAM", name: "<b>มายด์</b>" });
  assert.ok(typeof p !== "string"); assert.equal(p.top3, "wow,speed"); assert.equal(p.team, ""); assert.equal(p.name, "bมายด์/b");
  assert.equal(cleanName("a".repeat(40)).length, 24);
});
test("a later row adds the name; stats count each play once", () => {
  const rows = [[...PLAY_HEADERS],
    ["play-0001", "2026-12-22T01:00:00Z", "wow", "wow", "team01", ""],
    ["play-0002", "2026-12-22T01:01:00Z", "speed", "speed", "team01", "บอส"],
    ["play-0003", "2026-12-22T01:02:00Z", "wow", "wow", "", ""],
    ["play-0001", "2026-12-22T01:03:00Z", "wow", "wow", "team01", "พี่วาว"]];
  const s = playStats(parsePlays(rows), "team01");
  assert.equal(s.total, 3); assert.equal(s.byMain.wow, 2); assert.equal(s.byMain.speed, 1);
  assert.deepEqual(s.team.map((m) => m.name), ["พี่วาว", "บอส"]);
});
test("a team seat shows on the board but is not a public play", () => {
  const seat = validatePlay({ playId: "m-abcdef12", main: "cnewone1", team: "team01", name: "มายด์" });
  assert.ok(typeof seat !== "string"); assert.equal(seat.main, "cnewone1");
  const s = playStats(parsePlays([[...PLAY_HEADERS], ["play-0001", "1", "wow", "wow", "team01", ""], ["m-abcdef12", "2", "wow", "wow", "team01", "มายด์"], ["m-abcdef12", "3", "speed", "speed", "team01", ""]]), "team01");
  assert.equal(s.total, 1); assert.equal(s.byMain.speed, 0);
  assert.deepEqual(s.team.map((m) => [m.name, m.main]), [["", "wow"], ["มายด์", "speed"]]);
});
test("a team can be named and renamed by its own members only", () => {
  const rows = [[...PLAY_HEADERS], ["play-0001", "1", "wow", "wow", "team01", "มายด์"], ["t-team01", "2", "", "", "team01", "ทีมขนมปัง"], ["t-team02", "3", "", "", "team02", "อื่น"], ["t-team01", "4", "", "", "team01", "ทีมชานม"]];
  const list = parsePlays(rows);
  assert.equal(list.length, 1); assert.equal(playStats(list, "team01").team.length, 1);
  assert.equal(teamName(rows, "team01"), "ทีมชานม"); assert.equal(teamName(rows, "team03"), ""); assert.equal(teamName(rows, ""), "");
  assert.deepEqual(validateTeamName({ playId: "play-0001", team: "team01", teamName: " <ทีม>  ใหม่ " }, list), { team: "team01", name: "ทีม ใหม่" });
  assert.equal(validateTeamName({ playId: "play-9999", team: "team01", teamName: "x" }, list), "not in this team");
  assert.equal(validateTeamName({ playId: "play-0001", team: "team02", teamName: "x" }, list), "not in this team");
  assert.equal(validateTeamName({ playId: "play-0001", team: "team01", teamName: "  " }, list), "name required");
});
