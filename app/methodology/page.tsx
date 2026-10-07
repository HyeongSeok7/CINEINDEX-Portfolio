import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import styles from "../explain.module.css";

export const metadata: Metadata = {
  title: "추천 기준 | CINEINDEX",
  description: "CINEINDEX의 TMDB 평가 순위, 역대 영화 추천, 사이트 이용자 순위, 개인 추천 점수 계산 방식을 설명합니다.",
};

export default function MethodologyPage() {
  return <main className="site-shell">
    <SiteHeader />
    <div className={`content-wrap inner-content ${styles.page}`}>
      <div className="page-heading">
        <p className="section-kicker">HOW WE RANK</p>
        <h1>추천 기준</h1>
        <p className={styles.lead}>CINEINDEX는 서로 다른 후보와 점수 기준으로 영화 순위와 개인 추천을 보여드립니다. 각 기준의 출처와 계산 방식을 구분해 설명합니다.</p>
      </div>

      <nav className={styles.jumpLinks} aria-label="이 페이지 목차">
        <a href="#tmdb">TMDB 평점 순위</a>
        <a href="#multi-year">역대 영화 추천</a>
        <a href="#community">사이트 이용자 순위</a>
        <a href="#personal">나를 위한 추천</a>
        <a href="#box-office">박스오피스</a>
      </nav>

      <section className={styles.section} id="tmdb">
        <p className={styles.kicker}>01 / EXTERNAL RATING</p>
        <h2>TMDB 평점 순위</h2>
        <p>TMDB 인기 영화 목록에서 투표가 20표 이상인 작품을 대상으로 합니다. 먼저 6페이지(최대 약 120편)를 조회하고, 순위에 넣을 수 있는 영화가 100편보다 적으면 최대 10페이지(약 200편)까지 추가 조회합니다. 따라서 TMDB 전체 영화의 역대 순위가 아닙니다. 투표 수가 적은 영화가 과도하게 높게 오르지 않도록 평점과 투표 수를 함께 보정합니다.</p>
        <div className={styles.formula}>보정 점수 (10점 만점) = (투표 수 × TMDB 평균 평점 + 200 × 6.5) ÷ (투표 수 + 200)</div>
        <p>200표와 6.5점은 CINEINDEX가 정한 기준값입니다. 화면에 표시되는 보정 점수는 TMDB가 제공한 원래 평점과 다릅니다. 순위 화면에는 장르 제한 없는 Top 10, 상세 순위 화면에는 전체 또는 선택한 장르의 결과를 최대 100위까지 표시합니다. 장르를 고르면 TMDB 영화 탐색 API에서 해당 장르의 인기 영화 후보를 별도로 조회한 뒤 같은 점수로 정렬합니다. 장르별로도 최대 10페이지(약 200편)의 후보만 확인하며, 실제 후보가 부족하거나 일부 페이지를 조회하지 못하면 표시되는 순위가 줄어듭니다.</p>
      </section>

      <section className={styles.section} id="multi-year">
        <p className={styles.kicker}>02 / ALL-TIME PICKS</p>
        <h2>역대 영화 추천</h2>
        <p>여러 해에 걸친 영화를 함께 추천하기 위해 TMDB의 평점 상위 영화 목록을 후보로 가져옵니다. 먼저 6페이지(최대 약 120편)를 조회하고, 순위에 넣을 수 있는 영화가 100편보다 적으면 최대 10페이지(약 200편)까지 추가 조회합니다. 개봉 연도 필터를 두지 않아 예전 작품과 최근작이 모두 후보가 될 수 있습니다. TMDB가 제공하는 이 목록은 200표 이상 받은 영화 중 다큐멘터리와 단편을 제외합니다. 후보에 위의 TMDB 보정 점수(기준 6.5점·200표)를 적용합니다.</p>
        <p>순위 화면에는 장르 제한 없는 Top 10, 상세 순위 화면에는 전체 또는 선택한 장르의 결과를 최대 100위까지 표시합니다. 장르를 고르면 TMDB 영화 탐색 API에서 해당 장르의 평점 상위 후보를 별도로 조회하며, 200표 이상·단편 제외 조건을 유지합니다. 전체 순위와 다른 장르에서는 다큐멘터리를 제외하지만, 다큐멘터리 장르를 직접 고르면 포함합니다. TV 영화 장르도 선택할 수 있습니다. 실제 조회한 페이지와 후보 수를 화면에 밝힙니다. 장르별 조회도 최대 10페이지(약 200편)까지이며, 후보가 부족하거나 일부 페이지를 조회하지 못하면 100위 전에 목록이 끝날 수 있습니다. TMDB의 모든 영화를 전수 계산한 역대 순위는 아니며, 사이트 이용자 평점과 박스오피스 관객 수는 합산하지 않습니다.</p>
      </section>

      <section className={styles.section} id="community">
        <p className={styles.kicker}>03 / COMMUNITY RATING</p>
        <h2>사이트 이용자 순위</h2>
        <p>CINEINDEX 이용자가 직접 남긴 영화별 평점을 사용합니다. 5점 만점 평균에 3.5점, 5명분의 기준값을 더해 평가 인원이 적을 때의 점수 변동을 줄입니다. 평가가 늘수록 실제 평균이 더 크게 반영됩니다.</p>
        <div className={styles.formula}>보정 점수 (5점 만점) = (평가 인원 × 이용자 평균 평점 + 5 × 3.5) ÷ (평가 인원 + 5)</div>
        <p>사이트 순위에는 여기에서 평가받은 영화만 표시합니다. 순위 화면에는 장르 제한 없는 Top 10, 상세 순위 화면에는 전체 또는 선택한 장르에서 영화 정보를 확인할 수 있는 작품을 최대 100위까지 표시합니다. 장르를 선택하면 이 사이트에서 평가받고 장르 정보를 확인할 수 있는 작품 중 해당 장르의 영화를 같은 보정 점수로 정렬합니다. 한 작품이 여러 장르에 포함될 수 있습니다. 등록된 평가가 부족하거나 장르 정보를 불러오지 못하면 100위 전에 목록이 끝날 수 있습니다. TMDB 평점이나 박스오피스 관객수를 사이트 평점에 합산하지 않습니다.</p>
      </section>

      <section className={styles.section} id="personal">
        <p className={styles.kicker}>04 / FOR YOU</p>
        <h2>나를 위한 추천</h2>
        <p>로그인한 이용자의 보고 싶은 영화와 높은 평점(5점 만점에 3.5점 이상)을 장르 선호로 반영합니다. 이미 저장·평가한 영화, 본 영화와 관심 없음으로 표시한 작품은 개인 추천에서 제외합니다. 관심 없음 표시는 내 취향에서 해제할 수 있으며 공개 순위에는 영향을 주지 않습니다.</p>
        <div className={styles.grid}>
          <div className={styles.card}><h3>기본 점수</h3><p>사이트 이용자 보정 점수가 있으면 그 점수를 사용합니다. 없으면 TMDB 보정 점수를 5점 만점으로 환산하고, 둘 다 없으면 기준값 3.5점을 사용합니다.</p></div>
          <div className={styles.card}><h3>취향 점수</h3><p>선호 장르와 일치하는 정도에 따라 기본 점수에 보너스를 더합니다. 장르별 반영량과 전체 보너스(최대 0.8점)에는 상한이 있습니다.</p></div>
        </div>
        <p>추천 가능한 영화는 현재 조회한 영화 목록과 선호 장르 검색 결과에 한정됩니다. 현재 버전은 설명 가능한 규칙으로 정렬하며, 영화의 내용을 AI가 평가하거나 이용자 리뷰를 만들어 내지 않습니다.</p>
      </section>

      <section className={styles.section} id="box-office">
        <p className={styles.kicker}>05 / THEATRE AUDIENCE</p>
        <h2>박스오피스는 별도 순위입니다</h2>
        <p>일별 박스오피스 Top 10은 영화관입장권통합전산망(KOBIS)이 제공한 순위와 관객 수를 해당 집계 날짜 그대로 보여줍니다. 관객 수는 위 순위와 추천 점수에 포함하지 않습니다.</p>
        <p>집계 날짜에 따라 순위가 달라지며, 일별 박스오피스는 실시간 상영 현황이 아닙니다.</p>
      </section>

      <div className={styles.actions}>
        <Link href="/rankings" className="solid-button">영화 순위 보기</Link>
        <Link href="/sources" className="outline-button">데이터 출처 보기</Link>
      </div>
    </div>
  </main>;
}
