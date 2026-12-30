import { Logo } from "@/components/Logo";
import LocalCliHome from "./LocalCliHome";
import Dashboard from "./dashboard/page";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ pr?: string | string[] }> }) {
  if (process.env.PRGUARD_INSTALLER_SHA256) {
    return <><header className="pbar"><span className="pbar-brand"><Logo /> PR Guard</span></header>
      <main className="home"><h1>Codex에서 PR 분석하기</h1>
        <p>Windows용 설치 파일을 열면 PR Guard CLI와 Skill이 함께 설치됩니다.</p>
        <p><a className="btn" href="/downloads/prguard" download>Codex에 연결</a></p>
        <p>설치한 뒤 새 Codex 대화에 샌드박스 PR 링크를 붙여 넣으세요.</p>
      </main></>;
  }
  if (process.env.PRGUARD_LOCAL_CLI === "true") {
    return <LocalCliHome pr={(await searchParams).pr} />;
  }
  return <Dashboard />;
}
