import Link from "next/link";
import { requireUser } from "@/app/auth-user";
import { SiteHeader } from "@/components/site-header";
import { SyncButton } from "@/components/sync-button";
import { OperationsRefreshButton } from "@/components/operations-refresh-button";
import { isAdmin } from "@/lib/data";
import { operationsSnapshot } from "@/lib/operations-data";
import { syncFailureLabel } from "@/lib/observability";
import { tmdbReady } from "@/lib/providers";
import styles from "./operations.module.css";

export const dynamic = "force-dynamic";
const date = (value: number) => new Date(value * 1000).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
const endpointNames: Record<string, string> = { catalog: "영화 목록", search: "영화 검색", discover: "조건 검색", detail: "영화 상세", certification: "관람등급", watch: "시청처", videos: "예고편", providers: "시청처 목록", "box-office": "박스오피스", "movie-detail": "영화 상세", "movie-search": "영화 검색", other: "기타" };
export default async function OperationsPage() {
  const user = await requireUser("/admin/operations");
  let allowed = false;
  try { allowed = await isAdmin(user.userId, user.email); } catch { /* Fail closed before any operational query. */ }
  if (!allowed) return <main className="site-shell"><SiteHeader active="admin" /><div className="content-wrap inner-content"><div className="empty-panel"><h1>관리자 권한이 필요합니다</h1><Link href="/me" className="outline-button">내 취향으로</Link></div></div></main>;
  const { metrics, quota, syncs, checkedAt } = await operationsSnapshot();
  const rows = metrics.status === "fulfilled" ? metrics.value : [];
  const count = rows.reduce((sum, row) => sum + row.count, 0);
  const failures = rows.reduce((sum, row) => sum + row.failures, 0);
  return <main className="site-shell"><SiteHeader active="admin" /><div className="content-wrap inner-content">
    <Link href="/admin" className="back-link">← 리뷰 관리로</Link>
    <div className="page-heading"><p className="section-kicker">OPERATIONS</p><h1>서비스 운영 현황</h1><p>최근 24시간의 제공처 조회와 일자별 동기화 결과를 확인합니다.</p></div>
    <div className={styles.toolbar}><OperationsRefreshButton />{tmdbReady() ? <SyncButton /> : null}<small>{date(checkedAt)} 기준</small></div>
    <div className={styles.summary}><div><span>계측된 조회 · 24시간</span><strong>{metrics.status === "rejected" ? "—" : count.toLocaleString("ko-KR")}</strong></div><div><span>실패한 조회 · 24시간</span><strong>{metrics.status === "rejected" ? "—" : failures.toLocaleString("ko-KR")}</strong></div><div><span>수집된 조회 성공률</span><strong>{count ? ((count - failures) / count * 100).toFixed(1) + "%" : "—"}</strong></div></div>
    <section className={styles.panel}><h2>제공처 응답과 오류</h2>
      {metrics.status === "rejected" ? <p role="status">계측 정보를 불러올 수 없습니다. 다른 운영 도구는 계속 이용할 수 있습니다.</p> : rows.length ? <div className={styles.scroll}><table><thead><tr><th>제공처 / 기능</th><th>조회</th><th>실패</th><th>시간 초과</th><th>평균 응답</th><th>최대 응답</th></tr></thead><tbody>{rows.map(row => <tr key={row.provider + row.endpoint}><th>{row.provider.toUpperCase()} · {endpointNames[row.endpoint] ?? "기타"}</th><td>{row.count.toLocaleString("ko-KR")}</td><td>{row.failures}</td><td>{row.timeouts}</td><td>{row.averageMs.toLocaleString("ko-KR")}ms</td><td>{row.maxMs.toLocaleString("ko-KR")}ms</td></tr>)}</tbody></table></div> : <p>아직 수집된 조회가 없습니다. 기능 배포 이후의 제공처 조회부터 집계합니다.</p>}
      <p className={styles.note}>15분 단위 집계로 최근 24시간을 표시합니다. 서버 캐시에서 바로 반환된 조회는 포함되지 않을 수 있습니다. 관측 데이터는 최대 7일간 보관하며, 저장 실패나 서버 중단 시 일부 계측이 누락될 수 있습니다. API 키·검색어·이용자 정보·KOBIS 응답은 수집하지 않습니다.</p>
    </section>
    <section className={styles.panel}><h2>사이트의 분당 요청 보호 한도</h2>{quota.status === "fulfilled" ? <div className={styles.quotas}>{quota.value.map(item => <div key={item.provider}><strong>{item.provider.toUpperCase()}</strong><span>{Math.min(item.count, item.limit)} / {item.limit}회 {item.count > item.limit ? "· 제한 중" : ""}</span><progress max={item.limit} value={Math.min(item.count, item.limit)} /></div>)}</div> : <p role="status">요청 보호 카운터를 불러올 수 없습니다.</p>}<p className={styles.note}>현재 분의 사이트 내부 카운터입니다. 제공처 계약상의 잔여 할당량을 의미하지 않습니다.</p></section>
    <section className={styles.panel}><h2>일자별 최근 동기화</h2>{syncs.status === "rejected" ? <p role="status">동기화 이력을 불러올 수 없습니다.</p> : syncs.value.length ? <div className={styles.history}>{syncs.value.map(run => <article key={run.id}><div><strong>{date(run.startedAt)}</strong><span data-state={run.status}>{run.status === "success" ? "완료" : run.status === "running" ? (checkedAt - run.startedAt > 1800 ? "진행 상태 확인 필요" : "진행 중") : "실패"}</span></div><p>{run.source.toUpperCase()} · {run.itemCount}편{run.finishedAt ? ` · ${Math.max(0, run.finishedAt - run.startedAt)}초 소요` : ""}</p>{run.status === "failed" ? <p className={styles.failure}>{syncFailureLabel(run.error)}</p> : null}</article>)}</div> : <p>아직 동기화 이력이 없습니다.</p>}<p className={styles.note}>최대 30개 일자별 기록입니다. 같은 날 재시도하면 해당 날짜의 최신 결과로 갱신되며, 중복 실행 방지는 기존 운영 도구와 동일하게 적용됩니다.</p></section>
  </div></main>;
}
