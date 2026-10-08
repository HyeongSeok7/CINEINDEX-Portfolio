import styles from "./ranking-movie-list.module.css";

export function MovieAgeBadge({ age, loading = false }: { age: string | null; loading?: boolean }) {
  const compactAge = age?.replace(/\s+/g, "") ?? "";
  const grade = compactAge === "전체관람가" ? "all" : /^12세이상(관람가)?$/.test(compactAge) ? "12"
    : /^15세이상(관람가)?$/.test(compactAge) ? "15"
      : /^(19세이상(관람가)?|18세이상(관람가)?|청소년관람불가)$/.test(compactAge) ? "19" : "unknown";
  const label = grade === "all" ? "전체 관람가" : grade === "19" ? "청소년 관람불가"
    : grade !== "unknown" ? `${grade}세 이상 관람가` : age || (loading ? "등급 확인 중" : "등급 미확인");
  return <span className={styles.ageBadge} data-grade={grade} title="제공처의 한국 관람등급">
    {grade !== "unknown" ? <span className={styles.ageIcon} aria-hidden="true">{grade === "all" ? "ALL" : grade}</span> : null}
    {label}
  </span>;
}
