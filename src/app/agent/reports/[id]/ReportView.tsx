import type { ReactNode } from "react";
import type { Finding } from "@/lib/securityReport";
import type { GuardDogReport } from "@/lib/guarddog";
import { SecurityReport } from "./SecurityReport";

export type Report = {
  prNumber?: number; headSha: string; status: string; verdict?: string; summary?: string; findings: Finding[];
  awsCost?: { status: string } | null;
  costReview?: { monthlyRuns: number; region: string; notes: string[]; items: {
    change: { service: string; operation: string; unit: string; before: number; after: number;
      evidence: string[]; usdPerMillion: number | null; priceUrl: string | null }; monthlyDeltaUsd: number | null;
    pricing?: { needed?: string; published?: string; rateCode?: string; url?: string };
  }[] };
  changeEvidence?: {
    guarddog?: GuardDogReport | null;
    securityStages?: Record<string, string> | null;
    files?: { path: string; additions: number; deletions: number }[]; analysisNotes?: string[] } | null;
};

const names: Record<string, string> = {
  COST: "AWS 비용", DATABASE: "DB 최적화", SECURITY: "보안", IMPACT: "변경 영향",
  INTENT: "변경 의도", RISK: "변경 위험도", GENERAL: "일반 리뷰",
};
const services: Record<string,string> = { servicediscovery: "AWS Cloud Map", secretsmanager: "Secrets Manager",
  kinesis: "Kinesis", lambda: "Lambda", s3: "S3", sqs: "SQS", sns: "SNS", dynamodb: "DynamoDB", kms: "KMS" };
const severity: Record<string,string> = { BLOCKER: "차단", MAJOR: "주요", MINOR: "경미", INFO: "참고" };
const statuses: Record<string,string> = { RUNNING: "분석 중", PENDING: "분석 대기",
  FAILED: "분석 실패", SUPERSEDED: "새 커밋으로 대체" };
const verdicts: Record<string,string> = { MERGEABLE: "머지 가능", NEEDS_CHANGES: "수정 후 머지", NOT_RECOMMENDED: "머지 비권장" };
const num = (n: number) => n.toLocaleString("ko-KR");
const money = (n: number) => (n < 0 ? "−" : n > 0 ? "+" : "") + "$" +
  Math.abs(n).toLocaleString("en-US",{minimumFractionDigits:2, maximumFractionDigits:8});

function Group({title, caption, preview, children}: {title:string; caption?:string; preview?:string[]; children:ReactNode}) {
  return <details className="prr-group"><summary>
    <span className="prr-groupTitle">{title}</span>
    {caption && <span className="prr-caption">{caption}</span>}
    {!!preview?.length && <span className="prr-services">{preview.join(" · ")}</span>}
  </summary><div className="prr-children">{children}</div></details>;
}

function FindingItem({f}: {f:Finding}) {
  const status = f.grounding?.status;
  return <details className="prr-item"><summary><span>{f.title}</span>
    {f.severity && <small className="prr-tag">{severity[f.severity] ?? f.severity}</small>}
    {status === "REFUTED" && <small>판정 제외</small>}</summary>
    <div className="prr-detail">{f.message && <p>{f.message}</p>}
      {f.file && <p><strong>위치</strong> <code>{f.file}{f.line ? ":"+f.line : ""}</code></p>}
      {f.evidence && <p><strong>근거</strong> {f.evidence}</p>}
      {f.grounding?.layers?.map((layer,i) => layer.note && <p key={i}>{layer.layer} · {layer.note}</p>)}
      {f.ruleId && <small>검사 규칙 · {f.ruleId}</small>}
    </div></details>;
}

type CostItem = NonNullable<Report["costReview"]>["items"][number];
function CostLine({item}: {item:CostItem}) {
  const {change:r, monthlyDeltaUsd:usd, pricing} = item;
  const url = r.priceUrl || pricing?.url;
  return <details className="prr-item"><summary>
    <span>{services[r.service] ?? r.service} <code>{r.operation}</code></span>
    <b className={usd===null ? "prr-pending" : "prr-money"}>{usd===null ? pricing?.needed ?? "사용량 확인 필요" : money(usd)}</b>
  </summary><div className="prr-detail">
    <p><strong>변경 전 → 후</strong> {r.unit} {num(r.before)} → {num(r.after)}</p>
    {r.usdPerMillion!=null && <p><strong>적용 단가</strong> 100만 단위당 ${num(r.usdPerMillion)}{!r.priceUrl && " · 프로젝트 설정"}</p>}
    {!!r.evidence.length && <ul>{r.evidence.map((e,i)=><li key={i}><code>{e}</code></li>)}</ul>}
    {url && <p><a href={url}>AWS 공식 요금표</a> {pricing?.published?.slice(0,10)}</p>}
    {pricing?.rateCode && <small>요금 코드 · {pricing.rateCode}</small>}
  </div></details>;
}

