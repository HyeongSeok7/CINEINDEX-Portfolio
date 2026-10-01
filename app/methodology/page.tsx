import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import styles from "../explain.module.css";

export const metadata: Metadata = {
  title: "추천 기준 | CINEINDEX",
  description: "CINEINDEX의 TMDB 평점 순위, 사이트 이용자 순위, 개인 추천 점수 계산 방식을 설명합니다.",
};

export default function MethodologyPage() {
  return <main className="site-shell">
    <SiteHeader />
    <div className={`content-wrap inner-content ${styles.page}`}>
      <div className="page-heading">
        <p className="section-kicker">HOW WE RANK</p>
        <h1>추천 기준</h1>
        <p className={styles.lead}>CINEINDEX에는 서로 다른 세 가지 순위가 있습니다. 각 점수의 출처와 계산 방식을 구분해서 보여드립니다.</p>
      </div>

      <nav className={styles.jumpLinks} aria-label="이 페이지 목차">
        <a href="#tmdb">TMDB 평점 순위</a>
        <a href="#community">사이트 이용자 순위</a>
        <a href="#personal">나를 위한 추천</a>
        <a href="#box-office">박스오피스</a>
      </nav>

      <section className={styles.section} id="tmdb">
        <p className={styles.kicker}>01 / EXTERNAL RATING</p>
        <h2>TMDB 평점 순위</h2>
        <p>TMDB 인기순으로 조회한 첫 페이지의 영화 중 투표가 20표 이상인 작품을 대상으로 합니다. 따라서 TMDB 전체 영화의 역대 순위가 아닙니다. 투표 수가 적은 영화가 과도하게 높게 오르지 않도록 평점과 투표 수를 함께 보정합니다.</p>
        <div className={styles.formula}>보정 점수 (10점 만점) = (투표 수 × TMDB 평균 평점 + 200 × 6.5) ÷ (투표 수 + 200)</div>
        <p>200표와 6.5점은 CINEINDEX가 정한 기준값입니다. 화면에 표시되는 보정 점수는 TMDB가 제공한 원래 평점과 다릅니다.</p>
      </section>

      <section className={styles.section} id="community">
        <p className={styles.kicker}>02 / COMMUNITY RATING</p>
        <h2>사이트 이용자 순위</h2>
        <p>CINEINDEX 이용자가 직접 남긴 영화별 평점을 사용합니다. 5점 만점 평균에 3.5점, 5명분의 기준값을 더해 평가 인원이 적을 때의 점수 변동을 줄입니다. 평가가 늘수록 실제 평균이 더 크게 반영됩니다.</p>
        <div className={styles.formula}>보정 점수 (5점 만점) = (평가 인원 × 이용자 평균 평점 + 5 × 3.5) ÷ (평가 인원 + 5)</div>
        <p>사이트 순위에는 여기에서 평가받은 영화만 표시합니다. TMDB 평점이나 박스오피스 관객수를 사이트 평점에 합산하지 않습니다.</p>
      </section>

      <section className={styles.section} id="personal">
        <p className={styles.kicker}>03 / FOR YOU</p>
        <h2>나를 위한 추천</h2>
        <p>로그인한 이용자의 즐겨찾기와 높은 평점(5점 만점에 3.5점 이상)을 장르 선호로 반영합니다. 이미 즐겨찾기나 평가를 남긴 영화는 추천 목록에서 제외합니다.</p>
        <div className={styles.grid}>
          <div className={styles.card}><h3>기본 점수</h3><p>사이트 이용자 보정 점수가 있으면 그 점수를 사용합니다. 없으면 TMDB 보정 점수를 5점 만점으로 환산하고, 둘 다 없으면 기준값 3.5점을 사용합니다.</p></div>
          <div className={styles.card}><h3>취향 점수</h3><p>선호 장르와 일치하는 정도에 따라 기본 점수에 보너스를 더합니다. 장르별 반영량과 전체 보너스(최대 0.8점)에는 상한이 있습니다.</p></div>
        </div>
        <p>추천 가능한 영화는 현재 조회한 영화 목록과 선호 장르 검색 결과에 한정됩니다. 현재 버전은 설명 가능한 규칙으로 정렬하며, 영화의 내용을 AI가 평가하거나 이용자 리뷰를 만들어 내지 않습니다.</p>
      </section>

      <section className={styles.section} id="box-office">
        <p className={styles.kicker}>04 / THEATRE AUDIENCE</p>
        <h2>박스오피스는 별도 순위입니다</h2>
        <p>일별 박스오피스 Top 10은 영화관입장권통합전산망(KOBIS)이 제공한 순위와 관객 수를 해당 집계 날짜 그대로 보여줍니다. 현재 관객 수는 위 세 가지 추천 점수에 포함하지 않습니다.</p>
        <p>집계 날짜에 따라 순위가 달라지며, 일별 박스오피스는 실시간 상영 현황이 아닙니다.</p>
      </section>

      <div className={styles.actions}>
        <Link href="/rankings" className="solid-button">영화 순위 보기</Link>
        <Link href="/sources" className="outline-button">데이터 출처 보기</Link>
      </div>
    </div>
  </main>;
}
