import "server-only";
import { NextResponse } from "next/server";

export function webOrigin() {
  const url = new URL(process.env.AGENT_WEB_URL ?? "http://localhost:3000");
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("AGENT_WEB_URL requires HTTPS");
  }
  return url.origin;
}

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: webOrigin().startsWith("https:"), sameSite: "lax" as const,
    path: "/agent", maxAge };
}

export function message(text: string, status = 200) {
  return new NextResponse(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