export function ReportView({report,id}: {report:Report; id:string}) {
  const groups = new Map<string,Finding[]>([["SECURITY",[]],["DATABASE",[]],["COST",[]]]);
  for (const f of report.findings) {
    const key = f.category || "GENERAL";
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(f);
  }
  const cost=report.costReview;
  const items=[...(cost?.items ?? [])].sort((a,b)=>
    Number(a.monthlyDeltaUsd===null)-Number(b.monthlyDeltaUsd===null) ||
    Math.abs(b.monthlyDeltaUsd ?? 0)-Math.abs(a.monthlyDeltaUsd ?? 0));
  const serviceNames = [...new Set(items.map(({change}) => services[change.service] ?? change.service))];
  const priced=items.filter(i=>i.monthlyDeltaUsd!==null);
  const subtotal=priced.reduce((v,i)=>v+(i.monthlyDeltaUsd ?? 0),0);
  const pending=items.length-priced.length;
  const files=report.changeEvidence?.files ?? [];
  const notes=report.changeEvidence?.analysisNotes ?? [];
  return <main className="prr">
    <header className="prr-intro"><h1>{report.prNumber ? `PR #${report.prNumber}` : `리뷰 #${id}`} 분석 보고서</h1>
      {report.headSha && <p>분석 커밋 <code>{report.headSha.slice(0, 12)}</code></p>}
      {report.verdict && <p>{verdicts[report.verdict] ?? report.verdict}</p>}
      {report.status !== "DONE" && <p>{statuses[report.status] ?? report.status}</p>}
    </header>
    <section aria-label="분석 결과">
    {[...groups].map(([key,findings])=>{
      if (key === "SECURITY") {
        return report.status === "DONE"
          ? <SecurityReport key={key} findings={findings} evidence={report.changeEvidence} />
          : null;
      }
      const isCost=key==="COST";
      const count=findings.length+(isCost?items.length:0);
      if (!count && !(isCost && cost?.notes.length)) return null;
      const caption=isCost && priced.length ? (pending ? "산정분 월 " : "월 ") + money(subtotal) : undefined;
      return <Group key={key} title={names[key] ?? key} caption={caption}
        preview={isCost ? serviceNames : findings.map(f=>f.title)}>
        {isCost && cost && <p className="prr-basis">{cost.region} · 월 {num(cost.monthlyRuns)}회 기준</p>}
        {isCost && items.map(i=><CostLine key={i.change.service+"/"+i.change.operation} item={i}/>)}
        {findings.map(f=><FindingItem key={f.id} f={f}/>)}
        {isCost && cost && <details className="prr-item"><summary>비용 산정 기준</summary><div className="prr-detail">
          <p>호출 위치는 월 실행마다 한 번 호출한다고 가정합니다. 실측 단위는 두 커밋에서 같은 시나리오를 실행한 결과입니다.</p>
          <p>요청료는 할인·무료 구간 적용 전 USD 기준입니다. 저장, 실행 시간, 전송료는 해당 항목이 있을 때만 반영합니다.</p>
          <p>Python boto3, JS·TS SDK v3, Java SDK v2의 직접 호출을 비교합니다. 래퍼·반복 횟수·인자 변경은 실측이 없으면 누락될 수 있습니다.</p>
          {report.awsCost?.status==="SCENARIO_FAILED" && <p>비용 시나리오 실행 실패 · 소스 비교 결과만 표시합니다.</p>}
          {report.awsCost?.status==="SCENARIO_CHANGED" && <p>비용 시나리오 변경 · 두 실행 결과를 직접 비교할 수 없습니다.</p>}
          {cost.notes.map((n,i)=><p key={i}>{n}</p>)}
        </div></details>}
      </Group>;
    })}</section>
    <section className="prr-context" aria-label="리뷰 근거">
      {report.summary && <Group title="리뷰 요약"><p>{report.summary}</p></Group>}
      {!!files.length && <Group title="변경 파일">{files.map(f=><p key={f.path}><code>{f.path}</code> · +{f.additions} / −{f.deletions}</p>)}</Group>}
      {!!notes.length && <Group title="분석 범위와 제한"><ul>{[...new Set(notes)].map(n=><li key={n}>{n}</li>)}</ul></Group>}
    </section></main>;
}
