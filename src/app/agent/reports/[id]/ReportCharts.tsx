import type { Coverage } from "@/lib/queries";

type Finding = { id: number; category?: string; severity?: string; title: string; grounding?: { status?: string } };

const LEVELS = [
  { key: "BLOCKER", label: "차단" },
  { key: "MAJOR", label: "주요" },
  { key: "MINOR", label: "경미" },
  { key: "INFO", label: "참고" },
] as const;
const MAX_FILES = 15;

const refuted = (f: Finding) => f.grounding?.status === "REFUTED";
/** 0 이 가장 심각. 모르는 값은 참고로 본다 */
function rank(f: Finding) {
  const i = LEVELS.findIndex((l) => l.key === f.severity);
  return i < 0 ? LEVELS.length - 1 : i;
}

/** 분야별 지적 수를 심각도 색으로 쌓은 막대. 판정에서 뺀 지적은 세지 않는다 */
export function FindingOverview({ groups, names }: { groups: Map<string, Finding[]>; names: Record<string, string> }) {
  const rows = [...groups]
    .map(([key, all]) => {
      const findings = all.filter((f) => !refuted(f));
      return { key, total: findings.length, counts: LEVELS.map((_, i) => findings.filter((f) => rank(f) === i).length) };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total);
  if (rows.length === 0) return null;
  const peak = rows[0].total;
  return (
    <figure className="prr-figure prr-overview">
      <figcaption>
        <strong>분야별 지적 수</strong>
        {LEVELS.map((l) => <span key={l.key}><i className={l.key} />{l.label}</span>)}
      </figcaption>
      {rows.map((r) => (
        <div key={r.key} className="prr-hrow">
          <div>{names[r.key] ?? r.key}</div>
          <div className="prr-stack">
            <div style={{ width: `${(r.total / peak) * 100}%` }}>
              {r.counts.map((n, i) => n > 0 && (
                <i key={LEVELS[i].key} className={LEVELS[i].key} style={{ flexGrow: n }} title={`${LEVELS[i].label} ${n}건`}>{n}</i>
              ))}
            </div>
            <b>{r.total}건</b>
          </div>
        </div>
      ))}
    </figure>
  );
}

/** 지적마다 심각도를 4칸 눈금으로. 코드 정보는 리뷰 화면에 있다 */
export function FindingGauges({ findings }: { findings: Finding[] }) {
  if (findings.length === 0) return null;
  const order = (f: Finding) => (refuted(f) ? LEVELS.length : rank(f));
  return (
    <div className="prr-gauges">
      {findings.toSorted((a, b) => order(a) - order(b)).map((f) => {
        const level = LEVELS[rank(f)];
        const out = refuted(f);
        return (
          <div key={f.id} className={out ? "out" : ""}>
            <span>{f.title}</span>
            <div className="prr-gauge" aria-hidden="true">
              {LEVELS.map((l, i) => <i key={l.key} className={!out && i < LEVELS.length - rank(f) ? level.key : ""} />)}
            </div>
            <b>{out ? "판정 제외" : level.label}</b>
          </div>
        );
      })}
    </div>
  );
}

/** 고친 파일 수와, 고치지 않았지만 영향을 받는 파일 수 */
export function ImpactChart({ changed, impacted, partial }: { changed: number; impacted: number; partial: boolean }) {
  const peak = Math.max(1, changed, impacted);
  return (
    <figure className="prr-figure">
      <figcaption><strong>변경이 미치는 파일 수</strong>{partial && <span>일부 호출 관계 누락 가능</span>}</figcaption>
      {[["직접 변경한 파일", changed, ""], ["영향을 받는 다른 파일", impacted, "after"]].map(([name, count, tone]) => (
        <div key={name} className="prr-hrow">
          <div>{name}</div>
          <div className={`prr-hbar ${tone}`}><i style={{ width: `${(Number(count) / peak) * 100}%` }} /><b>{count}개</b></div>
        </div>
      ))}
    </figure>
  );
}

/** 파일별로 추가 · 삭제한 줄 수 */
export function FileChart({ files }: { files: { path: string; additions: number; deletions: number }[] }) {
  const size = (f: (typeof files)[number]) => f.additions + f.deletions;
  const rows = files.toSorted((a, b) => size(b) - size(a));
  const peak = Math.max(1, size(rows[0]));
  return (
    <figure className="prr-figure">
      <figcaption>
        <strong>파일별 변경 줄 수</strong>
        <span><i className="added" />추가</span>
        <span><i className="deleted" />삭제</span>
      </figcaption>
      {rows.slice(0, MAX_FILES).map((f) => (
        <div key={f.path} className="prr-hrow">
          <div title={f.path}><code>{f.path.split("/").pop()}</code></div>
          <div className="prr-stack">
            <div style={{ width: `${(size(f) / peak) * 100}%` }}>
              {f.additions > 0 && <i className="added" style={{ flexGrow: f.additions }} />}
              {f.deletions > 0 && <i className="deleted" style={{ flexGrow: f.deletions }} />}
            </div>
            <b>+{f.additions} / −{f.deletions}</b>
          </div>
        </div>
      ))}
      {rows.length > MAX_FILES && <small>외 {rows.length - MAX_FILES}개</small>}
    </figure>
  );
}

/** DB 쿼리를 비교한 수와 재지 못한 수 */
export function CoverageChart({ coverage }: { coverage: Coverage }) {
  const { measured, missed, reasons } = coverage;
  return (
    <figure className="prr-figure">
      <figcaption>
        <strong>DB 쿼리 측정 범위</strong>
        <span><i className="added" />비교 완료</span>
        <span><i className="INFO" />측정 불가</span>
      </figcaption>
      <div className="prr-stack">
        <div style={{ width: "100%" }}>
          {measured > 0 && <i className="added" style={{ flexGrow: measured }}>{measured}</i>}
          {missed > 0 && <i className="INFO" style={{ flexGrow: missed }}>{missed}</i>}
        </div>
      </div>
      {reasons && <small>측정 불가 사유 · {reasons}</small>}
    </figure>
  );
}
