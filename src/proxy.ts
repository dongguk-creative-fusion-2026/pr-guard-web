import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

// The original dashboard uses a server-wide credential. When the agent portal is enabled,
// reserve those routes (including server actions and the event stream) for operators.
export function proxy(request: NextRequest) {
  if (!process.env.AGENT_GITHUB_CLIENT_ID) return NextResponse.next();
  const path = request.nextUrl.pathname;
  const read = request.method === "GET" || request.method === "HEAD";
  if (!request.headers.has("next-action") && (
    (read && (path === "/agent/connect" || path === "/agent/oauth/callback" ||
      /^\/agent\/reports\/\d+$/.test(path) || path.startsWith("/_next/static/"))) ||
    (request.method === "POST" && path === "/agent/oauth/start")
  )) return NextResponse.next();
  const password = process.env.AGENT_DASHBOARD_PASSWORD;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (password && timingSafeEqual(digest(request.headers.get("authorization") ?? ""),
    digest("Basic " + Buffer.from("admin:" + password).toString("base64")))) return NextResponse.next();
  return new NextResponse("운영자 전용 대시보드입니다.", { status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="PR Guard admin"', "Cache-Control": "no-store" } });
}
