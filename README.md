# CINEINDEX

**영화를 조건으로 찾고, 평점과 극장 관객 순위를 비교하고, 내 취향을 기록하는 웹 서비스입니다.**

AI를 기획과 구현에 활용한 개인 포트폴리오입니다. 영화 검색은 TMDB 인기 지수, 추천 순위는 투표 수를 반영한 보정 점수, 박스오피스는 KOBIS의 일별 관객 순위를 기준으로 보여줍니다.

**[서비스 데모](https://cineindex-web.onrender.com/)** · [AI 활용·제작 과정](https://cineindex-web.onrender.com/project) · [기술 상세](docs/technical-notes.md)

> Render 무료 인스턴스가 쉬고 있었다면 첫 접속이 늦어질 수 있습니다.

![CINEINDEX 홈 화면의 영화 제목 검색창, 추천 순위와 박스오피스 바로가기, TMDB 인기 영화 포스터](docs/images/cineindex-home.jpg)

## 로그인 없이 둘러보기

1. **[영화 찾기](https://cineindex-web.onrender.com/search?q=%EB%8D%94%ED%8D%BC%EC%A7%80)**에서 ‘더퍼지’처럼 띄어쓰기 없이 검색하고, 시청처·장르·상영시간 등의 조건을 조합해 보세요.
2. **[영화 순위](https://cineindex-web.onrender.com/rankings)**에서 TMDB 평가, 여러 해의 작품을 비교한 추천, 사이트 이용자 평가를 확인하세요. 각 순위의 ‘자세히 보기’에서 장르별 결과도 볼 수 있습니다.
3. **[박스오피스](https://cineindex-web.onrender.com/box-office)**에서 날짜를 바꿔 보고, 영화를 눌러 관객 수·관람등급·출연진을 확인하세요.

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

## AI와 함께 작업한 방식

AI를 기능 요구사항 정리, 화면과 코드 초안, 오류 원인 조사, 테스트 설계에 사용했습니다. 모바일 박스오피스는 직접 사용하면서 날짜칸이 화면 밖으로 밀리는 문제를 발견했습니다. 폭을 수정한 뒤 실기기에서 날짜 숫자가 칸 위쪽에 붙는 문제도 확인해 수정했습니다. 브라우저 테스트에서 날짜 조회와 가로 넘침을 점검하고, 테스트 화면에서 최종 정렬을 확인했습니다. [모바일 브라우저 테스트](tests/e2e/box-office-mobile.spec.ts)

서비스의 개인 추천은 선호 장르와 이용자 기록을 공개된 계산 규칙에 반영합니다. [추천 기준과 보정 점수 계산](https://cineindex-web.onrender.com/methodology)

## 기술 구성과 검증

| 영역 | 기술 |
| --- | --- |
| 웹 | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS |
| 계정과 데이터 | Better Auth, PostgreSQL (Neon) |
| 영화 정보와 운영 | TMDB·KOBIS API, Render, GitHub Actions |

GitHub Actions에서 단위 테스트, PostgreSQL 통합 테스트, 타입 검사와 빌드, Playwright 브라우저 테스트를 실행하도록 구성했습니다. [검증 워크플로](.github/workflows/verify.yml)

[데이터 흐름과 기술 상세](docs/technical-notes.md) · [서비스 데이터 출처](https://cineindex-web.onrender.com/sources)

영화 정보와 포스터는 [TMDB](https://www.themoviedb.org/), 한국 박스오피스는 [KOBIS](https://www.kobis.or.kr/kobisopenapi/homepg/main/main.do)에서 제공합니다. 한국 시청처 정보는 TMDB를 통해 JustWatch 데이터를 표시합니다.

This product uses the TMDB API but is not endorsed or certified by TMDB.
