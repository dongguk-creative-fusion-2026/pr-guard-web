"use client";

import { useState, type ReactNode } from "react";
import type { Finding } from "@/lib/securityReport";
import type { GuardDogReport } from "@/lib/guarddog";
import { queryHeadline, queryPicture } from "@/lib/queries";
import { Logo } from "@/components/Logo";
import { QueryVisual } from "./QueryVisual";

export type Report = {
  repository?: string; prNumber?: number; headSha: string; status: string; verdict?: string; summary?: string; findings: Finding[];
  awsCost?: { status: string } | null;
  costReview?: { monthlyRuns: number; region: string; notes: string[]; items: {
    change: { service: string; operation: string; unit: string; before: number; after: number;
      evidence: string[]; usdPerMillion: number | null; priceUrl: string | null }; monthlyDeltaUsd: number | null;
    pricing?: { maxUnits?:number|null; needed?: string; published?: string; rateCode?: string; url?: string };
    recurring?: {unitRate:number; periodsPerMonth:number; before:number; after:number};
  }[] };
  changeEvidence?: {
    guarddog?: GuardDogReport | null;
    securityStages?: Record<string, string> | null;
    baseSha?: string;
    awsSourceCost?: { monthlyRuns?: number | null };
    files?: { path: string; additions: number; deletions: number }[];
    analysisNotes?: string[];
  } | null;
};

const names: Record<string, string> = {
  COST: "AWS 비용", DATABASE: "DB 최적화", SECURITY: "보안", IMPACT: "변경 영향",
  INTENT: "변경 의도", RISK: "변경 위험도", GENERAL: "일반 리뷰",
};
const services: Record<string,string> = { servicediscovery: "AWS Cloud Map", secretsmanager: "Secrets Manager",
  ec2:"EC2", rds:"RDS", elbv2:"Elastic Load Balancing", kinesis: "Kinesis", lambda: "Lambda", s3: "S3", sqs: "SQS", sns: "SNS", dynamodb: "DynamoDB", kms: "KMS" };
const severity: Record<string,string> = { BLOCKER: "차단", MAJOR: "주요", MINOR: "경미", INFO: "참고" };
const statuses: Record<string,string> = { RUNNING: "분석 중", PENDING: "분석 대기",
  FAILED: "분석 실패", SUPERSEDED: "새 커밋으로 대체" };
const verdicts: Record<string,string> = { MERGEABLE: "머지 가능", NEEDS_CHANGES: "수정 후 머지", NOT_RECOMMENDED: "머지 비권장" };
const num = (n: number) => n.toLocaleString("ko-KR");
const money = (n: number) => (n < 0 ? "−" : n > 0 ? "+" : "") + "$" +
  Math.abs(n).toLocaleString("en-US",{minimumFractionDigits:2, maximumFractionDigits:8});

