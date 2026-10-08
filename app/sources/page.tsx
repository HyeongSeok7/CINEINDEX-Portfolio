import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import styles from "../explain.module.css";

export const metadata: Metadata = {
  title: "데이터 출처 | CINEINDEX",
  description: "CINEINDEX의 영화 정보, 박스오피스, 사이트 이용자 평가의 출처와 데이터 갱신 방식을 안내합니다.",
};

export default function SourcesPage() {
  return <main className="site-shell">
    <SiteHeader />
    <div className={`content-wrap inner-content ${styles.page}`}>
      <div className="page-heading">
        <p className="section-kicker">DATA & CREDITS</p>
        <h1>데이터 출처</h1>
        <p className={styles.lead}>영화 정보, 극장 관객 수, CINEINDEX 이용자 평가의 출처를 분리해 표시합니다.</p>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <p className={styles.sourceLabel}>TMDB</p>
          <h2>영화 정보와 외부 평점</h2>
          <p>영화 상세의 공식 예고편도 TMDB에서 조회하며 한국어 YouTube 예고편을 우선합니다. 한국 시청처 정보는 TMDB와 제휴한 <a className={styles.textLink} href="https://www.justwatch.com/kr" target="_blank" rel="noopener noreferrer">JustWatch</a>가 제공합니다. 구독·무료·광고 포함·대여·구매를 구분하며, 실제 이용 가능 여부와 가격은 각 서비스에서 확인해 주세요.</p>
          <p>제목, 줄거리, 포스터, 장르, 제작 국가, 개봉 연도, TMDB 평균 평점과 투표 수를 TMDB API에서 가져옵니다. 검색 및 영화 상세 화면에도 TMDB를 사용합니다. 관람 등급은 한국 출시 정보가 제공될 때만 표시합니다.</p>
          <p>TMDB 평가 순위는 인기 영화 목록, 역대 영화 추천은 평점 상위 영화 목록을 후보로 사용합니다. 두 순위 모두 먼저 6페이지(최대 약 120편)를 조회하고, 순위에 넣을 수 있는 영화가 100편보다 적으면 최대 10페이지(약 200편)까지 추가 조회합니다. 메인 순위에는 장르 제한 없는 Top 10, 각 상세 순위에는 전체 또는 선택 장르의 결과를 최대 100위까지 표시합니다. 장르를 고르면 TMDB 영화 탐색 API에서 인기순 또는 평점순으로 해당 장르의 후보를 별도로 조회합니다. 장르별 후보도 최대 10페이지(약 200편)까지이며, 실제 조회 페이지와 후보 수를 화면에 밝힙니다. 평점 상위 순위와 그 장르별 목록에는 200표 이상·단편 제외 조건을 적용합니다. 다큐멘터리는 전체 평점 상위 순위에서 제외하지만 해당 장르를 직접 고르면 포함합니다. TV 영화 장르도 선택할 수 있습니다. 어느 순위도 전체 영화를 전수 비교한 결과는 아닙니다.</p>
          <p><a className={styles.textLink} href="https://developer.themoviedb.org/reference/discover-movie" target="_blank" rel="noopener noreferrer">TMDB 영화 탐색 API 안내</a></p>
          <p><a className={styles.textLink} href="https://developer.themoviedb.org/reference/movie-top-rated-list" target="_blank" rel="noopener noreferrer">TMDB 평점 상위 영화 목록 API 안내</a></p>
        </section>

        <section className={styles.card}>
          <p className={styles.sourceLabel}>KOBIS</p>
          <h2>한국 일별 박스오피스</h2>
          <p>영화진흥위원회 영화관입장권통합전산망의 일별 박스오피스 API에서 날짜별 순위와 관객 수를 조회합니다. 영화 소개 화면의 감독, 출연진, 장르 등은 KOBIS 영화 상세정보 API에서 가져옵니다. 관객 수는 TMDB 평점이나 사이트 평가와 합쳐 계산하지 않습니다.</p>
          <p><a className={styles.textLink} href="https://kobis.or.kr/kobisopenapi/homepg/apiservice/searchServiceInfo.do" target="_blank" rel="noopener noreferrer">KOBIS 오픈API 제공 서비스</a></p>
        </section>

        <section className={styles.card}>
          <p className={styles.sourceLabel}>CINEINDEX</p>
          <h2>사이트 이용자 기록</h2>
          <p>회원이 직접 남긴 평점과 리뷰, 즐겨찾기는 CINEINDEX 데이터베이스에 보관합니다. 사이트 이용자 순위와 개인 추천은 이 기록을 바탕으로 계산하며, 외부 제공처의 평가와 별도로 표시합니다. 상세 순위에서 장르를 고르면 평가받고 장르 정보를 확인할 수 있는 작품 중 그 장르에 속하는 영화만 비교합니다. 평가나 확인 가능한 영화 정보가 적으면 100위 전에 목록이 끝납니다.</p>
          <p><Link className={styles.textLink} href="/methodology">추천 점수 계산 방식</Link></p>
        </section>

        <section className={styles.card}>
          <p className={styles.sourceLabel}>DEMO FALLBACK</p>
          <h2>시연 목록과 대체 표시</h2>
          <p>TMDB API 키가 없으면 시연용 영화 목록을 표시합니다. 연결 중 응답이 실패하면 최근 보관한 영화 정보가 있을 때 우선 사용하고, 없으면 시연 목록을 보여줍니다. 시연 목록은 실제 최신 영화 순위가 아닙니다. 역대 영화 추천은 TMDB 평점 상위 목록을 불러올 수 없으면 표시하지 않습니다. 순위 후보 일부만 조회되면 확인된 영화만 정렬하므로 100위 전에 목록이 끝날 수 있습니다. KOBIS 조회에 실패하면 임의의 박스오피스 수치를 만들지 않고 오류를 표시합니다.</p>
        </section>
      </div>

      <section className={styles.section}>
        <p className={styles.kicker}>UPDATE CYCLE</p>
        <h2>데이터는 어떻게 갱신되나요?</h2>
        <ul>
          <li>영화 목록은 화면 요청 시 TMDB에 조회합니다. 순위 후보 조회에는 15분 서버 캐시를 적용합니다. 매일 오전 5시 10분(한국 시간)에 예약된 동기화 작업이 인기 영화와 현재 상영 영화 일부를 갱신하도록 구성되어 있습니다. 작업 실패나 제공처 지연 시 갱신이 늦어질 수 있습니다.</li>
          <li>박스오피스는 선택한 집계 날짜를 기준으로 KOBIS에 조회합니다. 기본 날짜는 한국 시간 기준 전날입니다.</li>
          <li>회원 평점과 즐겨찾기는 이용자가 등록하거나 수정한 뒤 사이트 데이터에 반영됩니다.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <p className={styles.kicker}>USAGE & ATTRIBUTION</p>
        <h2>출처 표기와 이용 범위</h2>
        <p>TMDB API는 영화 데이터와 이미지의 출처입니다. KOBIS 자료는 독립된 박스오피스 화면에서 출처를 표시하며, 관객 수를 자체 평점에 섞지 않습니다. 상용 서비스로 확장할 때는 각 데이터 제공처의 현재 라이선스와 이용약관을 별도로 확인해야 합니다.</p>
        <p><a className={styles.textLink} href="https://developer.themoviedb.org/docs/faq" target="_blank" rel="noopener noreferrer">TMDB 이용 및 출처 표기 안내</a> · <a className={styles.textLink} href="https://kobis.or.kr/kobisopenapi/homepg/board/findProvisionInfo.do" target="_blank" rel="noopener noreferrer">KOBIS 오픈API 이용약관</a></p>
        <div className={styles.attribution}>
          <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" aria-label="TMDB 공식 사이트"><Image src="/tmdb-logo.svg" alt="TMDB" width={137} height={18} /></a>
          <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
        </div>
      </section>

      <div className={styles.actions}>
        <Link href="/box-office" className="solid-button">박스오피스 보기</Link>
        <Link href="/methodology" className="outline-button">추천 기준 보기</Link>
      </div>
    </div>
  </main>;
}
