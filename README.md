# CINEINDEX — Render edition

Next.js 16 movie discovery portfolio for Render's Node runtime and PostgreSQL. This is an isolated migration of the earlier Sites/D1 prototype; its accounts and data do not transfer automatically.

## Features

- TMDB search, movie details, genres, country/type/age filters, official poster URLs, external scores, and a movie cache. Without a TMDB token, a clearly labeled demo catalog appears.
- Live KOBIS Korean daily box office Top 10, shown separately with its source. The KOBIS response is not persisted or mixed into recommendation scores.
- Better Auth accounts and database sessions, favorites, site reviews, personalized picks, community and TMDB Top 10 lists, administrator review deletion, moderation reasons, and audit records.
- PostgreSQL write limits and daily sync lease, provider request limits, custom error views, and health endpoints.
- Optional verified-email signup and password reset through Resend. Without both email variables, public signup and online reset remain disabled; a CLI-created administrator can still sign in.

## Default $0 portfolio deployment

The default [`render.yaml`](render.yaml) defines **one Free Render web service**. Use an external **Neon Free PostgreSQL** project for durable accounts and reviews, and the [GitHub Actions workflow](.github/workflows/daily-sync.yml) for the daily TMDB sync at **05:10 KST** (20:10 UTC). The paid always-on alternative is [`render.paid.yaml`](render.paid.yaml); review its charges before creating those services.

Render's Free web service sleeps after 15 minutes without inbound traffic; the next request can take about a minute and displays Render's startup page before the application loads. Free web services have 512 MB RAM, share 750 running hours per workspace per month, and lose local filesystem writes on sleep or restart. The app therefore uses PostgreSQL for persistent data. Free Render Postgres expires after 30 days, Render Cron has a $1/month minimum, and Render's pre-deploy command is only available to paid web services. The Free Blueprint runs database migrations during its **build command** before the application build; the database must be reachable at build time. See [Render Free limits](https://render.com/docs/free), [Cron billing](https://render.com/docs/cronjobs), and [deploy command availability](https://render.com/docs/deploys#pre-deploy-command).

