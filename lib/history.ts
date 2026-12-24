import type { Config } from "./scoring.ts";
import { FEATURES, HOME, type Features } from "./orgs.ts";
import { adminList } from "./access.ts";
import { schemaName, sql } from "./db.ts";

// Who changed what. One entry per save; `changes` says what is different from the version before it.
export type Change = { what: string; from?: string; to?: string };
export type Action = "save" | "publish" | "org_create" | "org_edit";
export type Entry = { org: string; email: string; name: string; system: boolean; action: Action; changes: Change[] };

const MAX = 60, cut = (s: string) => (s.length > 160 ? s.slice(0, 159) + "…" : s);
const text = (v: unknown): string => (v === undefined || v === null || v === false ? "" : Array.isArray(v) ? v.map(text).filter(Boolean).join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v).trim());
type Obj = Record<string, unknown>;

const CULTURE: Record<string, string> = { name: "ชื่อ", nameTh: "ชื่อไทย", short: "ชื่อย่อ", def: "ความหมาย", shortDef: "ความหมายสั้น", nick: "ฉายา", desc: "คำอธิบายผล", strengths: "จุดแข็ง", watch: "สิ่งที่ควรระวัง", subs: "หัวข้อย่อย", tags: "คำใกล้เคียง", color: "สี" };
const LOOK = ["char", "look"], INTERNAL = ["id", "colorAuto"];
const LOGIN: Record<string, string> = { "": "ล็อกอินหรือไม่ก็ได้", both: "ล็อกอินหรือไม่ก็ได้", guest: "ไม่ต้องล็อกอิน", google: "ต้องล็อกอิน", domain: "เฉพาะอีเมลบริษัท" };
const yes = (on: string, off: string) => (v: unknown) => (v ? on : off);
const META: Record<string, [string, ((v: unknown) => string)?]> = {
  brand: ["ชื่อองค์กรบนหน้าแรก"], title: ["หัวข้อหน้าแรก"], sub: ["คำโปรยหน้าแรก"], scene: ["ฉากพื้นหลัง", (v) => text(v) || "minimal"],
  login: ["การล็อกอิน", (v) => LOGIN[text(v)] ?? text(v)], first: ["ปุ่มหลัก", (v) => (v === "google" ? "เข้าสู่ระบบด้วย Google" : "เริ่มเล่น")], domains: ["โดเมนอีเมลบริษัท"],
  nameReq: ["ชื่อเล่น", yes("ต้องใส่", "ข้ามได้")], once: ["เล่นซ้ำ", yes("เล่นได้ครั้งเดียว", "เล่นกี่ครั้งก็ได้")], team: ["ลิงก์ทีม", (v) => (v === false ? "ปิด" : "เปิด")],
  opens: ["วันเริ่มรับคำตอบ"], closes: ["วันสุดท้ายที่รับคำตอบ"],
};

export function diffConfig(prev: Config | null, next: Config): Change[] {
  const out: Change[] = [], a = (prev ?? { cultures: [], questions: [] }) as unknown as Obj, b = next as unknown as Obj;
  const add = (what: string, from?: string, to?: string) => out.push({ what, ...(from ? { from: cut(from) } : {}), ...(to ? { to: cut(to) } : {}) });
  const ca = (a.cultures ?? []) as Obj[], cb = (b.cultures ?? []) as Obj[], title = (c?: Obj) => `"${cut(text(c?.name) || text(c?.nameTh) || "ไม่มีชื่อ")}"`;
  for (const c of cb) {
    const p = ca.find((x) => x.id === c.id);
    if (!p) { add("เพิ่ม Culture " + title(c)); continue; }
    // publishing fills an empty short name with the full one; that is not an edit
    const val = (x: Obj, k: string) => (k === "short" && text(x.short) === text(x.name) ? "" : text(x[k]));
    let look = false;
    for (const k of new Set([...Object.keys(p), ...Object.keys(c)])) {
      if (INTERNAL.includes(k) || text(p[k]) === text(c[k]) || val(p, k) === val(c, k)) continue;
      if (LOOK.includes(k) || !CULTURE[k]) look = true; else add(`แก้${CULTURE[k]}ของ Culture ${title(k === "name" ? p : c)}`, val(p, k), val(c, k));
    }
    if (look) add("แต่งตัวละครของ Culture " + title(c));
  }
  for (const p of ca) if (!cb.some((c) => c.id === p.id)) add("ลบ Culture " + title(p));
  const both = (l: Obj[], other: Obj[]) => l.map((c) => c.id).filter((id) => other.some((o) => o.id === id)).join();
  if (both(ca, cb) !== both(cb, ca)) add("จัดลำดับ Culture ใหม่");

  // a question belongs to a pair of Cultures; the pair may be stored either way round
  const index = (list: Obj[]) => { const n: Record<string, number> = {}, m = new Map<string, Obj>();
    for (const q of list) { const flip = String(q.a) > String(q.b), pair = flip ? `${q.b}|${q.a}` : `${q.a}|${q.b}`, k = pair + "|" + (n[pair] = (n[pair] ?? 0) + 1);
      const v = { a: flip ? q.b : q.a, b: flip ? q.a : q.b, q: text(q.q), x: text(flip ? q.optB : q.optA), y: text(flip ? q.optA : q.optB) }; if (v.q || v.x || v.y) m.set(k, v); }
    return m; };
  const qa = index((a.questions ?? []) as Obj[]), qb = index((b.questions ?? []) as Obj[]), named = (id: unknown) => text(([...cb, ...ca].find((c) => c.id === id) ?? {}).name) || "ไม่มีชื่อ";
  const pair = (q: Obj) => `คู่ ${cut(named(q.a))} กับ ${cut(named(q.b))}`, added = [...qb].filter(([k]) => !qa.has(k)), gone = [...qa].filter(([k]) => !qb.has(k));
  for (const [k, q] of qb) { const p = qa.get(k); if (!p) continue;
    if (p.q !== q.q) add("แก้คำถาม" + pair(q), text(p.q), text(q.q));
    if (p.x !== q.x) add(`แก้คำตอบฝั่ง ${cut(named(q.a))} ใน${pair(q)}`, text(p.x), text(q.x));
    if (p.y !== q.y) add(`แก้คำตอบฝั่ง ${cut(named(q.b))} ใน${pair(q)}`, text(p.y), text(q.y)); }
  if (added.length > 3) add(`เพิ่มคำถาม ${added.length} ข้อ`); else for (const [, q] of added) add("เพิ่มคำถาม" + pair(q), "", text(q.q));
  if (gone.length > 3) add(`ลบคำถาม ${gone.length} ข้อ`); else for (const [, q] of gone) add("ลบคำถาม" + pair(q), text(q.q));
  const per = (c: Obj) => Number(c.perPair) || 1; if (prev && per(a) !== per(b)) add("จำนวนข้อต่อคู่", String(per(a)), String(per(b)));

  const ma = (a.meta ?? {}) as Obj, mb = (b.meta ?? {}) as Obj;
  for (const [k, [label, say = text]] of Object.entries(META)) if (say(ma[k]) !== say(mb[k])) add(label, say(ma[k]), say(mb[k]));
  return out.length > MAX ? [...out.slice(0, MAX), { what: `และอีก ${out.length - MAX} รายการ` }] : out;
}

