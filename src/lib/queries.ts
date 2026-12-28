/** 백엔드 QueryReview: 같은 요청 · 테스트가 base 와 head 에서 실행한 쿼리 수 비교 */
export type QueryRow = { label: string; base: number; head: number };

export type QueryFinding = { ruleId: string; title: string; file: string | null; line: number | null; evidence: string };

export type QueryReport = {
  /** false 면 DB 를 쓰는 요청 · 테스트가 돌지 않아 기록이 없다 */
  recorded: boolean;
  /** 비교한 요청 · 테스트 수 */
  measured: number;
  /** 비교하지 못한 이유별 수 */
  unmeasured: Record<string, number>;
  /** 쿼리 수가 달라진 것만 */
  rows: QueryRow[];
  findings: QueryFinding[];
};

type Event = { stage: string; status: string; data: Record<string, unknown> | null };

/** 차등 비교 단계가 남긴 쿼리 비교. 쿼리 리뷰가 생기기 전의 리뷰면 null */
export function pickQueries(events: Event[]): QueryReport | null {
  const diff = [...events].reverse().find((e) => e.stage === "EXEC_DIFF" && e.status === "DONE");
  return (diff?.data?.queries as QueryReport | undefined) ?? null;
}

export function unmeasuredCount(report: QueryReport): number {
  return Object.values(report.unmeasured).reduce((sum, n) => sum + n, 0);
}

/** 한 줄 결론. 재지 못한 것을 "문제 없음" 으로 말하지 않는다 */
export function queryLine(report: QueryReport): string {
  if (!report.recorded) return "측정 못 함";
  if (report.findings.length > 0) return `지적 ${report.findings.length}개`;
  if (report.measured === 0) return "비교한 요청 없음";
  if (report.rows.some((r) => r.head > r.base)) return "조금 늘었지만 지적할 정도는 아님";
  return report.rows.length > 0 ? "쿼리가 줄어듦" : `요청 ${report.measured}개 모두 그대로`;
}
