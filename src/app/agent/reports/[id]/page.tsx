import { cookies } from "next/headers";
import { API_BASE } from "@/lib/api";

import { ReportView, type Report } from "./ReportView";
import { SecurityReport } from "./SecurityReport";
import "./report.css";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = (await cookies()).get("agent_session")?.value;
  if (!/^\d+$/.test(id)) return <main>잘못된 보고서 주소입니다.</main>;
  const response = await fetch(API_BASE + "/api/v1/analyses/" + id, {
    headers: token ? { Authorization: "Bearer " + token } : {}, cache: "no-store",
  });
  if (!response.ok) return <main>분석을 열 수 없습니다. 로그인 상태와 프로젝트 권한을 확인하세요.</main>;
  const report: Report = await response.json();
  // Render security on the server. Raw evidence must not travel in the cost chart's client props.
  const { guarddog, securityStages, ...otherEvidence } = report.changeEvidence ?? {};
  const security = report.status === "DONE"
    ? <SecurityReport findings={report.findings} evidence={{ guarddog, securityStages }} />
    : null;
  const clientReport: Report = {
    ...report, changeEvidence: otherEvidence,
    findings: report.findings.filter(f => f.category !== "SECURITY"),
  };
  return <ReportView report={clientReport} id={id} security={security} />;
}