const FEATURE: Record<(typeof FEATURES)[number], string> = { edit: "แก้ Culture ตัวละคร และคำถาม", settings: "ตั้งค่าการเข้าเล่น", team: "ใช้ลิงก์ทีม", ai: "ใช้ AI ช่วย" };
type OrgState = { name: string; active: boolean; features: Features; emails: string[] };
export function diffOrg(prev: OrgState | null, next: OrgState): Change[] {
  const out: Change[] = [], had = prev?.emails ?? [];
  if (prev && prev.name !== next.name) out.push({ what: "ชื่อองค์กร", from: prev.name, to: next.name });
  for (const e of next.emails) if (!had.includes(e)) out.push({ what: "เพิ่ม Admin " + e });
  for (const e of had) if (!next.emails.includes(e)) out.push({ what: "ลบ Admin " + e });
  for (const k of FEATURES) if ((prev?.features[k] ?? true) !== next.features[k]) out.push({ what: `${next.features[k] ? "เปิด" : "ปิด"}สิทธิ์ ${FEATURE[k]}` });
  if (prev && prev.active !== next.active) out.push({ what: next.active ? "เปิดให้เล่น" : "ปิดไม่ให้เล่น" });
  return out;
}

const T = (n: string) => { const q = sql(); return q`${q(schemaName())}.${q(n)}`; };
export const PAGE = 30;
const row = (r: Obj) => ({ id: Number(r.id), at: (r.at as Date).toISOString(), org: String(r.org), orgName: String(r.org_name ?? r.org), email: String(r.email), name: String(r.name), system: r.system === true, action: r.action as Action, changes: JSON.parse(String(r.changes)) as Change[] });
// org null = every organization (Admin System only; the API decides)
export async function readHistory(o: { org: string | null; by?: string; before?: number }) {
  const q = sql(), here = q`(${o.org === null} or h.org = ${o.org ?? ""})`;
  const list = await q`select h.*, g.name as org_name from ${T("history")} h left join ${T("orgs")} g on g.slug = h.org where ${here} and (${!o.by} or h.email = ${o.by ?? ""}) and (${!o.before} or h.id < ${o.before ?? 0}) order by h.id desc limit ${PAGE + 1}`;
  return { items: list.slice(0, PAGE).map(row), more: list.length > PAGE };
}
// the latest thing each person did, and the admins who have not changed anything yet
export async function readPeople(org: string | null) {
  const q = sql(), last = await q`select * from (select distinct on (h.email) h.*, g.name as org_name from ${T("history")} h left join ${T("orgs")} g on g.slug = h.org where (${org === null} or h.org = ${org ?? ""}) order by h.email, h.id desc) x order by id desc`;
  const admins = await q`select distinct email from ${T("org_admins")} where (${org === null} or org = ${org ?? ""}) order by email`, seen = new Set(last.map((r) => String(r.email)));
  const idle = [...new Set([...admins.map((r) => String(r.email)), ...(org === null || org === HOME ? adminList() : [])])].filter((e) => !seen.has(e));
  return { active: last.map(row), idle };
}
