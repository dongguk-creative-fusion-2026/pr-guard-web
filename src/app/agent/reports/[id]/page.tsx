import { cookies } from "next/headers";
import { API_BASE } from "@/lib/api";

type Finding = { id: number; title: string; file?: string; line?: number; evidence?: string };
type Report = {
  headSha: string; status: string; verdict?: string; summary?: string; findings: Finding[];
  changeEvidence?: { files?: { path: string; additions: number; deletions: number }[]; analysisNotes?: string[] } | null;
};

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = (await cookies()).get("agent_session")?.value;
  if (!token) return <main>데스크톱 앱에서 GitHub 계정을 연결한 브라우저로 열어주세요.</main>;
  if (!/^\d+$/.test(id)) return <main>잘못된 보고서 주소입니다.</main>;
  const response = await fetch(API_BASE + "/api/v1/analyses/" + id, {
    headers: { Authorization: "Bearer " + token }, cache: "no-store",
  });
  if (!response.ok) return <main>분석을 열 수 없습니다. 로그인 상태와 프로젝트 권한을 확인하세요.</main>;
  const report: Report = await response.json();
  return <main style={{ maxWidth: 800, margin: "5vh auto", padding: 24 }}>
    <h1>PR 분석 결과</h1>
    <p><code>{report.headSha.slice(0, 7)}</code> · {report.status} {report.verdict}</p>
    <p style={{ whiteSpace: "pre-wrap" }}>{report.summary}</p>
    {!!report.changeEvidence?.files?.length && <details>
      <summary>분석한 변경 파일 {report.changeEvidence.files.length}개</summary>
      <ul>{report.changeEvidence.files.map(f => <li key={f.path}>
        <code>{f.path}</code> · {f.additions}줄 추가, {f.deletions}줄 삭제
      </li>)}</ul>
    </details>}
    {!!report.changeEvidence?.analysisNotes?.length && <section><h2>분석 범위와 제한</h2>
      <ul>{[...new Set(report.changeEvidence.analysisNotes)].map(note => <li key={note}>{note}</li>)}</ul>
    </section>}
    {report.findings.map(f => <section key={f.id}><h2>{f.title}</h2>
      <p>{f.file}{f.line ? "#" + f.line : ""}</p><p>{f.evidence}</p></section>)}
  </main>;
}
