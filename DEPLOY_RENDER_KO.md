# CINEINDEX 무료 Render 배포 안내

기본 `render.yaml`은 **Render 무료 웹 서비스 1개**를 만듭니다. 회원·즐겨찾기·리뷰는 **Neon 무료 PostgreSQL**에 저장하고, TMDB 자동 갱신은 **GitHub Actions**가 매일 한국 시간 **05:10**(UTC 20:10)에 요청합니다. 기존 Sites 시연판과 계정·데이터베이스는 별개입니다. 이 구성은 포트폴리오 시연용이며, 실제 Render·Neon 연결과 예약 실행은 **아직 검증하지 않았습니다**.

무료 플랜 한도 안에서는 이 세 서비스의 월 기본요금이 $0입니다. [Render 무료 웹 서비스](https://render.com/docs/free)는 15분 동안 요청이 없으면 잠들고, 첫 접속 때 다시 켜지는 데 약 1분이 걸릴 수 있습니다. 그동안에는 앱의 맞춤 화면 대신 Render의 시작 화면이 보일 수 있습니다. 월 무료 실행 시간은 워크스페이스당 750시간이고, 서버의 로컬 파일 변경은 재시작 시 사라집니다. 따라서 SQLite 파일에 계정 데이터를 두지 않습니다. [Render 무료 PostgreSQL](https://render.com/docs/free#free-postgres)은 30일 후 만료되고 [Render Cron](https://render.com/docs/cronjobs#compute-plans-and-billing)은 월 최소 $1이므로 이 기본 구성에는 포함하지 않았습니다. 서비스별 무료 한도와 외부 전송량을 확인하세요.

## 1. 준비할 것

- TMDB API Read Access Token, KOBIS Open API 키
- GitHub 저장소와 Render 계정
- Neon 무료 PostgreSQL 프로젝트
- 인증용 임의 비밀값 `BETTER_AUTH_SECRET`(32자 이상), 동기화용 별도 비밀값 `SYNC_SECRET`
- 공개 회원가입을 켤 때만 Resend API 키와 인증된 발신 도메인

비밀값, Neon URL, `.env.local`을 Git에 올리거나 브라우저 코드에 넣지 마세요.

## 2. Neon 데이터베이스 만들기

Neon에서 프로젝트를 만들고 **Pooled connection string**을 복사합니다. 주소의 호스트명에는 일반적으로 `-pooler`가 들어갑니다. 가능하면 Render 웹 서비스와 같은 **Singapore 리전**을 선택하세요. 이 주소를 Render의 `DATABASE_URL`로 입력할 예정입니다. Neon 무료 저장공간과 계산 시간은 [최신 요금표와 대시보드](https://neon.com/pricing)에서 확인하세요. 무료 한도에 도달하면 DB 쓰기나 연결이 제한될 수 있습니다.

## 3. GitHub와 Render 연결

이 디렉터리 **내용을 새 Git 저장소의 루트**에 올립니다. Render에서 **New → Blueprint**를 선택하고 이 저장소의 `render.yaml`을 연결하세요. 생성 전 검토 화면에 **Free 웹 서비스 한 개만** 표시되는지 확인합니다. 다음 값은 Render의 서버 비밀 환경변수로 넣습니다.

| Render 변수 | 값 |
| --- | --- |
| `DATABASE_URL` | Neon의 pooled PostgreSQL URL |
| `BETTER_AUTH_SECRET` | 임의의 32자 이상 인증 비밀값 |
| `SYNC_SECRET` | 별도의 임의 동기화 비밀값 |
| `TMDB_ACCESS_TOKEN` | TMDB API Read Access Token |
| `KOBIS_API_KEY` | KOBIS Open API 키 |

`SYNC_SECRET` 값을 GitHub에도 동일하게 설정합니다. DB 연결이 필요한 마이그레이션은 **Render 빌드 명령 중** 실행됩니다. 무료 웹 서비스에는 [pre-deploy 명령이 제공되지 않습니다](https://render.com/docs/deploys#pre-deploy-command). 첫 배포 로그에서 마이그레이션과 Next.js 빌드가 성공했는지 확인하세요. 실제 Neon 마이그레이션은 아직 실행해 검증하지 않았습니다.

## 4. 매일 자동 동기화 연결

Render가 발급한 `https://…onrender.com` 주소를 확인합니다. GitHub 저장소의 **Settings → Secrets and variables → Actions**에서 다음 두 항목을 설정합니다.

| GitHub 항목 | 이름 | 값 |
| --- | --- | --- |
| Repository secret | `CINEINDEX_SYNC_SECRET` | Render의 `SYNC_SECRET`과 완전히 동일 |
| Repository variable | `CINEINDEX_URL` | Render의 HTTPS 사이트 주소, 끝의 `/` 제외 |

`.github/workflows/daily-sync.yml`이 `POST /api/internal/sync`를 호출합니다. Actions 탭에서 수동 실행을 한 번 해 보고 동기화 이력과 로그를 확인하세요. [GitHub 예약 워크플로는 지연되거나 누락될 수 있으며](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), 공개 저장소는 60일간 활동이 없으면 예약 실행이 꺼집니다. 비공개 저장소의 GitHub Free 계정에는 [월 2,000분의 Actions 무료 사용량](https://docs.github.com/en/billing/concepts/product-billing/github-actions)이 있습니다. 이 방식은 정확한 시각 실행을 보장하지 않습니다.

## 5. 첫 관리자 만들기

Render 무료 웹 서비스에는 Shell이 없습니다. 첫 마이그레이션 성공 후, **본인 컴퓨터에서** 같은 Neon DB에 연결해 관리자를 만드세요. Node.js 24.21.0을 사용하고, 이 디렉터리의 Git에서 제외되는 `.env.local`에 아래 세 값을 넣습니다. `BETTER_AUTH_URL`은 실제 Render HTTPS 주소입니다.

~~~dotenv
DATABASE_URL="Neon에서 복사한 PostgreSQL 연결 주소"
BETTER_AUTH_SECRET="Render에 입력한 같은 인증 비밀값"
BETTER_AUTH_URL="https://실제-서비스.onrender.com"
~~~

그다음 이 디렉터리에서:

~~~sh
npm ci
npx auth create-admin --email YOUR_EMAIL --name "CINEINDEX Admin" --role admin
~~~

암호는 CLI의 프롬프트에 직접 입력합니다. `--password` 인자로 전달하거나 Git에 적지 마세요. 이 CLI는 관리자의 이메일을 기본적으로 인증된 상태로 만듭니다. `ADMIN_EMAIL`만으로 권한이 자동 부여되는 기능은 없습니다. 기존 Sites 계정은 이전되지 않습니다.

## 6. 배포 확인

1. `/api/live`는 앱 프로세스가 응답하는지 확인합니다. `/api/health`는 실제 DB에 `SELECT 1`을 실행하며, DB 장애 시 503을 반환합니다. Render의 서비스 상태 검사에는 전자를 사용하고, 후자는 DB 장애를 점검할 때 사용합니다.
2. 관리자로 로그인해 `/admin`에서 수동 동기화를 실행하고 완료 건수와 시간을 확인합니다.
3. 영화 검색, 관람등급 필터, 상세, TMDB 추천 Top 10, KOBIS 박스오피스 Top 10, 즐겨찾기, 사이트 평점과 리뷰 저장을 확인합니다.
4. Actions 수동 실행 후 다음 날 예약 실행 로그를 확인합니다. 없는 주소·잘못된 영화 ID에서 맞춤 오류 화면을 확인합니다.
5. 오래 접속하지 않은 뒤 첫 화면을 열어 무료 웹 서비스의 재기동 시간과 Render 시작 화면을 확인합니다. 이 시작 화면은 앱의 오류 화면으로 바꿀 수 없습니다.

개인 도메인을 연결하면 Render의 `BETTER_AUTH_URL`을 새 HTTPS 주소로 설정하고 TMDB 애플리케이션 URL도 수정합니다. 로그인 쿠키, 허용 출처, 인증 메일의 링크를 다시 검사하세요.

## 공개 회원가입과 유료 전환

Resend에서 발신 도메인을 인증한 뒤 웹 서비스에 `RESEND_API_KEY`와 `EMAIL_FROM`을 함께 설정하면 이메일 인증을 요구하는 공개 회원가입과 비밀번호 재설정을 사용할 수 있습니다. [Resend 무료 플랜](https://resend.com/pricing)은 발송량 제한이 있고, 도메인을 새로 구매하면 별도 비용이 듭니다. 두 변수가 없으면 공개 회원가입과 온라인 재설정은 닫혀 있으며 CLI로 만든 관리자와 기존에 인증된 계정은 계속 로그인할 수 있습니다. 실제 메일 발송·인증·재설정은 공개 전에 끝까지 시험해야 합니다.

상시 가동이 필요해지면 별도 예시인 `render.paid.yaml`과 [Render 요금표](https://render.com/pricing)를 검토하세요. 유료 Blueprint와 무료 Blueprint를 동시에 새로 만들면 DB와 비밀값이 분리될 수 있으므로, 전환 시 데이터 이전·동일한 인증 비밀값 유지·서비스 변경 순서를 계획해야 합니다.

## 상용 운영 전 확인

- 이 무료 구성은 포트폴리오 시연용입니다. 실제 Render 배포, Neon DB, 이메일, 자동 동기화의 통합 테스트가 아직 필요합니다. Render 무료 웹의 512 MB 메모리와 서비스별 트래픽 한도도 운영 중 관찰해야 합니다.
- 계정 삭제, 리뷰 신고·처리, 백업·복구, 장애 모니터링과 개인정보 처리방침을 마련합니다.
- [TMDB의 표시 요건과 상업적 이용 허가](https://developer.themoviedb.org/docs/faq)를 확인합니다.
- [KOBIS 이용약관](https://www.kobis.or.kr/kobisopenapi/homepg/board/findProvisionInfo.do)에 맞춰 박스오피스 자료를 출처와 함께 별도로 보여 줍니다. 관객 수를 추천 점수에 합산하려면 제공처의 허가를 받습니다.
