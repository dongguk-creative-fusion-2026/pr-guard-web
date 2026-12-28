export default async function Connect({ searchParams }: {
  searchParams: Promise<{ code?: string }>
}) {
  const { code } = await searchParams;
  if (!code || !/^[0-9A-F]{16}$/.test(code)) return <main>데스크톱 앱에서 로그인을 다시 시작하세요.</main>;
  return <main style={{ maxWidth: 520, margin: "12vh auto", padding: 24 }}>
    <h1>PR Guard 데스크톱 연결</h1>
    <p>데스크톱에 표시된 코드와 일치하면 GitHub 계정으로 연결하세요.
      연결한 앱에서 초대받은 프로젝트의 PR 분석을 요청하고 결과를 읽을 수 있습니다.</p>
    <p><strong>{code}</strong></p>
    <form action="/agent/oauth/start" method="post">
      <input type="hidden" name="code" value={code} />
      <button type="submit">GitHub로 로그인하고 연결</button>
    </form>
  </main>;
}