function Group({title, caption, preview, open, children}: {title:string; caption?:string; preview?:string[]; open?:boolean; children:ReactNode}) {
  return <details className="prr-group" open={open}><summary>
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
const dollars = (value: number) => "$" + value.toLocaleString("en-US", {minimumFractionDigits:2, maximumFractionDigits:8});

function monthlyCosts(item:CostItem, runs:number) {
  if (item.recurring && item.monthlyDeltaUsd != null) return {...item.recurring,delta:item.monthlyDeltaUsd};
  const r=item.change;
  if (item.monthlyDeltaUsd == null || r.usdPerMillion == null) return null;
  const rate = r.usdPerMillion * runs / 1_000_000;
  return {before:r.before * rate, after:r.after * rate, delta:item.monthlyDeltaUsd};
}

function totals(items:CostItem[], runs:number) {
  const amounts=items.flatMap(item=>monthlyCosts(item,runs) ?? []);
  if (!amounts.length) return null;
  return amounts.reduce((sum,v)=>({before:sum.before+v.before, after:sum.after+v.after, delta:sum.delta+v.delta}),
    {before:0,after:0,delta:0});
}

type ServiceCosts = {
  key:string; rows:CostItem[]; sum:ReturnType<typeof totals>; partial:boolean;
};

const servicePalette:Record<string,string> = {ec2:"#eaa067",rds:"#80a6ec",sqs:"#d988b6",s3:"#8cbe82",
  lambda:"#e9c264",secretsmanager:"#8acac5",elbv2:"#ad99da"};
function serviceColor(key:string) {
  const hue=Array.from(key).reduce((hash,c)=>(hash*31+c.charCodeAt(0))%360,0);
  return servicePalette[key] ?? `hsl(${hue} 54% 69%)`;
}
function MonthlyChart({groups}: {groups:ServiceCosts[]}) {
  const priced = groups.flatMap(({key,sum}) => sum ? [{key,name:services[key] ?? key, ...sum}] : []);
  if (!priced.length) return null;
  const peak = priced.reduce((value,row) => Math.max(value,row.before,row.after),0);
  const magnitude = peak ? 10 ** Math.floor(Math.log10(peak)) : 1;
  const ceiling = Math.ceil(peak / magnitude) * magnitude || 1;
  const tick = (value:number) => value.toLocaleString("en-US",{maximumSignificantDigits:4});
  const totalAfter = priced.reduce((total,row)=>total+row.after,0);
  const ranked = priced.toSorted((a,b)=>b.after-a.after);
  const slices = ranked.slice(0,7).map(row=>({name:row.name,value:row.after,color:serviceColor(row.key)}));
  if (ranked.length>7) slices.push({name:"기타 서비스",value:ranked.slice(7).reduce((sum,row)=>sum+row.after,0),color:"#999da5"});
  let end = 0;
  const stops = slices.map(({value,color})=>{
    const start = end;
    end += totalAfter ? value / totalAfter * 100 : 0;
    return color+" "+start+"% "+end+"%";
  });
  return <div className="prr-panels"><figure className="prr-chart">
    <figcaption><strong>서비스별 월 예상 비용</strong><span className="prr-legend">
      <span className="prr-before">변경 전</span><span>변경 후</span>
    </span></figcaption>
    <div className="prr-chart-scroll" role="region" aria-label="서비스별 월 예상 비용 그래프" tabIndex={0}>
      <div className="prr-plot" style={{minWidth:priced.length * 72 + 48}}>
        <div className="prr-axis">{[1,.75,.5,.25,0].map(fraction=><span key={fraction}>${tick(ceiling*fraction)}</span>)}</div>
        <div className="prr-series">{priced.map(row=><a className="prr-pair" key={row.key}
          href={"#cost-detail-"+row.key} aria-label={row.name+" "+dollars(row.before)+" → "+dollars(row.after)+" 상세"}>
          <i className="prr-before" title={dollars(row.before)} style={{height:(100*row.before/ceiling)+"%"}}/>
          <i className="prr-after" style={{background:serviceColor(row.key),height:(100*row.after/ceiling)+"%"}}><b>{dollars(row.after)}</b></i>
          <span>{row.name}</span>
          <em>{dollars(row.before)} → {dollars(row.after)}</em>
        </a>)}</div>
      </div>
    </div>
  </figure><figure className="prr-share"><figcaption><strong>변경 후 비용 비중</strong></figcaption>
    <div className="prr-ring" style={{background:totalAfter ? "conic-gradient("+stops.join(",")+")" : "#383b43"}}>
      <div><small>산정된 월 비용</small><b>{dollars(totalAfter)}</b></div>
    </div>
    <ul>{slices.map(slice=><li key={slice.name}><i style={{background:slice.color}}/>{slice.name}<b>{dollars(slice.value)}</b></li>)}</ul>
  </figure></div>;
}

const volumes = ["0","1000","10000","100000","1000000","2000000","10000000","custom"];
const volumeLabel = new Intl.NumberFormat("ko-KR",{notation:"compact"});

function CostLedger({items,report}: {items:CostItem[]; report:Report}) {
  const initialRuns = report.costReview!.monthlyRuns;
  const initial = initialRuns > 0 ? String(initialRuns) : "";
  const [choice,setChoice] = useState(volumes.includes(initial) ? initial : initial ? "custom" : "");
  const [custom,setCustom] = useState(initial);
  const index = volumes.indexOf(choice);
  const input = choice === "custom" ? custom : choice;
  const valid = /^\d+$/.test(input) && Number(input) <= 1_000_000_000_000;
  const runs = valid ? Number(input) : 0;
  const groups=new Map<string,CostItem[]>();
  for (const item of items) {
    const key=item.change.service;
    if (!groups.has(key)) groups.set(key,[]);
    const rate = item.change.usdPerMillion;
    if (item.recurring || rate == null || item.change.unit === "리소스") {
      groups.get(key)!.push(item);
      continue;
    }
    const limit=item.pricing?.maxUnits;
    const overTier=limit != null && runs*Math.max(item.change.before,item.change.after)>limit;
    groups.get(key)!.push({...item,
      monthlyDeltaUsd: valid && !overTier ? (item.change.after-item.change.before)*rate*runs/1_000_000 : null,
      pricing:{...item.pricing,needed:overTier ? "단가 적용 구간 초과" : "월 사용량 입력 필요"}
    });
  }
  const serviceCosts = Array.from(groups, ([key,rows]) => ({
    key, rows, sum:totals(rows,runs), partial:rows.some(row=>monthlyCosts(row,runs) === null)
  }));
  return <div className="prr-ledger">
    {items.some(item=>item.change.usdPerMillion!=null && !item.recurring) && <div className="prr-volume">
      <label htmlFor="prr-volume-choice">월 사용량</label>
      <div className="prr-stepper">
        <button type="button" aria-label="이전 월 사용량" disabled={index<=0} onClick={()=>setChoice(volumes[index-1])}>‹</button>
        <select id="prr-volume-choice" value={choice} onChange={event=>setChoice(event.target.value)}>
          {!initial && <option value="" disabled>선택</option>}
          {volumes.map(value=><option key={value} value={value}>{value==="custom" ? "직접 입력" : volumeLabel.format(Number(value))+" 회"}</option>)}
        </select>
        <button type="button" aria-label="다음 월 사용량" disabled={index===volumes.length-1} onClick={()=>setChoice(volumes[index+1])}>›</button>
      </div>
      {choice==="custom" && <label><input type="text" inputMode="numeric" aria-label="월 사용량 직접 입력" value={custom} placeholder="실행 횟수" aria-invalid={!!input && !valid}
        onChange={event=>setCustom(event.target.value)}/> 회</label>}
      {!!input && !valid && <small>0~1조 사이 정수</small>}
    </div>}
    <MonthlyChart groups={serviceCosts}/>
    <div className="prr-columns"><span>서비스</span><span>변경 전 / 월</span><span>변경 후 / 월</span><span>차이</span></div>
    {serviceCosts.map(({key,rows,sum,partial})=>{
      return <details className="prr-service" key={key}><summary>
        <span><i className="prr-service-dot" style={{background:serviceColor(key)}}/>{services[key] ?? key}{sum && partial && <small className="prr-partial">일부 미산정</small>}</span><span>{sum ? dollars(sum.before) : "—"}</span>
        <b>{sum ? dollars(sum.after) : "—"}</b><span>{sum ? money(sum.delta) : "미산정"}</span>
      </summary><div id={"cost-detail-"+key}>
        {rows.map(item=><CostLine key={item.change.operation} item={item} report={report} runs={runs}/>)}</div></details>;
    })}
  </div>;
}

function CostLine({item,report,runs}: {item:CostItem; report:Report; runs:number}) {
  const {region} = report.costReview!;
  const {change:r, monthlyDeltaUsd:usd, pricing} = item;
  const amounts=monthlyCosts(item,runs);
  const url = r.priceUrl || pricing?.url;
  const sourceCount = r.unit === "호출 위치";
  const usageUnit = sourceCount ? "호출" : r.unit.replace(/^실측 /,"");
  const evidence = report.changeEvidence;
  const diff = report.repository && /^[\w.-]+\/[\w.-]+$/.test(report.repository) && report.prNumber
    ? "https://github.com/"+report.repository+"/pull/"+report.prNumber+"/files" : null;
  const storage = r.service === "s3" && r.operation === "Storage";
  const fixed = r.unit === "리소스";
  const recurring = item.recurring;
  return <details className="prr-item"><summary>
    <span><code>{r.operation}</code></span>
    <b className={usd===null ? "prr-pending" : "prr-money"}>{usd===null ? "미산정" : amounts ? dollars(amounts.before)+" → "+dollars(amounts.after)+" / 월" : money(usd)}</b>
  </summary><div className="prr-detail">
    <dl className="prr-facts">
      <dt>{fixed ? "리소스 변경" : sourceCount ? "코드 변경" : "사용량 변화"}</dt><dd>{r.unit} {num(r.before)} → {num(r.after)}
        {r.evidence.map((line,i)=><div key={i}>{line.replace(/^head /,"변경 후 · ").replace(/^base /,"변경 전 · ")}</div>)}
        {diff && <a href={diff}>PR diff 보기</a>}</dd>
      {recurring && <><dt>월 유지비</dt><dd>{["ec2","rds"].includes(r.service) ? "각 생성 위치에서 1회 성공한 구성 기준" : "스택 1개 배포"} · 리소스당 {dollars(recurring.unitRate)}{recurring.periodsPerMonth === 1 ? " / 월" : " / 시간 × "+num(recurring.periodsPerMonth)+"시간"} · 요청 0건 기준</dd></>}
      {!fixed && usd != null && <><dt>사용량 가정</dt><dd>월 {num(runs)}회 실행{sourceCount && " · 실행마다 각 호출 위치를 1회 통과"}</dd></>}
      {amounts && r.usdPerMillion != null && <><dt>월 비용 계산</dt><dd>월 {usageUnit} 변화 {num((r.after-r.before)*runs)} × {dollars(r.usdPerMillion)} / 100만 = <b>{money(amounts.delta)}</b></dd></>}
      {usd == null && <><dt>필요한 입력</dt><dd>{pricing?.needed || (storage ? "객체 보관 기간과 스토리지 클래스" : "과금 단위와 해당 단위의 월 사용량")}</dd>
        </>}
      <dt>산정 범위</dt><dd>{region} · {r.operation}{usd != null && (fixed || r.priceUrl ? " · 공개 단가" : " · 프로젝트 단가")}</dd>
    </dl>
    <details className="prr-proof"><summary>산정 근거</summary>
      {report.headSha && <p>비교 커밋 · <code>{evidence?.baseSha && evidence.baseSha.slice(0,8)+" → "}{report.headSha.slice(0,8)}</code></p>}
      {url && <p><a href={url}>AWS 공식 요금표</a> {pricing?.published && " · 게시 "+pricing.published.slice(0,10)}</p>}
      {pricing?.rateCode && <p>요금 코드 · <code>{pricing.rateCode}</code></p>}
    </details>
  </div></details>;
}

export function ReportView({report,id,security}: {report:Report; id:string; security:ReactNode}) {
  const groups = new Map<string,Finding[]>([["DATABASE",[]],["COST",[]]]);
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
  const files=report.changeEvidence?.files ?? [];
  const notes=report.changeEvidence?.analysisNotes ?? [];
  return <main className="prr">
    <header className="prr-intro">
      <div className="prr-top">
        <strong><Logo size={21} />PR Guard</strong>
        {report.repository && <span>{report.repository}</span>}
        {report.headSha && <code aria-label="분석 커밋" title={report.headSha}>
          <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <circle cx="8" cy="8" r="3.5"/><path d="M0 8h4M12 8h4"/>
          </svg>{report.headSha.slice(0, 12)}
        </code>}
      </div>
      <div className="prr-title">
        <h1>{report.prNumber ? `PR #${report.prNumber}` : `리뷰 #${id}`} 분석 보고서</h1>
        {report.verdict && <span data-verdict={report.verdict}>{verdicts[report.verdict] ?? report.verdict}</span>}
        {report.status !== "DONE" && <span>{statuses[report.status] ?? report.status}</span>}
      </div>
    </header>
    <section aria-label="분석 결과">
    {security}
    {[...groups].map(([key,findings])=>{
      const isCost=key==="COST";
      const count=findings.length+(isCost?items.length:0);
      if (!count && !(isCost && cost?.notes.length)) return null;
      const pictures=findings.flatMap(f=>queryPicture(f) ?? []);
      return <Group key={key} title={names[key] ?? key}
        open={key==="DATABASE"}
        preview={isCost ? serviceNames : findings.map(f=>{const picture=queryPicture(f); return picture ? queryHeadline(picture) : f.title;})}>
        {isCost && cost && items.length>0 && <CostLedger items={items} report={report}/>}
        {pictures.length>0 && <QueryVisual pictures={pictures}/>}
        {findings.filter(f=>!queryPicture(f)).map(f=><FindingItem key={f.id} f={f}/>)}
        {isCost && cost && <details className="prr-item"><summary>비용 산정 기준</summary><div className="prr-detail">
          <p>{cost.region}</p>
          <p>리전에 적용되는 할인 전 USD 기준입니다.</p>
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
