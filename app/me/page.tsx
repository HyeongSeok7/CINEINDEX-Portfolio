import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { LibraryStatistics, LibraryStatisticsLoading } from "@/components/library-statistics";
import { SiteHeader } from "@/components/site-header";
import { MovieCard } from "@/components/movie-card";
import { FavoriteButton } from "@/components/movie-actions";
import { MovieRecordControls } from "@/components/movie-record-controls";
import { LogoutButton } from "@/components/logout-button";
import { requireUser } from "@/app/auth-user";
import {
  cachedMoviesByIds,
  cacheReviewedMovie,
  reviewStats,
  isAdmin,
} from "@/lib/data";
import {
  hasUnlinkedKobisRecords,
  recommendationSignals,
  userLibrary,
  type LibraryItem,
} from "@/lib/library-data";
import {
  libraryViews,
  parseLibraryFilters,
  type LibraryView,
} from "@/lib/library-utils";
import { selectPersonalRecommendations } from "@/lib/ranking";
import {
  findKobisMovieIds,
  getMovie,
  getMultiYearRankingCandidates,
  getPopularRankingCandidates,
  searchCatalog,
} from "@/lib/providers";
import { rankingGenreNames, rankingGenres } from "@/lib/ranking-genres";
import type { Movie } from "@/lib/catalog";
import { kobisCodeFromId, movieHref } from "@/lib/movie-links";
import { userTaste } from "@/lib/taste-data";
import { preferredGenres, type TastePreferences } from "@/lib/taste";

export const dynamic = "force-dynamic";
const labels: Record<LibraryView, string> = {
  saved: "보고 싶은 영화",
  watched: "본 영화",
  ratings: "내 평점",
  reviews: "내 리뷰",
  hidden: "관심 없음",
};

async function loadPersonalRecommendations(userId: string, taste: TastePreferences | null) {
  const signals = await recommendationSignals(userId);
  const ignored = new Set(signals.hiddenIds);
  const seedIds = [
    ...new Set([
      ...signals.favoriteIds,
      ...(taste?.seedMovieIds ?? []),
      ...signals.reviews
        .filter((review) => review.rating >= 7)
        .map((review) => review.movieId),
    ]),
  ]
    .filter((id) => !ignored.has(id))
    .slice(0, 60);
  const byId = new Map(
    (await cachedMoviesByIds(seedIds, true)).map((movie) => [movie.id, movie]),
  );
  const recovered = await Promise.allSettled(
    seedIds
      .filter((id) => !byId.has(id))
      .slice(0, 4)
      .map((id) => getMovie(id)),
  );
  for (const result of recovered)
    if (result.status === "fulfilled" && result.value)
      byId.set(result.value.id, result.value);
  const counts = new Map<string, number>();
  for (const movie of byId.values())
    for (const genre of movie.genres)
      counts.set(genre, (counts.get(genre) ?? 0) + 1);
  const preferred = preferredGenres(counts, taste?.genres);
  if (!preferred.length) return { movies: [], genres: preferred };
  const canonicalGenre = (name: string) =>
    rankingGenres.find((genre) => rankingGenreNames(genre.name).includes(name))
      ?.name ?? name;
  const [stats, candidates] = await Promise.all([
    reviewStats(),
    Promise.allSettled([
      getPopularRankingCandidates(),
      getMultiYearRankingCandidates(),
      ...preferred
        .slice(0, 2)
        .map((genre) => searchCatalog({ genre: canonicalGenre(genre) })),
    ]),
  ]);
  const pool = [
    ...new Map(
      [
        ...byId.values(),
        ...candidates.flatMap((result) =>
          result.status === "fulfilled" ? result.value.movies : [],
        ),
      ]
        .filter((movie) => movie.source !== "demo")
        .map((movie) => [movie.id, movie]),
    ).values(),
  ];
  const genreSet = new Set(
    preferred.flatMap((genre) => rankingGenreNames(canonicalGenre(genre))),
  );
  return {
    movies: selectPersonalRecommendations(
      pool.filter((movie) => movie.genres.some((genre) => genreSet.has(genre))),
      stats,
      [...new Set([...signals.favoriteIds, ...(taste?.seedMovieIds ?? [])])].filter((id) => !ignored.has(id)),
      signals.reviews.filter((review) => !ignored.has(review.movieId)),
      6,
      signals.excludedIds,
      taste?.genres,
    ),
    genres: preferred,
  };
}

