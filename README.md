# CINEINDEX

**시청처와 상영시간으로 영화를 찾고, 최대 3편을 비교하고, 감상 기록을 남기는 웹 서비스입니다.**

AI를 기획과 구현에 활용한 개인 포트폴리오입니다. 영화 검색은 TMDB 인기 지수, 추천 순위는 투표 수를 반영한 보정 점수, 박스오피스는 KOBIS의 일별 관객 순위를 기준으로 보여줍니다.

**[서비스 데모](https://cineindex-web.onrender.com/)** · **[영화 비교 예시](https://cineindex-web.onrender.com/compare?movies=tmdb-155,tmdb-272)** · [포트폴리오 한눈에 보기](https://cineindex-web.onrender.com/project) · [기술 상세](docs/technical-notes.md)

> Render 무료 인스턴스가 쉬고 있었다면 첫 접속이 늦어질 수 있습니다.

![CINEINDEX 홈 화면의 영화 제목 검색창, 추천 순위와 박스오피스 바로가기, TMDB 인기 영화 포스터](docs/images/cineindex-home.jpg)

## 로그인 없이 둘러보기

1. **[영화 찾기](https://cineindex-web.onrender.com/search?q=%EB%8D%94%ED%8D%BC%EC%A7%80)**에서 ‘더퍼지’처럼 띄어쓰기 없이 검색하고, 시청처·장르·상영시간 등의 조건을 조합해 보세요.
2. **[영화 순위](https://cineindex-web.onrender.com/rankings)**에서 TMDB 평가, 여러 해의 작품을 비교한 추천, 사이트 이용자 평가를 확인하세요. 각 순위의 ‘자세히 보기’에서 장르별 결과도 볼 수 있습니다.
3. **[박스오피스](https://cineindex-web.onrender.com/box-office)**에서 날짜를 바꿔 보고, 영화를 눌러 관객 수·관람등급·출연진을 확인하세요.
4. 검색·순위·박스오피스에서 ‘비교 담기’를 눌러 최대 3편을 고르세요. 상영시간, 한국 관람등급, 시청처, TMDB 평점과 CINEINDEX 평점을 비교할 수 있습니다.

로그인하면 영화를 저장하고 관람일·평점·후기를 남길 수 있습니다. **내 취향**에서 기록을 검색하고 월별 관람 통계와 장르 기반 추천을 확인할 수 있습니다.

## 설계 사례

### 같은 영화의 평점을 한 번만 집계

- **문제**　TMDB와 KOBIS는 같은 영화에도 서로 다른 ID를 부여합니다. 제목이 같은 다른 작품도 있어 제목만으로 합치면 평점과 후기가 섞일 수 있습니다.
- **해결**　관리자가 근거를 확인한 ID만 연결합니다. 연결 전에 남긴 기록을 유지하고, 조회할 때 같은 회원이 같은 작품에 남긴 유효한 의견 중 최근 수정한 한 건을 집계합니다.
- **검증**　PostgreSQL 통합 테스트에서 양쪽 상세 페이지의 후기 목록이 일치하고 중복 의견이 전체 개수를 늘리지 않는지 확인합니다. [평점 집계 코드](lib/data.ts#L104) · [통합 테스트](tests/library-db.test.mjs#L288)

### 띄어쓰기 없이 검색해도 관련 작품 찾기

- **문제**　‘더퍼지’처럼 붙여 쓰면 TMDB의 검색 응답에서 띄어 쓴 시리즈 작품이 빠질 수 있습니다.
- **해결**　입력한 제목으로 먼저 검색하고 다른 띄어쓰기나 일부 문자열로 후보를 보완합니다. 추가 후보의 제목과 원제를 공백을 빼고 비교한 뒤, 영화 ID로 중복을 제거하고 인기 지수 순으로 정렬합니다.
- **검증**　띄어쓰기가 다른 입력, 무관한 제목 제외, 시청 조건 적용과 인기순 페이지 이동을 테스트합니다. 검색 범위는 TMDB에서 조회한 후보에 한정됩니다. [검색 코드](lib/title-search.ts) · [제목 검색 테스트](tests/title-search.test.mjs) · [브라우저 테스트](tests/e2e/features.spec.ts)

### 인기 영화 응답이 늦어도 홈에서 바로 탐색

- **문제**　홈은 인기 영화 조회가 끝날 때까지 검색창과 탐색 링크도 함께 기다렸습니다.
- **해결**　검색창과 바로가기를 먼저 렌더링하고, 한 번 조회한 인기 목록을 캐러셀과 영화 카드가 공유합니다. 두 영역은 자리와 크기를 확보한 뒤 데이터가 도착하면 채웁니다. 홈 배경은 PNG 1.55MB에서 WebP 53KB로 줄였습니다.
- **검증**　TMDB 응답에 지연을 넣어 검색창이 인기 영화 목록보다 먼저 전송되는지 확인합니다. [홈 렌더링](app/page.tsx) · [브라우저 검증](tests/e2e/comparison.spec.ts)

### 출처를 유지하며 최대 3편 비교

영화 ID만 비교 목록과 공유 주소에 보관합니다. 같은 작품임이 검증된 KOBIS·TMDB 항목은 한 번만 보여주며, 연결되지 않은 KOBIS 항목은 해당 기관의 상영시간과 등급을 표시합니다. 특정 작품의 데이터 제공처가 응답하지 않아도 다른 영화는 비교할 수 있습니다. [비교 화면 구현](app/compare/page.tsx)

<details>
<summary>영화 비교 화면 보기</summary>

![다크 나이트와 배트맨 비긴즈의 포스터, 상영시간, 한국 관람등급, 평점과 시청처를 나란히 표시한 영화 비교 화면](docs/images/cineindex-comparison.jpg)

운영 사이트에서 **다크 나이트**와 **배트맨 비긴즈**를 비교한 화면입니다. [같은 화면 체험하기](https://cineindex-web.onrender.com/compare?movies=tmdb-155,tmdb-272)

</details>

## AI와 함께 작업한 방식

AI를 기능 요구사항 정리, 화면과 코드 초안, 오류 원인 조사, 테스트 설계에 사용했습니다. 모바일 박스오피스는 직접 사용하면서 날짜칸이 화면 밖으로 밀리는 문제를 발견했습니다. 폭을 수정한 뒤 실기기에서 날짜 숫자가 칸 위쪽에 붙는 문제도 확인해 수정했습니다. 브라우저 테스트에서 날짜 조회와 가로 넘침을 점검하고, 테스트 화면에서 최종 정렬을 확인했습니다. [모바일 브라우저 테스트](tests/e2e/box-office-mobile.spec.ts)

서비스의 개인 추천은 선호 장르와 이용자 기록을 공개된 계산 규칙에 반영합니다. [추천 기준과 보정 점수 계산](https://cineindex-web.onrender.com/methodology)

## 기술 구성과 검증

| 영역 | 기술 |
| --- | --- |
| 웹 | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS |
| 계정과 데이터 | Better Auth, PostgreSQL (Neon) |
| 영화 정보와 운영 | TMDB·KOBIS API, Render, GitHub Actions |

GitHub Actions에서 단위 테스트, PostgreSQL 통합 테스트, 타입 검사와 빌드, Playwright 브라우저 테스트를 실행하도록 구성했습니다. [검증 워크플로](.github/workflows/verify.yml) · [검증 통과 결과](https://github.com/HyeongSeok7/CINEINDEX-Portfolio/actions/runs/48280311089) · [전체 실행 이력](https://github.com/HyeongSeok7/CINEINDEX-Portfolio/actions/workflows/verify.yml)

[데이터 흐름과 기술 상세](docs/technical-notes.md) · [서비스 데이터 출처](https://cineindex-web.onrender.com/sources)

영화 정보와 포스터는 [TMDB](https://www.themoviedb.org/), 한국 박스오피스는 [KOBIS](https://www.kobis.or.kr/kobisopenapi/homepg/main/main.do)에서 제공합니다. 한국 시청처 정보는 TMDB를 통해 JustWatch 데이터를 표시합니다.

This product uses the TMDB API but is not endorsed or certified by TMDB.
