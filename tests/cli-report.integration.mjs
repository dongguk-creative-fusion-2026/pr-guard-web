// Run with node --test tests/cli-report.integration.mjs after npm run build.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import next from "next";

test("CLI home and report share an analysis ID and render all three sections", async (t) => {
  const report = {
    status: "DONE", analysisId: 47, prNumber: 8, headSha: "abcdef123456", repository: "org/sample",
    findings: [
      { id: 1, category: "SECURITY", severity: "BLOCKER", ruleId: "HARDCODED_SECRET",
        title: "private-fixture", message: "private-fixture", evidence: "private-fixture" },
      { id: 2, category: "SECURITY", severity: "MAJOR", title: "제외", grounding: { status: "REFUTED" } },
      { id: 3, category: "DATABASE", ruleId: "EXEC_QUERY_INCREASE", title: "쿼리 증가",
        evidence: "목록: 1번 → 7번" },
    ],
    changeEvidence: { securityStages: { CHECK_C: "DONE" }, guarddog: {
      status: "FAILED", counts: { total: 1, completed: 0, partial: 0, failed: 1, skipped: 0, risks: 0 },
      packages: [], problems: [], durationMs: 10, requiresAttention: true,
    } },
    costReview: { region: "us-east-1", monthlyRuns: 1000000, notes: [], items: [{
      change: { service: "s3", operation: "GetObject", unit: "호출 위치", before: 1, after: 2,
        usdPerMillion: 0.4, evidence: [] }, monthlyDeltaUsd: 0.4,
    }] },
  };
  const calls = [];
  const backend = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    calls.push(req.method + " " + url.pathname);
    res.setHeader("Content-Type", "application/json");
    if (url.pathname === "/api/v1/analyses/lookup" &&
        url.searchParams.get("prUrl") === "https://github.com/dongguk-creative-fusion-2026/pr-guard-sandbox/pull/8") {
      return res.end(JSON.stringify({ review: report, title: "목록 조회", currentHeadSha: "new" }));
    }
    if (url.pathname === "/api/v1/analyses/47") return res.end(JSON.stringify(report));
    res.writeHead(404).end();
  });
  backend.listen(0, "127.0.0.1");
  await once(backend, "listening");
  t.after(() => backend.close());
  process.env.API_BASE_URL = "http://127.0.0.1:" + backend.address().port;
  process.env.PRGUARD_LOCAL_CLI = "true";
  process.env.PRGUARD_INSTALLER_SHA256 = "";
  process.env.AGENT_GITHUB_CLIENT_ID = "";
  const app = next({ dev: false, dir: process.cwd() });
  await app.prepare();
  const web = createServer(app.getRequestHandler());
  web.listen(0, "127.0.0.1");
  await once(web, "listening");
  t.after(async () => { web.close(); await app.close(); });
  const base = "http://127.0.0.1:" + web.address().port;
  async function read(path) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200);
    return (await res.text()).replaceAll("<!-- -->", "");
  }
  assert.ok((await read("/")).includes('data-local-cli="true"'));
  assert.ok((await read("/?pr=-1")).includes("올바른 PR 번호"));
  const home = await read("/?pr=8");
  assert.ok(home.includes('href="/agent/reports/47#security"'));
  assert.ok(home.includes("이전 커밋"));
  const html = await read("/agent/reports/47");
  assert.ok(!html.includes("private-fixture"), "hidden evidence exposed in serialized client props");
  for (const text of ['id="security"', "보안 지적 1건", 'data-status="FAILED"', "prr-hbar", "prr-volume-choice",
      "서비스별 월 예상 비용 그래프"]) {
    assert.ok(html.includes(text), text);
  }
  assert.ok(html.includes("비밀값이 포함될 수 있어 원문을 숨겼습니다."));
  assert.ok(html.includes("권장 조치"));
  assert.ok(html.includes("비밀값 검사"));
  assert.ok(html.includes("보안 분석"));
  assert.ok(html.includes("GuardDog 의존성 검사"));
  assert.ok(html.includes("판정 제외 1건"));
  process.env.PRGUARD_INSTALLER_SHA256 = "a".repeat(64);
  const installer = await read("/");
  assert.ok(installer.includes('href="/downloads/prguard"'));
  assert.ok(!installer.includes('data-local-cli="true"'));
  assert.deepEqual(calls, ["GET /api/v1/analyses/lookup", "GET /api/v1/analyses/47"]);
});
