import { GuardDogPanel } from "@/components/guarddog/GuardDogPanel";
import { guidance, levelOf, levels, securityReport, severityNames, type Finding } from "@/lib/securityReport";
import type { Report } from "./ReportView";
import styles from "./SecurityReport.module.css";

const stages = [["CHECK_C", "보안 분석 단계"], ["LLM", "AI 리뷰"], ["EXEC_SONAR", "Sonar"]] as const;
const states: Record<string, string> = {
  DONE: "종료", SKIPPED: "건너뜀", FAILED: "실패", RUNNING: "진행 중", PENDING: "대기",
};

function Issue({ finding: f }: { finding: Finding }) {
  const [source, action] = guidance(f);
  const secret = f.ruleId === "HARDCODED_SECRET";
  const status = f.grounding?.status;
  const level = levelOf(f);
  return <details className="prr-item">
    <summary className={styles.issue}>
      <strong data-level={level}>{severityNames[level]}</strong>
      <span>{secret ? "코드에 비밀값 포함 의심" : f.title || f.ruleId || "제목 없는 지적"}</span>
      {status === "AI_ONLY" && <small>AI 추정</small>}
      <small className={styles.source}>{source}</small>
    </summary>
    <div className="prr-detail">
      {f.file && <p><strong>위치</strong><code>{f.file}{f.line ? ":" + f.line : ""}</code></p>}
      {secret ? <p>비밀값이 포함될 수 있어 원문을 숨겼습니다.</p> : <>
        {f.message && <p>{f.message}</p>}
        {f.evidence && <p><strong>근거</strong>{f.evidence}</p>}
        {f.grounding?.layers?.map((layer, i) => layer.note && <p key={i}>{layer.layer} · {layer.note}</p>)}
      </>}
      {status === "AI_ONLY" && <p>AI가 제기한 의심입니다. 추가 검증이 필요합니다.</p>}
      {status !== "REFUTED" && <p><strong>권장 조치</strong>{action}</p>}
      {f.ruleId && <small>검사 규칙 · {f.ruleId}</small>}
    </div>
  </details>;
}

export function SecurityReport({ findings, evidence }: {
  findings: Finding[]; evidence: Report["changeEvidence"];
}) {
  const { active, excluded, counts, aiOnly, sources } = securityReport(findings);
  const history = evidence?.securityStages;
  return <section id="security" aria-labelledby="security-title" tabIndex={-1} className={styles.security}>
    <div className={styles.heading}>
      <h2 id="security-title"><a href="#security">보안 지적 {active.length}건</a></h2>
      <span>AI 추정 {aiOnly}건 포함 · 판정 제외 {excluded.length}건</span>
    </div>
    <dl className={styles.counts} aria-label="심각도별 지적 수">
      {levels.filter(level => level !== "UNKNOWN" || counts.UNKNOWN > 0).map(level =>
        <div key={level} data-level={counts[level] ? level : undefined}>
          <dt>{severityNames[level]} · {level}</dt>
          <dd>{counts[level]}<span className={styles.track} aria-hidden="true">
            <span style={{ width: (active.length ? 100 * counts[level] / active.length : 0) + "%" }} />
          </span></dd>
        </div>)}
    </dl>
    {active.length > 0
      ? <p>검사별 지적 · {Array.from(sources, ([name, n]) => name + " " + n + "건").join(" · ")}</p>
      : <p>판정에 포함된 지적이 없습니다. 아래에서 실제 검사 범위를 확인하세요.</p>}
    {active.map(f => <Issue key={f.id} finding={f} />)}
    {excluded.length > 0 && <details className={styles.excluded}>
      <summary>반증으로 판정에서 제외된 지적 {excluded.length}건</summary>
      {excluded.map(f => <Issue key={f.id} finding={f} />)}
    </details>}
    <div className={styles.scope}>
      <h3>검사 기록</h3>
      <p>{stages.map(([key, name]) => {
        const state = history?.[key];
        return name + " " + (state ? states[state] ?? state : "기록 없음");
      }).join(" · ")}</p>
      <p>보안 분석 단계가 종료돼도 일부 검사가 생략되거나 실패할 수 있습니다.</p>
    </div>
    <GuardDogPanel report={evidence?.guarddog ?? null} />
  </section>;
}