Neon Free is subject to its [current storage and compute quotas](https://neon.com/pricing); check the Neon dashboard because these limits change. GitHub Actions is free on standard hosted runners for public repositories; a GitHub Free private repository receives [2,000 minutes per month](https://docs.github.com/en/billing/concepts/product-billing/github-actions). Scheduled workflows [can be delayed or skipped](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows); public repositories also disable inactive schedules after 60 days. These services are suitable for a portfolio trial, not a guaranteed always-on commercial deployment.

### Setup

1. Create a Neon PostgreSQL project. Copy its **pooled** PostgreSQL connection string (the host normally contains `-pooler`) and keep it private. Choose Neon's **Singapore** region if it is available, matching the Render web service region.
2. Put this directory at the root of a GitHub repository. Keep `.env.local`, API tokens, database passwords, and generated secrets out of Git.
3. In Render, choose **New → Blueprint** and select this repository's `render.yaml`. Set `DATABASE_URL` to the Neon pooled URL, `BETTER_AUTH_SECRET` to a random secret of at least 32 characters, `SYNC_SECRET` to a separate random secret, and enter `TMDB_ACCESS_TOKEN` plus `KOBIS_API_KEY` as server-side secrets. Check the Blueprint review screen shows only a **Free web service** before creating it.
4. Once Render assigns the `https://…onrender.com` URL, open the GitHub repository's **Settings → Secrets and variables → Actions**. Create repository secret `CINEINDEX_SYNC_SECRET` with **exactly the same value** as Render's `SYNC_SECRET`; create repository variable `CINEINDEX_URL` with the HTTPS site origin, without a trailing slash. The workflow sends an authenticated `POST /api/internal/sync`. Run it manually from the Actions tab once and inspect its result; then inspect subsequent scheduled runs.
5. Check `/api/live` for process liveness and `/api/health` for a database query. Sign in with an admin account created locally as described below, trigger a manual sync from `/admin`, and test search, rankings, favorite and review writes, and custom error pages. A successful build or liveness response alone does not prove that Neon and the provider APIs work.

The app derives its first authentication origin from Render's `RENDER_EXTERNAL_HOSTNAME`. For a custom domain, set `BETTER_AUTH_URL=https://your-domain.example` on the web service, update the TMDB application URL, and retest cookies, allowed origins, and email links. Do not put credentials in client code.

### First administrator on the Free plan

Free Render web services do not provide shell access. After the first successful migration, run the Better Auth CLI **on your own computer** against the same Neon database. Use Node.js 24.21.0. Put `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL` (the deployed HTTPS origin) in this directory's Git-ignored `.env.local`. The CLI loads that file. From this directory run:

~~~sh
npm ci
npx auth create-admin --email YOUR_EMAIL --name "CINEINDEX Admin" --role admin
~~~

Omit `--password`; the CLI prompts for it. The CLI marks this admin's email verified by default. Never pass the password in the command line or commit it. No `ADMIN_EMAIL` auto-promotion exists. If credentials or database access fail, resolve them locally; do not open a public admin-creation endpoint.

### Optional public signup

Add `RESEND_API_KEY` and `EMAIL_FROM` only after verifying a sending domain in Resend. The sender must use that domain, for example `CINEINDEX <hello@your-domain.example>`. Resend has a [Free transactional-email allowance](https://resend.com/pricing), but obtaining a domain may cost money. Without both variables, public signup and online reset stay closed; CLI-created administrators and previously verified accounts can still sign in. With both variables, new users must verify their email before signing in. Test real delivery, verification and reset end to end before inviting users.

## Local development

Use Node.js 24.21.0 and PostgreSQL. Copy `.env.example` to an untracked `.env.local`, set `DATABASE_URL` and a random `BETTER_AUTH_SECRET` of at least 32 characters, and add movie API keys for live results.

~~~sh
npm ci
npm run db:migrate
npm run dev
~~~

`npm run db:migrate` runs Better Auth's PostgreSQL migration followed by `db/pg-schema.sql`. The SQL is idempotent for a new installation. For an existing production schema, add a reviewed, versioned migration rather than rewriting prior SQL. The Free Blueprint runs migrations during each build because [Render does not offer pre-deploy commands for Free web services](https://render.com/docs/deploys#pre-deploy-command). Its first live migration and Neon compatibility have **not** been verified yet.

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Render; local admin CLI | Neon **pooled** PostgreSQL URL. Required at build and runtime. |
| `BETTER_AUTH_SECRET` | Render; local admin CLI | Same random 32+ character authentication secret. |
| `BETTER_AUTH_URL` | Render for custom domain; local admin CLI | Public HTTPS origin. Initial Render URL is inferred. |
| `TMDB_ACCESS_TOKEN` | Render | TMDB API Read Access Token (Bearer). |
| `KOBIS_API_KEY` | Render | KOBIS Open API key. |
| `SYNC_SECRET` | Render | Secret accepted by the internal sync endpoint. |
| `CINEINDEX_SYNC_SECRET` | GitHub Actions repository secret | **Same value** as Render's `SYNC_SECRET`. |
| `CINEINDEX_URL` | GitHub Actions repository variable | Deployed HTTPS site origin. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Render, optional | Both required for public signup and online reset. |

## Paid upgrade and operational limits

[`render.paid.yaml`](render.paid.yaml) is a separate Blueprint example for an always-on Render web service, managed PostgreSQL, and Render Cron. Review [current Render pricing](https://render.com/pricing) and the Blueprint review screen before creating or switching services. Do not deploy both Blueprints blindly against the same data; plan the database migration and secret continuity first.

This project has passed local unit tests, TypeScript checks and a production build, but **the first real Render deployment, Neon migration, public auth email delivery and scheduled run remain unverified**. Free-tier cold starts and provider quota outages can show platform-level loading or temporary-unavailable responses. Account deletion, abuse reporting, backups, and operational monitoring still need work before opening a commercial service. The Sites prototype's ChatGPT accounts and D1 data are not migrated automatically.

[TMDB requires attribution and a separate license for commercial use](https://developer.themoviedb.org/docs/faq). [KOBIS terms](https://www.kobis.or.kr/kobisopenapi/homepg/board/findProvisionInfo.do) require its results to remain separate with the source shown; adding its audience numbers to a composite score requires permission from the data owner.

## Verification

~~~sh
npm test
npx tsc --noEmit
npm run build
~~~
