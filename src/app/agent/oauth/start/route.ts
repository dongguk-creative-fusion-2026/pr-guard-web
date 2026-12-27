import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookieOptions, message, webOrigin } from "@/lib/agentLogin";

export async function POST(request: Request) {
  const origin = webOrigin();
  if (request.headers.get("origin") !== origin) return message("요청 출처를 확인하세요.", 403);
  const code = (await request.formData()).get("code");
  if (typeof code !== "string" || !/^[0-9A-F]{16}$/.test(code)) return message("연결 코드가 잘못되었습니다.", 400);
  const client = process.env.AGENT_GITHUB_CLIENT_ID;
  if (!client || !process.env.AGENT_GITHUB_CLIENT_SECRET || !process.env.API_TOKEN) return message("서버 로그인 설정이 필요합니다.", 503);
  const state = randomBytes(32).toString("hex");
  const verifier = randomBytes(32).toString("base64url");
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", client);
  url.searchParams.set("redirect_uri", origin + "/agent/oauth/callback");
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
  const response = NextResponse.redirect(url, 303);
  response.cookies.set("agent_oauth", [state, code, verifier].join("."), cookieOptions(600));
  return response;
}
