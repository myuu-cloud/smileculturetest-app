// Who may see what. Pure functions so middleware, APIs and tests share one rule.
export const adminList = (raw = process.env.ADMIN_EMAILS ?? "") =>
  raw.split(/[,\s;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);

export const isAdminEmail = (email: string | null | undefined, raw?: string) =>
  !!email && adminList(raw).includes(email.toLowerCase());

export type Decision = { action: "next" | "rewrite" | "redirect" | "forbid"; to?: string };

// pages are served by the single quiz client (/app.html); APIs check again on their own
export function routeDecision(path: string, email: string | null, search = ""): Decision {
  const page = path === "/" || path === "/play" || path === "/quiz" || path === "/result" || /^\/q\/[^/]+(\/quiz|\/result)?$/.test(path) || path === "/admin" || path.startsWith("/admin/");
  if (!page) return { action: "next" };
  // playing needs no sign-in; when an admin asks for one, the page shows only the Google button and the submit API checks again
  if (!path.startsWith("/admin")) return { action: "rewrite", to: "/app.html" };
  if (!email) return { action: "redirect", to: "/?signin=" + encodeURIComponent(path + search) };
  // the page itself holds no data; which organizations this person manages is decided by the admin APIs (lib/session.ts)
  return { action: "rewrite", to: "/app.html" };
}
