import assert from "node:assert/strict";
import { test } from "node:test";
import { pickQueries, queryCoverage, queryHeadline, queryLine, queryPicture, unmeasuredCount } from "../src/lib/queries.ts";

const report = (over) => ({ recorded: true, measured: 3, unmeasured: {}, rows: [], findings: [], ...over });
const diff = (queries, status = "DONE") => ({ stage: "EXEC_DIFF", status, data: { queries } });

test("reviews made before the query review have no report", () => {
  assert.equal(pickQueries([]), null);
  assert.equal(pickQueries([{ stage: "EXEC_DIFF", status: "DONE", data: { regressions: [] } }]), null);
  assert.equal(pickQueries([{ stage: "EXEC_DIFF", status: "DONE", data: null }]), null);
});

test("the latest finished comparison is used", () => {
  const last = report({ measured: 9 });
  assert.equal(pickQueries([diff(report()), diff(last), diff(report(), "RUNNING")]), last);
});

test("what could not be measured is never described as fine", () => {
  assert.equal(queryLine(report({ recorded: false, measured: 0 })), "측정 못 함");
  const none = report({ measured: 0, unmeasured: { "응답 코드가 달라짐": 2, "테스트가 실패함": 1 } });
  assert.equal(queryLine(none), "비교한 요청 없음");
  assert.equal(unmeasuredCount(none), 3);
});

test("the line follows findings first, then the direction of change", () => {
  assert.equal(queryLine(report({ findings: [{}] })), "지적 1개");
  assert.equal(queryLine(report({ rows: [{ label: "GET /a", base: 1, head: 2 }] })), "조금 늘었지만 지적할 정도는 아님");
  assert.equal(queryLine(report({ rows: [{ label: "GET /a", base: 9, head: 2 }] })), "쿼리가 줄어듦");
  assert.equal(queryLine(report()), "요청 3개 모두 그대로");
});

test("the picture takes its numbers from the measured evidence", () => {
  const read = queryPicture({
    ruleId: "EXEC_QUERY_REPEATED_READ",
    title: "GET /v1/orders 에서 member 조회가 반복됨: 0번 → 20번",
    evidence: "측정: GET /v1/orders 에서 0번 → 20번\n쿼리: select 1",
  });
  assert.deepEqual(read, { kind: "read", table: "member", rows: [{ label: "GET /v1/orders", before: 0, after: 20 }] });
  assert.equal(queryHeadline(read), "member 데이터를 20회 나누어 조회");
  const more = queryPicture({ ruleId: "EXEC_QUERY_INCREASE", title: "x", evidence: "GET /a: 1번 → 3번\nPostTest#list(): 2번 → 4번" });
  assert.deepEqual(more.rows.map((r) => [r.label, r.before, r.after]), [["GET /a", 1, 3], ["PostTest#list()", 2, 4]]);
});

test("other findings and unknown wording stay as text", () => {
  assert.equal(queryPicture({ ruleId: "SQL_INJECTION", title: "x", evidence: "측정: a 에서 0번 → 9번" }), null);
  assert.equal(queryPicture({ ruleId: "EXEC_QUERY_REPEATED_READ", title: "x", evidence: "다른 문장" }), null);
  assert.equal(queryPicture({ ruleId: "EXEC_QUERY_INCREASE", title: "x", evidence: null }), null);
});

test("coverage is read from the report note, other notes stay as text", () => {
  assert.deepEqual(
    queryCoverage("DB 쿼리 비교 · 요청과 테스트 13개를 비교함, 3개는 측정하지 못함 (응답 코드가 달라짐 2개, 테스트가 실패함 1개)"),
    { measured: 13, missed: 3, reasons: "응답 코드가 달라짐 2개, 테스트가 실패함 1개" },
  );
  assert.deepEqual(queryCoverage("DB 쿼리 비교 · 요청과 테스트 2개를 비교함"), { measured: 2, missed: 0, reasons: null });
  assert.equal(queryCoverage("DB 쿼리 비교 · 요청과 테스트 0개를 비교함"), null);
  assert.equal(queryCoverage("DB 쿼리 비교 안 함 (서버의 실행 검증이 꺼져 있음)"), null);
});
