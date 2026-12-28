import type { QueryPicture } from "@/lib/queries";

const MAX_BARS = 10;

/** 앱과 DB 사이를 여러 번 오가는 그림 · 한 번만 오가는 그림 */
function Trips({ many }: { many: boolean }) {
  const lines = many ? [18, 32, 46, 60, 74] : [46];
  return (
    <svg viewBox="0 0 240 92" className={many ? "many" : "once"} aria-hidden="true">
      <rect x="4" y="22" width="52" height="48" rx="6" className="box" />
      <text x="30" y="51">앱</text>
      <path d="M184 26v40c0 6 11 10 26 10s26-4 26-10V26" className="box" />
      <ellipse cx="210" cy="26" rx="26" ry="9" className="box" />
      <text x="210" y="58">DB</text>
      {lines.map((y) => (
        <g key={y} className="trip">
          <line x1="66" y1={y} x2="168" y2={y} />
          <path d={`M168 ${y - 4}l8 4-8 4z`} />
        </g>
      ))}
    </svg>
  );
}

function Bar({ count, peak, after }: { count: number; peak: number; after?: boolean }) {
  return (
    <div className={`prr-hbar ${after ? "after" : ""}`} title={`${after ? "변경 후" : "변경 전"} ${count}회`}>
      <i style={{ width: `${(count / peak) * 100}%` }} />
      <b>{count}회</b>
    </div>
  );
}

/** 쿼리 지적 전체를 그래프 하나로. 코드 정보는 리뷰 화면의 "쿼리 비교" 에 있다 */
export function QueryVisual({ pictures }: { pictures: QueryPicture[] }) {
  const what = { read: "조회", write: "저장", increase: "전체 요청" };
  const bars = pictures
    .flatMap((p) => p.rows.map((r) => ({ ...r, what: p.table ? `${p.table} ${what[p.kind]}` : what[p.kind] })))
    .sort((a, b) => b.after - a.after);
  const peak = Math.max(1, ...bars.flatMap((r) => [r.before, r.after]));
  const repeat = pictures.find((p) => p.kind !== "increase");
  const verb = repeat?.kind === "write" ? "저장" : "조회";
  return (
    <div className="prr-query">
      <figure>
        <figcaption>
          <strong>기능 1회 실행당 DB 요청 횟수</strong>
          <span><i />변경 전</span>
          <span className="after"><i />변경 후</span>
        </figcaption>
        {bars.slice(0, MAX_BARS).map((r) => (
          <div key={r.label + r.what} className="prr-hrow">
            <div><code>{r.label}</code><small>{r.what}</small></div>
            <div>
              <Bar count={r.before} peak={peak} />
              <Bar count={r.after} peak={peak} after />
            </div>
          </div>
        ))}
        {bars.length > MAX_BARS && <small>외 {bars.length - MAX_BARS}개</small>}
      </figure>
      {repeat && (
        <div className="prr-trips">
          <div>
            <Trips many />
            <span><b>현재</b> 한 건씩 반복 {verb}</span>
          </div>
          <div>
            <Trips many={false} />
            <span><b>개선 후</b> 묶어서 한 번에 {verb}</span>
          </div>
        </div>
      )}
    </div>
  );
}
