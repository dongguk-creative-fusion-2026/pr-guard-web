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

export type QueryPicture = {
  kind: "read" | "write" | "increase";
  /** 반복해서 읽거나 쓴 테이블. 알 수 없으면 null */
  table: string | null;
  rows: { label: string; before: number; after: number }[];
};

/** 백엔드 QueryReview 가 만든 지적 문장에서 그림에 쓸 숫자를 꺼낸다. 형식이 다르면 null (글로 보여 준다) */
export function queryPicture(f: { ruleId?: string; title: string; evidence?: string | null }): QueryPicture | null {
  const lines = (f.evidence ?? "").split("\n");
  const row = (m: RegExpMatchArray) => ({ label: m[1], before: Number(m[2]), after: Number(m[3]) });
  if (f.ruleId === "EXEC_QUERY_INCREASE") {
    const rows = lines.flatMap((line) => {
      const m = line.match(/^(.+): (\d+)번 → (\d+)번$/);
      return m ? [row(m)] : [];
    });
    return rows.length > 0 ? { kind: "increase", table: null, rows } : null;
  }
  if (f.ruleId !== "EXEC_QUERY_REPEATED_READ" && f.ruleId !== "EXEC_QUERY_REPEATED_WRITE") return null;
  const m = lines[0].match(/^측정: (.+) 에서 (\d+)번 → (\d+)번$/);
  if (!m) return null;
  return {
    kind: f.ruleId === "EXEC_QUERY_REPEATED_READ" ? "read" : "write",
    table: f.title.match(/ 에서 (\S+) (?:조회|쓰기)가 반복됨/)?.[1] ?? null,
    rows: [row(m)],
  };
}

/** 접었을 때 보이는 한 줄 */
export function queryHeadline(p: QueryPicture): string {
  if (p.kind === "increase") return `DB 요청이 증가한 기능 ${p.rows.length}개`;
  return `${p.table ? `${p.table} ` : ""}데이터를 ${p.rows[0].after}회 나누어 ${p.kind === "read" ? "조회" : "저장"}`;
}

export type Coverage = { measured: number; missed: number; reasons: string | null };

/** 보고서의 분석 범위 문장(백엔드 QueryReview.Report.note)에서 비교한 수를 꺼낸다. 다른 문장이면 null */
export function queryCoverage(note: string): Coverage | null {
  const m = note.match(/^DB 쿼리 비교 · 요청과 테스트 (\d+)개를 비교함(?:, (\d+)개는 측정하지 못함 \((.+)\))?$/);
  if (!m) return null;
  const coverage = { measured: Number(m[1]), missed: Number(m[2] ?? 0), reasons: m[3] ?? null };
  return coverage.measured + coverage.missed > 0 ? coverage : null;
}
