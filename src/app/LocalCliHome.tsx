import Link from "next/link";
import { Logo } from "@/components/Logo";
import { API_BASE } from "@/lib/api";
import styles from "./LocalCliHome.module.css";

const sandbox = "dongguk-creative-fusion-2026/pr-guard-sandbox";
const statuses: Record<string, string> = {
  PENDING: "분석 대기", RUNNING: "분석 중", FAILED: "분석 실패", SUPERSEDED: "새 커밋으로 대체됨",
};

async function lookup(number: string) {
  const prUrl = "https://github.com/" + sandbox + "/pull/" + number;
  try {
    const response = await fetch(API_BASE + "/api/v1/analyses/lookup?" + new URLSearchParams({ prUrl }), {
      cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    if (response.status === 429) return <p>GitHub 조회 한도에 도달했습니다. 잠시 후 다시 시도하세요.</p>;
    if (response.status === 404) return <p>샌드박스 연결과 PR 번호를 확인하세요.</p>;
    if (!response.ok) return <p>조회에 실패했습니다. API와 샌드박스 설정을 확인하세요.</p>;
    const { review, currentHeadSha, title } = await response.json();
    if (!review) return <p>저장된 리뷰가 없습니다. 아래 명령으로 분석을 시작하세요.</p>;
    if (!Number.isSafeInteger(review.analysisId) || review.analysisId < 1 || review.prNumber !== Number(number)) {
      return <p>요청한 PR의 보고서를 확인할 수 없습니다.</p>;
    }
    const path = "/agent/reports/" + review.analysisId;
    return <>
      <h2>#{number} · {title}</h2>
      {currentHeadSha && review.headSha !== currentHeadSha &&
        <p className={styles.warning}>이전 커밋의 리뷰입니다. 현재 코드와 다를 수 있습니다.</p>}
      {review.status === "DONE" ? <div className={styles.links}>
        <Link href={path + "#security"} prefetch={false}>보안 상세</Link>
        <Link href={path} prefetch={false}>전체 보고서</Link>
      </div> : <p>{statuses[review.status] ?? "상태 확인 필요"} · 분석 번호 {review.analysisId}</p>}
    </>;
  } catch {
    return <p>서버에 연결하지 못했습니다. API가 실행 중인지 확인하세요.</p>;
  }
}

export default async function LocalCliHome({ pr }: { pr?: string | string[] }) {
  const valid = typeof pr === "string" && /^[1-9][0-9]{0,9}$/.test(pr) && Number(pr) <= 2147483647;
  const number = valid ? pr : "8";
  return <>
    <header className="pbar"><span className="pbar-brand"><Logo /> PR Guard</span>
      <Link href="/dashboard" prefetch={false}>프로젝트 대시보드</Link>
    </header>
    <main className={styles.home} data-local-cli="true">
      <p className={styles.label}>PR Guard CLI · 로컬 샌드박스</p>
      <h1>PR 분석 보고서</h1>
      <p>pr-guard-sandbox에서 분석한 PR의 보안, DB 쿼리, AWS 비용을 확인하세요.</p>
      <form action="/" method="get">
        <label htmlFor="pr">샌드박스 PR 번호</label>
        <div className={styles.controls}>
          <input id="pr" name="pr" inputMode="numeric" required pattern="[1-9][0-9]{0,9}" defaultValue={number} />
          <button type="submit">저장된 리뷰 조회</button>
        </div>
      </form>
      {pr !== undefined && <section aria-label="조회 결과" className={styles.result}>
        {valid ? await lookup(number) : <p>올바른 PR 번호를 입력하세요.</p>}
      </section>}
      <h2>CLI로 분석하기</h2>
      <p>Windows 실행 도구에서 Check.cmd를 열고 PR 번호를 입력하세요.
        소스에서 실행할 때는 pr-guard-api 폴더에서 아래 명령을 사용하세요.</p>
      <pre><code>py -3 scripts/security_local.py check {number}</code></pre>
      <a href={"https://github.com/" + sandbox + "/pulls"}>샌드박스에서 열린 PR 보기 ↗</a>
    </main>
  </>;
}
