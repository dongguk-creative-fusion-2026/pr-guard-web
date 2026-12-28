export type Finding = {
  id: number; category?: string; severity?: string; ruleId?: string; source?: string;
  title: string; message?: string; file?: string; line?: number; evidence?: string;
  grounding?: { status?: string; layers?: { layer: string; note: string }[] };
};

export const levels = ["BLOCKER", "MAJOR", "MINOR", "INFO", "UNKNOWN"] as const;
export type Level = typeof levels[number];
export const severityNames: Record<Level, string> = {
  BLOCKER: "차단", MAJOR: "주요", MINOR: "경미", INFO: "참고", UNKNOWN: "미분류",
};

export function levelOf(f: Finding): Level {
  return levels.find(level => level === f.severity) ?? "UNKNOWN";
}

export function guidance(f: Finding): [string, string] {
  switch (f.ruleId) {
    case "HARDCODED_SECRET":
      return ["비밀값 검사", "노출된 키는 폐기하고 재발급하세요. 새 값은 비밀 저장소에서 읽도록 변경하세요."];
    case "AST_AUTH_REMOVED":
      return ["인증·인가 검사", "기존 접근 제어가 유지되는지 확인하고 비로그인 사용자와 권한이 없는 사용자의 요청을 테스트하세요."];
    case "GUARDDOG_DEPENDENCY_RISK":
      return ["GuardDog", "아래 의존성 검사에서 패키지와 버전, 위험 신호를 확인하세요. 출처를 확인하기 전에는 도입을 보류하세요."];
    case "SEMGREP":
      return ["Semgrep", "탐지 규칙과 실제 코드 경로를 대조하고 수정 후 같은 규칙으로 다시 검사하세요."];
    case "SONAR_ISSUE":
      return ["Sonar", "해당 규칙의 설명을 확인하고 변경한 위치를 다시 검사하세요."];
    default:
      return [f.source === "LLM" || f.ruleId === "LLM_REVIEW" ? "AI 리뷰" : "기타 검사",
              "변경된 코드와 지적 근거를 대조하고 재현 여부를 확인하세요."];
  }
}

export function securityReport(findings: Finding[]) {
  const active: Finding[] = [];
  const excluded: Finding[] = [];
  const counts: Record<Level, number> = { BLOCKER: 0, MAJOR: 0, MINOR: 0, INFO: 0, UNKNOWN: 0 };
  const sources = new Map<string, number>();
  let aiOnly = 0;
  for (const f of findings) {
    if (f.category !== "SECURITY") continue;
    if (f.grounding?.status === "REFUTED") {
      excluded.push(f);
      continue;
    }
    if (f.grounding?.status === "AI_ONLY") aiOnly++;
    active.push(f);
    counts[levelOf(f)]++;
    const [source] = guidance(f);
    sources.set(source, (sources.get(source) ?? 0) + 1);
  }
  active.sort((a, b) => levels.indexOf(levelOf(a)) - levels.indexOf(levelOf(b)));
  return { active, excluded, counts, aiOnly, sources };
}
