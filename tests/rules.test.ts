import { test } from "node:test";
import assert from "node:assert/strict";
import { applyLocks, mayPlay, quizState } from "../lib/rules.ts";
import { SLUG, cleanEmails, cleanFeatures } from "../lib/orgs.ts";

test("opening and closing days follow Bangkok time, closing day included", () => {
  const at = (s: string) => new Date(s), m = { opens: "2026-12-24", closes: "2026-12-25" };
  assert.equal(quizState(m, at("2026-12-23T16:59:00Z")), "soon"); assert.equal(quizState(m, at("2026-12-23T17:00:00Z")), "open");
  assert.equal(quizState(m, at("2026-12-25T16:59:00Z")), "open"); assert.equal(quizState(m, at("2026-12-25T17:00:00Z")), "closed");
  assert.equal(quizState({}), "open"); assert.equal(quizState(undefined), "open");
});
test("who may play", () => {
  const s = { email: "a@Co.com" }, g = { email: "-", named: false };
  assert.deepEqual(mayPlay({}, null, g), { as: "guest" }); assert.deepEqual(mayPlay({}, s, g), { as: "signed" }); assert.deepEqual(mayPlay({ login: "guest" }, s, g), { as: "guest" });
  assert.equal((mayPlay({ login: "google" }, null, g) as { code: string }).code, "signin");
  assert.deepEqual(mayPlay({ login: "domain", domains: "@co.com, co.th" }, s, g), { as: "signed" });
  assert.equal((mayPlay({ login: "domain", domains: "co.com" }, { email: "a@evil-co.com" }, g) as { code: string }).code, "domain");
  assert.equal((mayPlay({ login: "domain" }, s, null) as { code: string }).code, "domain");
  assert.equal((mayPlay({ nameReq: true }, null, g) as { code: string }).code, "name"); assert.deepEqual(mayPlay({ nameReq: true }, null, { ...g, named: true }), { as: "guest" });
});
test("locked parts keep their earlier value", () => {
  const prev = { cultures: [{ id: "a" }], questions: [], meta: { login: "google", title: "old" } }, next = { cultures: [{ id: "b" }], questions: [], meta: { once: true, title: "new" } };
  assert.deepEqual(applyLocks(next, prev, cleanFeatures({ edit: false, settings: false })), { cultures: [{ id: "a" }], questions: [], perPair: undefined, meta: { login: "google", title: "new" } });
  assert.deepEqual(applyLocks(next, prev, cleanFeatures({})), next);
});
test("organization input", () => {
  for (const ok of ["acme", "a1", "smile-foods"]) assert.ok(SLUG.test(ok)); for (const bad of ["A", "a", "-a", "a--b", "a/b", "a:b", "ก"]) assert.ok(!SLUG.test(bad));
  assert.deepEqual(cleanEmails("HR@a.com, hr@a.com\nx b@c.co.th"), ["hr@a.com", "b@c.co.th"]);
});
