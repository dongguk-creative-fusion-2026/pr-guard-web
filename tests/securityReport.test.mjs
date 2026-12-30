import assert from "node:assert/strict";
import { test } from "node:test";
import { guidance, securityReport } from "../src/lib/securityReport.ts";

const issue = (id, severity, ruleId, status) =>
  ({ id, severity, category: "SECURITY", title: "지적", ruleId, grounding: { status } });

test("only active security findings count, ordered by severity with stable ties", () => {
  const input = [
    issue(1, "INFO", "SEMGREP"), issue(2, "BLOCKER", "AST_AUTH_REMOVED", "REFUTED"),
    issue(3, "MAJOR", "LLM_REVIEW", "AI_ONLY"), issue(4, "BLOCKER", "HARDCODED_SECRET"),
    issue(5, "MAJOR", "SEMGREP"), issue(6, null, "LEGACY"),
    { id: 7, category: "DATABASE", severity: "MAJOR" },
  ];
  const result = securityReport(input);
  assert.deepEqual(result.active.map(f => f.id), [4, 3, 5, 1, 6]);
  assert.deepEqual(result.excluded.map(f => f.id), [2]);
  assert.equal(result.aiOnly, 1);
  assert.deepEqual(result.counts, { BLOCKER: 1, MAJOR: 2, MINOR: 0, INFO: 1, UNKNOWN: 1 });
  assert.equal(result.sources.get("Semgrep"), 2);
  assert.equal(input[0].id, 1);
});

test("no findings or only refuted findings have zero active counts", () => {
  for (const list of [[], [issue(1, "BLOCKER", "LLM_REVIEW", "REFUTED")]]) {
    const data = securityReport(list);
    assert.equal(data.active.length, 0);
    assert.equal(data.sources.size, 0);
    assert.ok(Object.values(data.counts).every(n => n === 0));
  }
});

test("labels cover saved PR Guard rule IDs, keeping individual findings separate from scan status", () => {
  for (const [rule, source] of Object.entries({
    AST_AUTH_REMOVED: "인증·인가 검사", HARDCODED_SECRET: "비밀값 검사", SEMGREP: "Semgrep",
    GUARDDOG_DEPENDENCY_RISK: "GuardDog", SONAR_ISSUE: "Sonar", LLM_REVIEW: "AI 리뷰",
  })) {
    const [label, advice] = guidance(issue(1, "MAJOR", rule));
    assert.equal(label, source);
    assert.ok(advice.length > 0);
  }
});
