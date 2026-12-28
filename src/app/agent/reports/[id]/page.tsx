import { cookies } from "next/headers";
import { API_BASE } from "@/lib/api";

import { ReportView, type Report } from "./ReportView";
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
  return <ReportView report={report} id={id} />;
}
