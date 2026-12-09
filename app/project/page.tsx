import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function ProjectPage() {
  return (
    <main className="site-shell">
      <SiteHeader />
      <div className="content-wrap inner-content project-content">
        <div className="page-heading">
          <p className="section-kicker">BEHIND CINEINDEX</p>
          <h1>AI와 함께 만든 영화 서비스</h1>
          <p>어떤 문제를 풀었고, 데이터와 추천 결과를 어떻게 검증하는지 공개합니다.</p>
        </div>

        <section className="method-panel" aria-labelledby="demo-title">
          <h2 id="demo-title">로그인 없이 체험하기</h2>
          <p>‘더퍼지’를 붙여 검색해 시리즈를 확인하거나, 비교 화면에서 두 영화의 상영시간·관람등급·평점·한국 시청처를 한눈에 살펴보세요.</p>
          <div className="project-links">
            <Link href="/search?q=더퍼지">제목 검색 체험</Link>
            <Link href="/compare?movies=tmdb-155,tmdb-272" prefetch={false}>다크 나이트와 배트맨 비긴즈 비교</Link>
            <Link href="/box-office">일별 박스오피스</Link>
          </div>
        </section>

        <div className="project-grid">
          <section>
            <span>01 / SEARCH</span>
            <h2>조건을 조합해도 놓치지 않게</h2>
            <p>영화 제목을 검색한 뒤 장르·국가·관람등급을 함께 고를 수 있습니다. 검색 결과를 한 페이지만 보고 비었다고 판단하지 않도록 여러 페이지를 확인하며, 실제로 탐색한 범위를 화면에 알립니다. 제공처의 검색 범위 밖에 있는 작품까지 찾았다고 주장하지 않습니다.</p>
          </section>
          <section>
            <span>02 / MOVIE IDENTITY</span>
            <h2>같은 영화의 기록을 안전하게 연결</h2>
            <p>한국 박스오피스의 KOBIS 코드와 TMDB 영화 ID는 서로 다른 식별자입니다. 제목이 비슷하다는 이유만으로 합치지 않고, 관리자가 확인한 연결만 사용합니다. 연결된 작품은 저장·평점·후기를 같은 영화 기록으로 다룹니다.</p>
          </section>
          <section>
            <span>03 / RECOMMENDATION</span>
            <h2>한눈에 이해되는 개인 추천</h2>
            <p>여러 인기 영화 목록과 선호 장르에서 후보를 모읍니다. 내가 저장하거나 평가한 작품, 본 영화와 관심 없음으로 표시한 작품은 제외합니다. 선호 장르가 겹치는 작품에 점수를 주면서 비슷한 장르만 연속으로 나오지 않게 조정합니다. 사이트 평점과 TMDB 평점은 출처와 표본 수를 구분해 보여줍니다.</p>
          </section>
          <section>
            <span>04 / ACCOUNT &amp; MODERATION</span>
            <h2>이용자와 운영자를 위한 기본 장치</h2>
            <p>회원은 자신의 기록을 보고 표시 이름·이메일·비밀번호를 관리하며 다른 기기의 로그인도 해제할 수 있습니다. 계정을 삭제하거나 문제 있는 후기를 신고할 수도 있습니다. 관리자만 신고를 처리하고 다른 사람의 후기를 삭제할 수 있습니다. 가입 인증 메일 전송에 실패하면 재요청을 안내하고, 비밀번호 재설정은 계정 존재 여부를 숨기기 위해 중립적으로 응답합니다.</p>
          </section>
        </div>

        <section className="method-panel">
          <h2>검색부터 영화 비교까지</h2>
          <p>홈 검색창과 탐색 링크는 먼저 표시하고, 인기 영화는 TMDB 응답이 도착하면 같은 화면에 채웁니다. 영화 찾기·추천 순위·박스오피스에서 담은 비교 목록은 브라우저에 보관됩니다. 비교 주소를 공유하면 로그인 없이 같은 작품을 볼 수 있습니다.</p>
          <p>비교 화면에 TMDB 평균 평점과 CINEINDEX 이용자 평점의 만점과 평가 수를 표시합니다. KOBIS 작품의 시청처와 TMDB 평점은 두 영화 ID의 연결이 검증된 경우에 표시합니다.</p>
        </section>

        <section className="method-panel">
          <h2>영화를 발견한 뒤에도 이어지는 기록</h2>
          <p>보고 싶은 영화와 본 영화를 구분하고 관람일을 선택적으로 기록합니다. 관심 없음 표시는 개인 추천에서 작품을 숨기며 언제든 해제할 수 있습니다. 내 취향에서는 영화 제목·코드와 리뷰 내용으로 기록을 찾고 최근 기록·제목·내 평점순으로 정렬하며 페이지를 이동할 수 있습니다. 스포일러가 있는 후기는 표시를 선택하면 다른 이용자에게 접힌 상태로 보입니다.</p>
          <p>기존 저장·평가 기록을 유지하는 추가형 데이터 변경을 적용했습니다. 실제 PostgreSQL을 사용하는 자동 검증에서 목록 이동·취소, 같은 영화의 중복 기록, 동시 저장과 회원별 데이터 분리를 확인합니다.</p>
        </section>

        <section className="method-panel">
          <h2>AI를 어떻게 활용했나요?</h2>
          <p>AI를 요구사항 정리, 화면과 코드 초안 작성, 오류 원인 조사, 테스트 사례 설계에 사용했습니다. 구현 결과는 코드 검사와 자동 테스트로 확인하고, 배포 후 검색·평점·계정 흐름을 실제 화면에서 점검합니다. 추천 순위는 AI가 그때그때 만들어 내는 답변이 아니라 공개된 규칙과 실제 데이터로 계산합니다. AI가 영화 정보나 이용자 후기를 지어내어 게시하지 않습니다.</p>
          <p>평점의 표본이 적을 때는 점수를 보정하고, 관객수는 박스오피스 정보로 별도 표시합니다. 현재 추천 점수에 관객수를 합산하지 않습니다. 서로 다른 제공처의 식별자는 확인 후 연결하며, 잘못된 연결을 막기 위해 자동 제목 일치를 사용하지 않습니다.</p>
          <div className="project-links">
            <a href="https://github.com/HyeongSeok7/CINEINDEX-Portfolio/blob/main/lib/ranking.ts" target="_blank" rel="noopener noreferrer">추천 계산 코드</a>
            <a href="https://github.com/HyeongSeok7/CINEINDEX-Portfolio/tree/main/tests" target="_blank" rel="noopener noreferrer">자동 테스트</a>
            <a href="https://github.com/HyeongSeok7/CINEINDEX-Portfolio" target="_blank" rel="noopener noreferrer">전체 소스 보기</a>
          </div>
        </section>

        <section className="method-panel">
          <h2>데이터 출처와 현재 범위</h2>
          <p>영화 정보와 외부 평점은 TMDB, 한국 일별 박스오피스 순위와 관객수는 KOBIS에서 가져옵니다. API를 사용할 수 없을 때는 시연용 카탈로그를 명확히 표시하며, 최신 순위나 관람등급을 임의로 만들어 내지 않습니다. 데이터 동기화 상태는 관리자 화면에서 확인할 수 있습니다.</p>
          <p>이 서비스는 포트폴리오 시연 단계입니다. TMDB의 상업적 사용과 KOBIS 자료의 저장·결합은 각 제공처가 허용하는 범위를 확인한 뒤 적용해야 합니다. 메일 서비스가 연결되지 않으면 새 계정 가입은 열리지 않습니다.</p>
          <div className="project-links">
            <a href="https://developer.themoviedb.org/docs/faq" target="_blank" rel="noopener noreferrer">TMDB 개발자 안내</a>
            <a href="https://kobis.or.kr/kobisopenapi/homepg/board/findProvisionInfo.do" target="_blank" rel="noopener noreferrer">KOBIS 이용약관</a>
          </div>
          <div className="tmdb-attribution">
            <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" aria-label="TMDB 공식 사이트">
              <img src="/tmdb-logo.svg" alt="TMDB" width="137" height="18" />
            </a>
            <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
          </div>
        </section>

        <div className="project-cta">
          <Link href="/search" className="solid-button">영화 둘러보기</Link>
          <Link href="/rankings" className="outline-button">순위 계산 보기</Link>
        </div>
      </div>
    </main>
  );
}