async function loadPageMovies(items: LibraryItem[]) {
  const byId = new Map(
    (
      await cachedMoviesByIds(
        items.map((item) => item.movieId),
        true,
      )
    ).map((movie) => [movie.id, movie]),
  );
  const missing = items.filter((item) => !byId.has(item.movieId));
  for (let index = 0; index < missing.length; index += 4) {
    const outcomes = await Promise.allSettled(
      missing.slice(index, index + 4).map((item) => getMovie(item.movieId)),
    );
    for (const outcome of outcomes)
      if (outcome.status === "fulfilled" && outcome.value) {
        byId.set(outcome.value.id, outcome.value);
        try {
          await cacheReviewedMovie(outcome.value);
        } catch (error) {
          console.error("library-movie-cache", error);
        }
      }
  }
  return byId;
}

export default async function MyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/me");
  const filters = parseLibraryFilters(await searchParams);
  const href = (view = filters.view, page = 1) => {
    const query = new URLSearchParams({ view, sort: filters.sort });
    if (filters.q) query.set("q", filters.q);
    if (page > 1) query.set("page", String(page));
    return "/me?" + query.toString() + "#my-library";
  };
  let searchError = "";
  let providerIds: string[] = [];
  if (filters.q)
    try {
      if (await hasUnlinkedKobisRecords(user.userId)) {
        const found = await findKobisMovieIds(filters.q);
        providerIds = found.ids;
        searchError = found.error ?? "";
      }
    } catch {
      searchError =
        "일부 영화 제목 검색을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    }
  const [libraryResult, adminResult, tasteResult] = await Promise.allSettled([
    userLibrary(user.userId, filters, providerIds),
    isAdmin(user.userId),
    userTaste(user.userId),
  ]);
  const library =
    libraryResult.status === "fulfilled" ? libraryResult.value : null;
  if (libraryResult.status === "rejected")
    console.error("my-library", libraryResult.reason);
  const admin = adminResult.status === "fulfilled" && adminResult.value;
  const taste = tasteResult.status === "fulfilled" ? tasteResult.value : null;
  const showRecommendations =
    filters.view === "saved" && !filters.q && (library?.page ?? 1) === 1;
  let personal: Awaited<ReturnType<typeof loadPersonalRecommendations>> | null =
    null;
  let personalError = false;
  if (showRecommendations)
    try {
      personal = await loadPersonalRecommendations(user.userId, taste);
    } catch (error) {
      console.error("my-recommendations", error);
      personalError = true;
    }
  let pageMovies = new Map<string, Movie>();
  if (library)
    try {
      pageMovies = await loadPageMovies(library.items);
    } catch (error) {
      console.error("my-library-movies", error);
    }
  const fallbackMovie = (item: LibraryItem): Movie => ({
    id: item.movieId,
    title:
      item.title === item.movieId
        ? kobisCodeFromId(item.movieId)
          ? `KOBIS 영화 ${kobisCodeFromId(item.movieId)}`
          : `영화 ${item.movieId.replace("tmdb-", "")}`
        : item.title,
    originalTitle: item.originalTitle || "CINEINDEX",
    year: 0,
    country: "",
    genres: [],
    kind: "극영화",
    age: null,
    overview: "",
    image: null,
    source: item.movieId.startsWith("kobis-") ? "kobis" : "tmdb",
  });

  return (
    <main className="site-shell">
      <SiteHeader active="me" />
      <div className="content-wrap inner-content">
        <div className="page-heading account-head">
          <div>
            <p className="section-kicker">MY CINEINDEX</p>
            <h1>내 취향</h1>
            <p>
              {user.displayName}님의 보고 싶은 영화, 시청 기록과 평가를
              모았습니다.
            </p>
          </div>
          <div className="flex-wrap">
            <Link href="/me/taste" className="outline-button">취향 설정</Link>
            <Link href="/search?advanced=1" className="outline-button">조건으로 영화 찾기</Link>
            <Link href="/settings" className="outline-button">
              계정 관리
            </Link>
            <LogoutButton />
            {admin ? (
              <Link href="/admin" className="outline-button">
                관리자 화면
              </Link>
            ) : null}
          </div>
        </div>
        {tasteResult.status === "fulfilled" && !taste ? (
          <div className="method-panel sync-panel taste-prompt">
            <div><h2>첫 추천을 위한 취향을 알려 주세요</h2><p>좋아하는 장르나 영화 몇 편을 고르면 기존 기록이 없어도 추천을 시작할 수 있습니다.</p></div>
            <Link href="/me/taste" className="solid-button">취향 고르기 <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        ) : null}
        <Suspense fallback={<LibraryStatisticsLoading />}>
          <LibraryStatistics userId={user.userId} knownMovies={pageMovies} />
        </Suspense>
        {showRecommendations ? (
          <section aria-labelledby="personal-title">
            <div className="section-head">
              <div>
                <p className="section-kicker">FOR YOU</p>
                <h2 id="personal-title">나를 위한 추천</h2>
              </div>
            </div>
            {personal?.movies.length ? (
              <>
                <p className="section-desc">
                  좋아한 장르({personal.genres.join(" · ")})를 반영했습니다. 본
                  영화와 관심 없음으로 표시한 작품은 추천에서 제외합니다.
                </p>
                <div className="recommend-grid">
                  {personal.movies.map((item, index) => (
                    <article
                      className="personal-recommendation"
                      key={item.movie.id}
                    >
                      <Link
                        className="recommend-row"
                        href={movieHref(item.movie.id)}
                      >
                        <span>{String(index + 1).padStart(2, "0")}</span>
                        <div>
                          <strong>{item.movie.title}</strong>
                          <small>
                            {item.movie.year} · {item.movie.genres.join(" · ")}
                          </small>
                          <em>{item.reason}</em>
                        </div>
                      </Link>
                      <MovieRecordControls
                        movieId={item.movie.id}
                        signedIn
                        signInPath="/sign-in"
                        showWatched={false}
                      />
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className="empty-panel">
                <p>
                  {personalError
                    ? "개인 추천을 잠시 불러올 수 없습니다. 아래 내 기록은 계속 이용할 수 있습니다."
                    : personal?.genres.length
                      ? "현재 후보에서 추천할 다른 영화를 찾지 못했습니다."
                      : "취향을 설정하거나, 보고 싶은 영화를 저장하고 3.5점 이상으로 평가하면 추천을 받을 수 있습니다."}
                </p>
                <Link href="/search" className="outline-button">
                  영화 찾아보기
                </Link>
              </div>
            )}
          </section>
        ) : (
          <p className="record-note">
            <Link href="/me">나를 위한 추천 보기 →</Link>
          </p>
        )}
        <section id="my-library" aria-labelledby="my-library-title">
          <div className="section-head">
            <div>
              <p className="section-kicker">MY LIBRARY</p>
              <h2 id="my-library-title">내 영화 기록</h2>
            </div>
          </div>
          <nav className="library-tabs" aria-label="내 영화 기록 종류">
            {libraryViews.map((view) => (
              <Link
                key={view}
                href={href(view)}
                aria-current={filters.view === view ? "page" : undefined}
              >
                {labels[view]} <span>{library?.counts[view] ?? "—"}</span>
              </Link>
            ))}
          </nav>
          <form className="library-filters" action="/me" method="get">
            <input type="hidden" name="view" value={filters.view} />
            <label>
              내 기록 검색
              <input
                type="search"
                name="q"
                defaultValue={filters.q}
                maxLength={80}
                placeholder={
                  filters.view === "reviews"
                    ? "영화 제목 또는 리뷰 내용"
                    : "영화 제목 또는 영화 코드"
                }
              />
            </label>
            <label>
              정렬
              <select name="sort" defaultValue={filters.sort}>
                <option value="recent">최근 기록순</option>
                <option value="title">제목순</option>
                <option value="rating">내 평점 높은순</option>
              </select>
            </label>
            <button className="solid-button" type="submit">
              조회
            </button>
            {filters.q ? (
              <Link
                className="text-button"
                href={`/me?view=${filters.view}&sort=${filters.sort}#my-library`}
              >
                검색 초기화
              </Link>
            ) : null}
          </form>
          <p className="record-note">
            {filters.view === "saved"
              ? "기존 보관함의 영화입니다. 본 영화로 기록하면 이 목록에서 시청 기록으로 이동합니다."
              : filters.view === "watched"
                ? "평점 없이도 시청 완료를 기록할 수 있습니다. 관람일은 선택 사항입니다."
                : filters.view === "hidden"
                  ? "이 작품들은 개인 추천에서 제외됩니다. 관심 없음 표시는 언제든 해제할 수 있습니다."
                  : filters.view === "reviews"
                    ? "직접 작성한 리뷰입니다. 영화 페이지에서 내용과 스포일러 표시를 수정할 수 있습니다."
                    : "내가 남긴 평점을 확인하고 영화 페이지에서 수정할 수 있습니다."}
          </p>
          {filters.sort === "title" ? (
            <p className="record-note">
              저장된 제목 정보가 없는 기록은 영화 코드순으로 정렬합니다.
            </p>
          ) : null}
          {searchError ? (
            <p className="inline-alert" role="alert">
              {searchError}
            </p>
          ) : null}
          {!library ? (
            <div className="inline-alert" role="alert">
              내 기록을 불러오지 못했습니다.{" "}
              <Link href={href()}>다시 시도</Link>
            </div>
          ) : (
            <>
              <p className="record-note">
                {labels[filters.view]} {library.total}편
                {filters.q ? ` · “${filters.q}” 검색 결과` : ""}
              </p>
              {library.items.length ? (
                <div
                  className={
                    filters.view === "reviews" ? "review-list" : "library-grid"
                  }
                >
                  {library.items.map((item, index) => {
                    const movie =
                      pageMovies.get(item.movieId) ?? fallbackMovie(item);
                    return filters.view === "reviews" ? (
                      <article className="review-item" key={item.movieId}>
                        <div>
                          <strong>
                            <Link href={movieHref(item.movieId)}>
                              {movie.title}
                            </Link>
                          </strong>
                          <span>{((item.rating ?? 0) / 2).toFixed(1)} / 5</span>
                        </div>
                        {item.spoiler ? (
                          <small className="spoiler-label">
                            스포일러 포함으로 등록한 리뷰
                          </small>
                        ) : null}
                        <p>{item.body}</p>
                        <div className="flex-wrap">
                          <small>
                            최근 기록{" "}
                            {new Date(item.updatedAt * 1000).toLocaleDateString(
                              "ko-KR",
                              { timeZone: "Asia/Seoul" },
                            )}
                          </small>
                          <Link
                            className="text-button"
                            href={`${movieHref(item.movieId)}#my-rating`}
                          >
                            영화에서 수정·삭제하기 →
                          </Link>
                        </div>
                      </article>
                    ) : (
                      <article className="library-card" key={item.movieId}>
                        <MovieCard
                          movie={movie}
                          index={(library.page - 1) * 12 + index}
                          metric={
                            item.rating
                              ? `내 평점 ${(item.rating / 2).toFixed(1)} / 5`
                              : undefined
                          }
                        />
                        {!pageMovies.has(item.movieId) ? (
                          <p className="record-note">
                            영화 정보를 잠시 불러올 수 없습니다. 저장한 기록은
                            유지됩니다.
                          </p>
                        ) : null}
                        {item.watched ? (
                          <p className="record-note">
                            관람일 {item.watchedOn ?? "미기록"}
                          </p>
                        ) : null}
                        <div className="library-card-actions">
                          {filters.view === "saved" ? (
                            <FavoriteButton
                              movieId={item.movieId}
                              initial
                              signedIn
                              signInPath="/sign-in"
                              detailPage={false}
                            />
                          ) : null}
                          {filters.view === "saved" ||
                          filters.view === "watched" ||
                          filters.view === "hidden" ? (
                            <MovieRecordControls
                              key={`${item.movieId}:${item.watched}:${item.watchedOn}:${item.hidden}`}
                              movieId={item.movieId}
                              initialWatched={item.watched}
                              initialWatchedOn={item.watchedOn}
                              initialHidden={item.hidden}
                              signedIn
                              signInPath="/sign-in"
                              showWatched={filters.view !== "hidden"}
                              showHidden={filters.view === "hidden"}
                            />
                          ) : (
                            <Link
                              className="text-button"
                              href={`${movieHref(item.movieId)}#my-rating`}
                            >
                              평점 수정·삭제 →
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-panel">
                  <p>
                    {filters.q
                      ? "검색 조건에 맞는 내 기록이 없습니다."
                      : `아직 ${labels[filters.view]} 기록이 없습니다.`}
                  </p>
                  <Link href="/search" className="outline-button">
                    영화 찾아보기
                  </Link>
                </div>
              )}
              {library.totalPages > 1 ? (
                <nav
                  className="library-pagination"
                  aria-label="내 기록 페이지 이동"
                >
                  {library.page > 1 ? (
                    <Link href={href(filters.view, library.page - 1)}>
                      이전
                    </Link>
                  ) : (
                    <span aria-disabled="true">이전</span>
                  )}
                  <form action="/me" method="get">
                    <input type="hidden" name="view" value={filters.view} />
                    <input type="hidden" name="sort" value={filters.sort} />
                    <input type="hidden" name="q" value={filters.q} />
                    <label>
                      <span className="sr-only">이동할 페이지</span>
                      <input
                        name="page"
                        type="number"
                        min="1"
                        max={library.totalPages}
                        defaultValue={library.page}
                        required
                      />{" "}
                      / {library.totalPages}
                    </label>
                    <button type="submit">이동</button>
                  </form>
                  {library.page < library.totalPages ? (
                    <Link href={href(filters.view, library.page + 1)}>
                      다음
                    </Link>
                  ) : (
                    <span aria-disabled="true">다음</span>
                  )}
                </nav>
              ) : null}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
