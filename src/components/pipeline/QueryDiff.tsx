import { queryLine, unmeasuredCount, type QueryReport } from "@/lib/queries";

/** 쿼리 비교: 지적마다 근거를, 그 아래에 쿼리 수가 달라진 요청과 비교하지 못한 이유를 보여 준다 */
export function QueryDiff({ report }: { report: QueryReport }) {
  if (!report.recorded) {
    return <p className="muted">DB 를 쓰는 요청이나 테스트가 돌지 않아 쿼리를 재지 못했습니다.</p>;
  }
  const missed = Object.entries(report.unmeasured).sort((a, b) => b[1] - a[1]);
  return (
    <div className="bd compact">
      {report.findings.map((f) => (
        <div key={f.title + f.evidence} className="qd-finding">
          <b>{f.title}</b>
          {f.file && (
            <code>
              {f.file}
              {f.line != null && `:${f.line}`}
            </code>
          )}
          <pre>{f.evidence}</pre>
        </div>
      ))}
      {report.rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>요청 · 테스트</th>
              <th>base 쿼리 수</th>
              <th />
              <th>head 쿼리 수</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((r, i) => (
              <tr key={`${r.label}-${i}`} className={r.head > r.base ? "changed" : ""}>
                <td className="bd-label">{r.label}</td>
                <td>{r.base}번</td>
                <td className="bd-arrow">→</td>
                <td>{r.head}번</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted qd-note">
        {report.measured}개 비교함
        {missed.length > 0 && ` · ${unmeasuredCount(report)}개는 비교 못 함 (${missed.map(([why, n]) => `${why} ${n}`).join(", ")})`}
      </p>
    </div>
  );
}

/** 리뷰 화면의 카드. 기록이 없는 레포에서는 자리를 차지하지 않는다 */
export function QueryCard({ report }: { report: QueryReport | null }) {
  if (!report?.recorded) return null;
  return (
    <div className={`bd-card ${report.findings.length > 0 ? "changed" : ""}`}>
      <div className="bd-card-head">
        <b>쿼리 비교</b>
        <span className="muted">{queryLine(report)}</span>
      </div>
      <QueryDiff report={report} />
    </div>
  );
}
