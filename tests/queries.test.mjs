import assert from "node:assert/strict";
import { test } from "node:test";
import { pickQueries, queryLine, unmeasuredCount } from "../src/lib/queries.ts";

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
