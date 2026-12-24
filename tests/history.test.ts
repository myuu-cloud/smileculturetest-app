import { test } from "node:test";
import assert from "node:assert/strict";
import { diffConfig, diffOrg } from "../lib/history.ts";
import { cleanFeatures } from "../lib/orgs.ts";

const c = (id: string, name: string, more = {}) => ({ id, name, ...more }), q = (a: string, b: string, t: string, x = "x", y = "y") => ({ a, b, q: t, optA: x, optB: y });
const base = { version: 1, meta: { title: "เดิม" }, cultures: [c("a", "กล้า", { short: "" }), c("b", "ช่วย"), c("d", "ใส่ใจ")], questions: [q("a", "b", "หนึ่ง"), q("a", "d", "สอง"), q("b", "d", "", "", "")] };
const diff = (n: object) => diffConfig(base as never, { ...base, ...n } as never);

test("nothing changed: no entries, even after publishing tidies the config", () => {
  assert.deepEqual(diff({}), []);
  assert.deepEqual(diff({ version: 9, perPair: 1, cultures: base.cultures.map((x) => ({ ...x, short: x.name, strengths: [], watch: [] })), questions: [q("b", "a", "หนึ่ง", "y", "x"), q("a", "d", "สอง"), q("b", "d", "", "", "")] }), []);
});
test("what changed is named, with before and after", () => {
  assert.deepEqual(diff({ meta: { title: "ใหม่", login: "google", team: false } }), [{ what: "หัวข้อหน้าแรก", from: "เดิม", to: "ใหม่" }, { what: "การล็อกอิน", from: "ล็อกอินหรือไม่ก็ได้", to: "ต้องล็อกอิน" }, { what: "ลิงก์ทีม", from: "เปิด", to: "ปิด" }]);
  assert.deepEqual(diff({ cultures: [c("a", "กล้าลอง"), c("b", "ช่วย", { look: { style: { hair: "bun" } } }), c("e", "ไว")] }), [{ what: 'แก้ชื่อของ Culture "กล้า"', from: "กล้า", to: "กล้าลอง" }, { what: 'แต่งตัวละครของ Culture "ช่วย"' }, { what: 'เพิ่ม Culture "ไว"' }, { what: 'ลบ Culture "ใส่ใจ"' }]);
  assert.deepEqual(diff({ cultures: [base.cultures[1], base.cultures[0], base.cultures[2]] }), [{ what: "จัดลำดับ Culture ใหม่" }]);
  assert.deepEqual(diff({ questions: [q("a", "b", "หนึ่งใหม่", "x", "z"), q("a", "d", "สอง")] }), [{ what: "แก้คำถามคู่ กล้า กับ ช่วย", from: "หนึ่ง", to: "หนึ่งใหม่" }, { what: "แก้คำตอบฝั่ง ช่วย ในคู่ กล้า กับ ช่วย", from: "y", to: "z" }]);
});
test("a huge change stays short", () => {
  const many = diff({ cultures: Array.from({ length: 80 }, (_, i) => c("n" + i, "x".repeat(500))) });
  assert.equal(many.length, 61); assert.ok(JSON.stringify(many).length < 20_000);
});
test("organization changes", () => {
  const o = { name: "A", active: true, features: cleanFeatures(null), emails: ["a@a.co", "b@a.co"] };
  assert.deepEqual(diffOrg(o, { ...o, name: "B", active: false, emails: ["b@a.co", "c@a.co"], features: cleanFeatures({ ai: false }) }).map((x) => x.what), ["ชื่อองค์กร", "เพิ่ม Admin c@a.co", "ลบ Admin a@a.co", "ปิดสิทธิ์ ใช้ AI ช่วย", "ปิดไม่ให้เล่น"]);
});
