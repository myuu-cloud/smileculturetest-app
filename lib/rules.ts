import type { Config } from "./scoring.ts";
import type { Features } from "./orgs.ts";

// How people get in. Admins set these in Admin; they are part of the published quiz (config.meta).
export type Meta = { login?: string; first?: string; domains?: string; nameReq?: boolean; once?: boolean; team?: boolean; opens?: string; closes?: string; [k: string]: unknown };
export const ACCESS_KEYS = ["login", "first", "domains", "nameReq", "once", "team", "opens", "closes"] as const;

const day = /^\d{4}-\d{2}-\d{2}$/;
export const bangkokDay = (now = new Date()) => new Date(+now + 7 * 3600_000).toISOString().slice(0, 10);
// opens and closes are Bangkok dates; the closing day itself is still open
export function quizState(m: Meta | undefined, now = new Date()): "open" | "soon" | "closed" {
  const d = bangkokDay(now);
  if (m?.opens && day.test(m.opens) && d < m.opens) return "soon";
  if (m?.closes && day.test(m.closes) && d > m.closes) return "closed";
  return "open";
}
export const domainsOf = (m?: Meta) => String(m?.domains ?? "").toLowerCase().split(/[,;\s]+/).map((x) => x.replace(/^@/, "")).filter(Boolean);

type Player = { email: string; named: boolean } | null;
// signed: the Google account, if any. guest: allowed only when the admins do not require a sign-in.
export function mayPlay(m: Meta | undefined, signed: { email: string } | null, guest: Player): { as: "signed" | "guest" } | { status: number; code: string } {
  const login = m?.login, need = login === "google" || login === "domain";
  if (login === "domain" && signed && !domainsOf(m).includes(signed.email.toLowerCase().split("@").pop()!)) return { status: 403, code: "domain" };
  if (signed && login !== "guest") return { as: "signed" };
  if (need || !guest) return { status: 401, code: "signin" };
  if (m?.nameReq && !guest.named) return { status: 400, code: "name" };
  return { as: "guest" };
}

// Parts an organization's admins may not change keep the value they had before.
export function applyLocks(next: Config, prev: Config | null, f: Features): Config {
  const meta: Record<string, unknown> = { ...next.meta }, out = { ...next, meta }, p = prev ?? next, pm = p.meta ?? {};
  if (!f.edit) { out.cultures = p.cultures; out.questions = p.questions; out.perPair = p.perPair; }
  if (!f.settings) for (const k of ACCESS_KEYS) { if (pm[k] === undefined) delete meta[k]; else meta[k] = pm[k]; }
  return out;
}
