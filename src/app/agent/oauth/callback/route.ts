import { NextRequest } from "next/server";
import { cookieOptions, message, webOrigin } from "@/lib/agentLogin";
import { API_BASE, apiAuthHeaders } from "@/lib/api";

export async function GET(request: NextRequest) {
  const [state, userCode, verifier] = (request.cookies.get("agent_oauth")?.value ?? "").split(".");
  const params = request.nextUrl.searchParams;
  if (!state || !verifier || !/^[A-F0-9]{16}$/.test(userCode ?? "") || state !== params.get("state")) {
    return message("연결 요청이 만료되었습니다. 데스크톱에서 다시 시작하세요.", 400);
  }
  try {
    if (params.get("error") === "access_denied") {
      const denied = await fetch(API_BASE + "/api/agent-internal/deny", {
        method: "POST", headers: { ...apiAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ userCode }), cache: "no-store",
      });
      if (!denied.ok) return message("연결 취소를 처리할 수 없습니다.", 502);
      const response = message("데스크톱 연결을 취소했습니다.");
      response.cookies.set("agent_oauth", "", cookieOptions(0));
      return response;
    }
    if (!params.get("code")) return message("GitHub 로그인을 완료하지 않았습니다.", 400);
    const exchange = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: process.env.AGENT_GITHUB_CLIENT_ID,
        client_secret: process.env.AGENT_GITHUB_CLIENT_SECRET, code: params.get("code"), code_verifier: verifier,
        redirect_uri: webOrigin() + "/agent/oauth/callback" }), cache: "no-store",
    });
    const token = (await exchange.json()).access_token;
    if (!exchange.ok || !token) return message("GitHub 로그인에 실패했습니다.", 401);
    const profile = await fetch("https://api.github.com/user", {
      headers: { Authorization: "Bearer " + token }, cache: "no-store",
    });
    const id = (await profile.json()).id;
    if (!profile.ok || !Number.isSafeInteger(id) || id < 1) return message("GitHub 계정을 확인할 수 없습니다.", 401);
    const approval = await fetch(API_BASE + "/api/agent-internal/approve", {
      method: "POST", headers: { ...apiAuthHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ userCode, githubUserId: id }), cache: "no-store",
    });
    if (!approval.ok) return message(approval.status === 403 ? "초대받은 프로젝트가 없습니다." : "연결 코드를 확인할 수 없습니다.", approval.status);
    const response = message("연결했습니다. 데스크톱 앱으로 돌아가세요.");
    response.cookies.set("agent_oauth", "", cookieOptions(0));
    response.cookies.set("agent_session", (await approval.json()).browserToken, cookieOptions(7 * 86400));
    return response;
  } catch {
    return message("로그인 서버에 연결할 수 없습니다. 잠시 후 다시 시도하세요.", 502);
  }
}
