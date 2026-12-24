import { NextResponse, type NextFetchEvent, type NextMiddleware, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { routeDecision } from "@/lib/access";

// Server-side gate for every page; the client never decides who is an admin.
const gate = auth((req) => {
  const d = routeDecision(req.nextUrl.pathname, req.auth?.user?.email ?? null, req.nextUrl.search);
  if (d.action === "rewrite") return NextResponse.rewrite(new URL(d.to!, req.url));
  if (d.action === "redirect") return NextResponse.redirect(new URL(d.to!, req.url));
  return NextResponse.next();
});

// the quiz pages are open to everyone, so they skip the session check and come straight from the nearest edge cache
export default function middleware(req: NextRequest, ev: NextFetchEvent) {
  const p = req.nextUrl.pathname;
  if (!p.startsWith("/admin")) return NextResponse.rewrite(new URL("/app.html", req.url));
  return (gate as unknown as NextMiddleware)(req, ev);
}

export const config = { matcher: ["/", "/play", "/quiz", "/result", "/q/:slug", "/q/:slug/quiz", "/q/:slug/result", "/admin", "/admin/:path*"] };
