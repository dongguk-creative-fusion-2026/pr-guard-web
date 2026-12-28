import type { ReactNode } from "react";
import { queryHeadline, type QueryPicture } from "@/lib/queries";

const MAX_DOTS = 40;
const MAX_ROWS = 5;

/** 점 하나 = DB 에 보낸 요청 한 번 */
function Dots({ name, count, after }: { name: string; count: number; after?: boolean }) {
  return (
    <div className={`prr-dots ${after ? "after" : ""}`}>
      <span>{name}</span>
      <div aria-hidden="true">
        {Array.from({ length: Math.min(count, MAX_DOTS) }, (_, i) => <i key={i} />)}
        {count > MAX_DOTS && <small>+{count - MAX_DOTS}</small>}
      </div>
      <b>{count}번</b>
    </div>
  );
}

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

/** 반복이 왜 문제인지. 항목이 여러 개여도 맨 위에 한 번만 보여 준다 */
export function QueryIntro({ pictures }: { pictures: QueryPicture[] }) {
  const repeat = pictures.find((p) => p.kind !== "increase");
  const verb = repeat?.kind === "write" ? "저장하" : "가져오";
  return (
    <div className="prr-query-intro">
      {repeat && (
        <>
          <p>
            {repeat.kind === "write"
              ? "택배를 한 번에 모아 부치지 않고, 상자마다 우체국에 다시 다녀오는 것과 같아요."
              : "장을 볼 때 살 것을 적어 한 번에 사지 않고, 물건마다 마트에 다시 다녀오는 것과 같아요."}{" "}
            지금은 괜찮아 보여도 데이터가 많아지면 느려질 수 있어요.
          </p>
          <div className="prr-trips">
            <div>
              <Trips many />
              <span><b>지금</b> 하나씩 여러 번 {verb}기</span>
            </div>
            <div>
              <Trips many={false} />
              <span><b>고치면</b> 묶어서 한 번에 {verb}기</span>
            </div>
          </div>
        </>
      )}
      <p className="prr-key"><i />점 하나는 DB(데이터 저장소)에 한 번 다녀온 것이에요. 기능을 한 번 실행해서 센 횟수예요.</p>
    </div>
  );
}

/** 쿼리 지적 하나. 그림을 먼저, 코드 정보는 접어서 (children) */
export function QueryVisual({ picture, children }: { picture: QueryPicture; children: ReactNode }) {
  const { kind, table, rows } = picture;
  const read = kind === "read";
  return (
    <article className="prr-query">
      <h3>{queryHeadline(picture)}</h3>
      {rows.slice(0, MAX_ROWS).map((r) => (
        <div key={r.label} className="prr-dotset">
          <small>기능 <code>{r.label}</code></small>
          <Dots name="변경 전" count={r.before} />
          <Dots name="변경 후" count={r.after} after />
        </div>
      ))}
      {rows.length > MAX_ROWS && <p>이 밖에 {rows.length - MAX_ROWS}곳은 아래 자세한 정보에 있어요.</p>}
      {kind === "increase" ? (
        <p>같은 기능을 쓰는데 DB 에 더 자주 다녀와요. 새 기능에 꼭 필요한 요청이라면 괜찮아요.</p>
      ) : (
        <p className="prr-ask">
          <b>AI 에게 이렇게 부탁해 보세요</b>
          “{rows[0].label} 에서 {table ? `${table} ` : ""}{read ? "조회가" : "저장이"} {rows[0].after}번 반복돼. 한 번에 {read ? "가져오" : "저장하"}도록 고쳐줘.”
        </p>
      )}
      {children}
    </article>
  );
}
