# CINEINDEX — 영화 탐색·추천 서비스

[서비스 바로가기](https://cineindex-web.onrender.com) · Next.js 16 · PostgreSQL · Render

CINEINDEX는 영화 검색, 순위, 개인화 추천, 평점과 즐겨찾기를 제공하는 포트폴리오 프로젝트입니다. 이 저장소는 초기 Sites/D1 시제품을 Render의 Node.js 환경과 PostgreSQL에 맞게 별도로 구성한 버전입니다. 이전 시제품의 계정과 데이터는 자동으로 이전되지 않습니다.

## 주요 기능

- TMDB 영화 검색과 상세 정보, 장르·제작 국가·애니메이션 여부·관람등급 필터, 포스터, 외부 평점, 영화 정보 캐시. 상세 화면에서 같은 장르의 다른 영화로 이어서 탐색할 수 있습니다. TMDB 토큰이 없거나 제공처에 연결할 수 없을 때는 화면에 출처를 표시하고 시연용 목록을 제공합니다.
- 영화관입장권통합전산망(KOBIS)의 한국 일별 박스오피스 Top 10. 출처를 표시하고 추천 점수와 분리해 제공합니다. KOBIS 응답은 저장하지 않습니다.
- Better Auth 회원 계정과 데이터베이스 세션, 즐겨찾기, 사이트 자체 평점·리뷰, 개인화 추천, 사이트 이용자 평가 순위와 TMDB 평가 순위.
- 관리자 리뷰 삭제, 삭제 사유 기록과 감사 기록, 데이터베이스 쓰기 제한, 일일 동기화 잠금, 외부 API 요청 제한, 전용 오류 화면과 상태 확인 API.
- Resend 또는 Brevo의 HTTPS API를 통한 선택적 이메일 인증 회원가입과 비밀번호 재설정. `EMAIL_FROM`과 이메일 제공처의 API 키가 없으면 일반 회원가입과 온라인 비밀번호 재설정은 비활성화됩니다. CLI로 만든 관리자는 로그인할 수 있습니다.

## 무료 포트폴리오 배포

기본 [`render.yaml`](render.yaml)은 **Render 무료 웹 서비스 1개**를 만듭니다. 계정과 리뷰를 보관할 데이터베이스에는 외부 **Neon 무료 PostgreSQL**을 사용하고, 매일 **한국 시간 오전 5시 10분**(UTC 전날 20:10)에 실행할 TMDB 동기화에는 [GitHub Actions 워크플로](.github/workflows/daily-sync.yml)를 사용합니다. 상시 실행을 위한 유료 구성 예시는 [`render.paid.yaml`](render.paid.yaml)에 있으며, 생성 전에 요금을 확인해야 합니다.

Render 무료 웹 서비스는 요청이 15분 동안 없으면 중지됩니다. 다음 요청에서 다시 시작하는 데 약 1분이 걸릴 수 있으며, 그동안 Render의 시작 화면이 표시됩니다. 무료 인스턴스에는 메모리와 월 사용 시간 제한이 있고, 재시작·재배포·중지 시 로컬 파일 변경 사항이 사라집니다. 이 프로젝트가 영구 데이터에 PostgreSQL을 사용하는 이유입니다. Render의 무료 PostgreSQL은 생성 후 30일이 지나면 만료되며, Render Cron에는 월 최소 요금이 있습니다. 무료 웹 서비스에서는 배포 전 명령을 사용할 수 없으므로, 기본 Blueprint는 **빌드 명령에서 데이터베이스 마이그레이션을 먼저 실행**합니다. 빌드 시점에 데이터베이스에 연결할 수 있어야 합니다. 최신 한도와 요금은 [Render 무료 플랜](https://render.com/docs/free), [Cron 요금](https://render.com/docs/cronjobs), [배포 전 명령 안내](https://render.com/docs/deploys#pre-deploy-command)에서 확인하세요.

Neon 무료 플랜에도 저장 공간과 컴퓨팅 자원 한도가 있습니다. [Neon 요금 안내](https://neon.com/pricing)와 대시보드에서 현재 한도를 확인하세요. GitHub Actions는 공개 저장소의 표준 호스팅 실행기에서 무료로 사용할 수 있고, GitHub Free의 비공개 저장소에는 [월 2,000분](https://docs.github.com/en/billing/concepts/product-billing/github-actions)이 제공됩니다. 예약 워크플로는 [실행이 지연되거나 건너뛸 수 있으며](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), 공개 저장소에서 60일간 활동이 없으면 예약 실행이 비활성화될 수 있습니다. 이 무료 구성은 포트폴리오 시연에 적합하지만 상용 서비스의 상시 가동을 보장하지 않습니다.

### 배포 순서

1. Neon에서 PostgreSQL 프로젝트를 만듭니다. 호스트 이름에 보통 `-pooler`가 들어 있는 **pooled 연결 문자열**을 복사해 비공개로 보관합니다. 선택할 수 있다면 Render 웹 서비스와 같은 **Singapore** 리전을 사용합니다.
2. 이 프로젝트의 파일이 GitHub 저장소 최상위에 오도록 업로드합니다. `.env.local`, API 토큰, 데이터베이스 비밀번호, 생성한 비밀키는 Git에 올리지 않습니다.
3. Render에서 **New → Blueprint**를 선택하고 저장소의 `render.yaml`을 연결합니다. `DATABASE_URL`에는 Neon pooled URL, `BETTER_AUTH_SECRET`에는 32자 이상의 무작위 값, `SYNC_SECRET`에는 별도의 무작위 값을 입력합니다. `TMDB_ACCESS_TOKEN`과 `KOBIS_API_KEY`도 서버 환경변수에 입력합니다. 생성 전에 검토 화면에 **무료 웹 서비스 1개만** 표시되는지 확인합니다.
4. Render에서 `https://…onrender.com` 주소가 발급되면 GitHub 저장소의 **Settings → Secrets and variables → Actions**로 이동합니다. 저장소 비밀값 `CINEINDEX_SYNC_SECRET`에는 Render의 `SYNC_SECRET`과 **정확히 같은 값**을, 저장소 변수 `CINEINDEX_URL`에는 끝의 `/`를 뺀 HTTPS 사이트 주소를 입력합니다. 워크플로는 인증된 `POST /api/internal/sync` 요청을 보냅니다. Actions 탭에서 한 번 수동 실행해 결과를 확인하고, 이후 예약 실행 기록도 확인합니다.
5. `/api/live`로 프로세스 상태를, `/api/health`로 데이터베이스 연결 상태를 확인합니다. 아래 방법으로 만든 관리자 계정으로 로그인해 `/admin`에서 동기화를 수동 실행합니다. 검색, 순위, 즐겨찾기와 리뷰 저장, 오류 화면도 확인합니다. 빌드 성공이나 `/api/live` 응답만으로 Neon과 외부 영화 API의 작동까지 확인되는 것은 아닙니다.

초기 인증 주소는 Render의 `RENDER_EXTERNAL_HOSTNAME`에서 가져옵니다. 별도 도메인을 사용할 때는 웹 서비스에 `BETTER_AUTH_URL=https://your-domain.example`을 설정하고, TMDB 애플리케이션 URL을 수정한 뒤 쿠키·허용 출처·이메일 링크를 다시 확인하세요. 인증 정보는 클라이언트 코드에 넣지 않습니다.

### 무료 플랜에서 첫 관리자 만들기

Render 무료 웹 서비스는 Shell 접속을 제공하지 않습니다. 첫 마이그레이션이 성공한 뒤 **본인 컴퓨터에서** 같은 Neon 데이터베이스를 대상으로 Better Auth CLI를 실행합니다. Node.js 24.21.0을 사용하고, Git에서 제외되는 이 폴더의 `.env.local`에 `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`(배포된 HTTPS 사이트 주소)을 설정합니다. CLI가 이 파일을 읽습니다. 프로젝트 폴더에서 실행할 명령은 다음과 같습니다.

```sh
npm ci
npx auth create-admin --email YOUR_EMAIL --name "CINEINDEX Admin" --role admin
```

`--password` 옵션은 넣지 마세요. CLI가 비밀번호를 별도로 입력받으며, 만든 관리자의 이메일은 기본적으로 인증 완료 상태가 됩니다. 비밀번호를 명령줄에 입력하거나 Git에 올리지 마세요. `ADMIN_EMAIL`만으로 관리자 권한이 자동 부여되는 기능은 없습니다. 인증 정보나 데이터베이스 연결에 문제가 있다면 로컬 설정을 수정하세요. 공개 관리자 생성 API를 만들 필요는 없습니다.

Windows PowerShell에서 `npm.ps1` 실행이 차단된다면 실행 정책을 바꾸는 대신 `npm.cmd`, `npx.cmd`를 사용하면 됩니다. 예: `npm.cmd ci`.

### 일반 회원가입과 비밀번호 재설정

이메일 제공처 **하나만** 선택하고, Render 웹 서비스의 **Environment**에 해당 API 키와 `EMAIL_FROM`을 설정합니다. 선택하지 않은 제공처의 키는 비워 둡니다. Render 무료 서비스는 SMTP 포트 `25`, `465`, `587`을 차단하므로 이 프로젝트는 SMTP가 아닌 제공처의 HTTPS API를 사용합니다. [Render 무료 플랜 안내](https://render.com/docs/free)를 참고하세요.

| 제공처 | Render 환경변수 | 발신 주소 준비 |
| --- | --- | --- |
| Resend | `RESEND_API_KEY`, `EMAIL_FROM` | Resend에서 도메인을 인증한 뒤 `CINEINDEX <hello@your-domain.example>`처럼 그 도메인의 주소를 사용합니다. 공유 `resend.dev` 주소는 테스트용이며 임의의 사용자에게 가입 메일을 보낼 수 없습니다. [도메인 설정](https://resend.com/docs/add-a-domain) · [무료 플랜](https://resend.com/pricing) |
| Brevo | `BREVO_API_KEY`, `EMAIL_FROM` | Brevo에서 트랜잭션 이메일/API 전송을 활성화하고 발신자를 추가한 다음, 해당 주소로 온 확인 코드를 인증합니다. 개인 이메일 주소도 인증된 발신자로 사용할 수 있지만, Brevo가 수신자에게 보이는 발신 주소를 Brevo 도메인으로 바꿀 수 있습니다. 스팸함을 포함해 실제 도착 여부를 확인하세요. [발신자 설정](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email) · [발신 주소 변경 안내](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders) · [무료 플랜](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans) |

API 키는 Render의 서버 환경변수에만 저장합니다. Git, `.env.example`, 스크린샷, 브라우저 코드에는 넣지 마세요. `EMAIL_FROM`은 선택한 제공처에서 허용한 발신 주소와 일치해야 합니다. Render 환경변수를 저장한 뒤 서비스가 다시 Live 상태가 될 때까지 기다립니다. 두 값이 모두 설정되지 않으면 일반 회원가입과 온라인 비밀번호 재설정은 비활성화되지만, CLI로 만든 관리자와 이미 이메일 인증을 마친 사용자는 로그인할 수 있습니다. 안정적인 발송과 상용 운영을 위해서는 전용 발신 도메인을 권장합니다.

전체 흐름은 접근할 수 있는 **새 이메일 주소**로 `/sign-up`에서 가입하고, 인증 메일의 링크를 연 뒤 `/sign-in`에서 로그인해 확인합니다. 로그아웃 후 `/forgot-password`에서 재설정 메일을 요청하고, `/reset-password`에서 새 비밀번호를 설정한 다음 다시 로그인해 보세요. 메일이 오지 않으면 제공처의 발송 기록과 스팸함을 확인합니다. 일반 사용자는 이메일 인증을 마쳐야 로그인할 수 있으며, `/admin`에 접근해서는 안 됩니다.

## 로컬 개발

Node.js 24.21.0과 PostgreSQL이 필요합니다. `.env.example`을 Git에 추적되지 않는 `.env.local`로 복사하고, `DATABASE_URL`, 32자 이상의 무작위 `BETTER_AUTH_SECRET`을 설정합니다. 실제 영화 정보를 사용하려면 영화 API 키도 추가합니다.

```sh
npm ci
npm run db:migrate
npm run dev
```

`npm run db:migrate`는 Better Auth의 PostgreSQL 마이그레이션을 실행한 다음 `db/pg-schema.sql`을 적용합니다. 이 SQL은 새 설치에서 반복 실행해도 같은 결과가 나도록 작성되었습니다. 기존 운영 데이터베이스의 구조를 바꿀 때는 이전 SQL을 덮어쓰지 말고 검토 가능한 버전별 마이그레이션을 추가하세요. 무료 Blueprint는 [배포 전 명령을 사용할 수 없어서](https://render.com/docs/deploys#pre-deploy-command) 빌드 때마다 마이그레이션을 실행합니다.

## 환경변수

| 변수 | 설정 위치 | 용도 |
| --- | --- | --- |
| `DATABASE_URL` | Render, 로컬 관리자 CLI | Neon **pooled** PostgreSQL URL. 빌드와 실행 시 필요 |
| `BETTER_AUTH_SECRET` | Render, 로컬 관리자 CLI | 양쪽에 동일하게 설정할 32자 이상의 무작위 인증 비밀키 |
| `BETTER_AUTH_URL` | 별도 도메인 사용 시 Render, 로컬 관리자 CLI | 공개 HTTPS 사이트 주소. 기본 Render 주소는 자동으로 알아냄 |
| `TMDB_ACCESS_TOKEN` | Render | TMDB API Read Access Token(Bearer) |
| `KOBIS_API_KEY` | Render | KOBIS 오픈API 키 |
| `SYNC_SECRET` | Render | 내부 동기화 API 요청을 인증하는 비밀키 |
| `CINEINDEX_SYNC_SECRET` | GitHub Actions 저장소 비밀값 | Render의 `SYNC_SECRET`과 **동일한 값** |
| `CINEINDEX_URL` | GitHub Actions 저장소 변수 | 배포된 HTTPS 사이트 주소 |
| `RESEND_API_KEY` 또는 `BREVO_API_KEY` | Render, 선택 | 일반 회원가입과 비밀번호 재설정에 사용할 제공처 한 곳의 API 키 |
| `EMAIL_FROM` | Render, 선택 | 선택한 제공처에서 허용한 발신 주소. 제공처 API 키와 함께 필요 |

## 유료 전환과 운영상 한계

[`render.paid.yaml`](render.paid.yaml)은 상시 실행되는 Render 웹 서비스, 관리형 PostgreSQL, Render Cron을 위한 별도 Blueprint 예시입니다. 서비스 생성이나 전환 전에 [현재 Render 요금](https://render.com/pricing)과 Blueprint 검토 화면을 확인하세요. 두 Blueprint를 같은 데이터베이스에 무작정 적용하지 말고 데이터 이전과 비밀키 유지 방법을 먼저 계획해야 합니다.

코드는 로컬 단위 테스트, TypeScript 검사, 프로덕션 빌드를 통과했고 Render 배포가 이루어졌습니다. 운영 환경에서는 데이터베이스 연결, 이메일 도착, 예약 동기화, 외부 API의 응답을 계속 확인해야 합니다. 무료 플랜의 시작 지연이나 제공처의 할당량·장애로 플랫폼 시작 화면 또는 일시적인 오류가 나타날 수 있습니다. 계정 삭제, 신고 기능, 백업, 운영 모니터링은 상용 서비스 공개 전에 보완해야 합니다. 초기 Sites 시제품의 ChatGPT 계정과 D1 데이터는 자동 이전되지 않습니다.

[TMDB는 출처 표시를 요구하며, 상업적 이용에는 별도의 라이선스가 필요합니다](https://developer.themoviedb.org/docs/faq). [KOBIS 이용약관](https://www.kobis.or.kr/kobisopenapi/homepg/board/findProvisionInfo.do)은 API 결과를 다른 정보와 혼합하지 않고 출처를 표시하도록 요구합니다. 관객 수를 복합 추천 점수에 반영하려면 데이터 제공기관과 먼저 협의해야 합니다.

## 검증 명령

```sh
npm test
npx tsc --noEmit
npm run build
```
