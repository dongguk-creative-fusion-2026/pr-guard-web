import { GuardDogPanel } from "@/components/guarddog/GuardDogPanel";
import { GUARDDOG_STATUS, guarddogNeedsAttention } from "@/lib/guarddog";
import { guidance, levelOf, levels, securityReport, severityNames, type Finding } from "@/lib/securityReport";
import type { Report } from "./ReportView";
import { ShieldArt } from "./ShieldArt";
import styles from "./SecurityReport.module.css";

const stages = [["CHECK_C", "보안 분석"], ["LLM", "AI 리뷰"], ["EXEC_SONAR", "Sonar"]] as const;
const states: Record<string, string> = {
  DONE: "종료", SKIPPED: "건너뜀", FAILED: "실패", RUNNING: "진행 중", PENDING: "대기",
};

const glyphs = {
  shield: "M12 2 3 6v6q0 6 9 10 9-4 9-10V6L12 2ZM8 12l3 3 5-6",
  file: "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4",
  hide: "M3 3l18 18M9 5q8-2 13 7l-3 4M6 6l-4 6q4 8 14 6M10 10a3 3 0 0 0 4 4",
  action: "M9 17h6M10 21h4M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9",
  audit: "M6 5h15M6 12h15M6 19h15M2 5h.1M2 12h.1M2 19h.1",
  cube: "m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5",
  down: "m6 9 6 6 6-6",
};

function Icon({ name }: { name: keyof typeof glyphs }) {
  return <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]} /></svg>;
}

function Issue({ finding: f, open }: { finding: Finding; open?: boolean }) {
  const [source, action] = guidance(f);
  const secret = f.ruleId === "HARDCODED_SECRET";
  const status = f.grounding?.status;
  const level = levelOf(f);
  return <details className={styles.issue} data-level={level} open={open}>
    <summary>
      <strong className={styles.tag}>{level}</strong>
      <span>{secret ? "코드에 비밀값 포함 의심" : f.title || f.ruleId || "제목 없는 지적"}</span>
      {status === "AI_ONLY" && <small>AI 추정</small>}
      <small className={styles.source}>{source}</small>
      <Icon name="down" />
    </summary>
    <div className={styles.body}>
      {f.file && <div className={styles.path}><Icon name="file" /><code>{f.file}{f.line ? <b>:{f.line}</b> : null}</code></div>}
      {secret ? <p className={styles.hidden}><Icon name="hide" />비밀값이 포함될 수 있어 원문을 숨겼습니다.</p> : <>
        {f.message && <p>{f.message}</p>}
        {f.evidence && <p><strong>근거</strong> {f.evidence}</p>}
        {f.grounding?.layers?.map((layer, i) => layer.note && <p key={i}>{layer.layer} · {layer.note}</p>)}
      </>}
      {status === "AI_ONLY" && <p>AI가 제기한 의심입니다. 추가 검증이 필요합니다.</p>}
      {status !== "REFUTED" && <div className={styles.action}><Icon name="action" />
        <strong>권장 조치</strong><span>{action}</span></div>}
      {f.ruleId && <div className={styles.rule}>검사 규칙 <code>{f.ruleId}</code></div>}
    </div>
  </details>;
}

export function SecurityReport({ findings, evidence }: {
  findings: Finding[]; evidence: Report["changeEvidence"];
}) {
  const { active, excluded, counts, aiOnly } = securityReport(findings);
  const history = evidence?.securityStages;
  const guard = evidence?.guarddog;
  const attention = guarddogNeedsAttention(guard);
  const visible = levels.filter(level => level !== "UNKNOWN" || counts.UNKNOWN > 0);
  return <section id="security" aria-labelledby="security-title" tabIndex={-1} className={styles.security}>
    <div className={styles.hero}>
      <div className={styles.art}><ShieldArt /></div>
      <div className={styles.label}><Icon name="shield" />SECURITY REVIEW</div>
      <h2 id="security-title"><a href="#security">보안 지적 {active.length}건</a></h2>
      <p>AI 추정 {aiOnly}건 포함<span>·</span>판정 제외 {excluded.length}건</p>
      <dl className={styles.counts} aria-label="심각도별 지적 수">
        {visible.map(level =>
          <div key={level} data-level={level} data-active={counts[level] > 0 || undefined}>
            <dt><i />{severityNames[level]} <small>{level}</small></dt>
            <dd>{counts[level]}</dd>
          </div>)}
      </dl>
    </div>
    {active.length === 0 && <p className={styles.empty}>판정에 포함된 지적이 없습니다. 아래에서 실제 검사 범위를 확인하세요.</p>}
    {active.map((f,i) => <Issue key={f.id} finding={f} open={i === 0} />)}
    {excluded.length > 0 && <details className={styles.excluded}>
      <summary>반증으로 판정에서 제외된 지적 {excluded.length}건</summary>
      {excluded.map(f => <Issue key={f.id} finding={f} />)}
    </details>}
    <div className={styles.checks}>
      <div className={styles.stages}>
        <h3><Icon name="audit" />검사 기록</h3>
        <ul>{stages.map(([key,name]) => {
          const state = history?.[key];
          return <li key={key} data-state={state}><i />{name} <span>{state ? states[state] ?? state : "기록 없음"}</span></li>;
        })}</ul>
      </div>
      <details className={styles.guard} open={attention || !!guard?.counts.risks}>
        <summary><Icon name="cube" />GuardDog 의존성 검사
          <span data-attention={attention || undefined}>{guard ? GUARDDOG_STATUS[guard.status]?.label : "검사 기록 없음"}</span>
          <Icon name="down" />
        </summary>
        <GuardDogPanel report={guard ?? null} />
      </details>
    </div>
  </section>;
}
