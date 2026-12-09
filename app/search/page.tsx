import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { FilterForm } from "@/components/filter-form";
import { MovieCard } from "@/components/movie-card";
import { getKoreanWatchServices, searchCatalog } from "@/lib/providers";
import { ages, countries, genres } from "@/lib/catalog";
import { accessOptions, hasViewingFilters, parseViewingFilters, releasePeriods, runtimeOptions, type ViewingKey } from "@/lib/viewing-filters";
import { Pagination, PaginationContent, PaginationItem, PaginationLink } from "@/components/ui/pagination";
import styles from "./search.module.css";

export const dynamic = "force-dynamic";

type FilterKey = "q" | "genre" | "country" | "kind" | "age" | ViewingKey;
type Params = Partial<Record<FilterKey | "page" | "advanced" | "invalid", string | string[]>>;
const filterKeys: FilterKey[] = ["q", "genre", "country", "kind", "age", "provider", "maxRuntime", "period", "access"];
const filterLabels: Record<FilterKey, string> = {
  q: "제목", genre: "장르", country: "제작 국가", kind: "종류", age: "관람등급",
  provider: "시청처", maxRuntime: "상영시간", period: "개봉 시기", access: "이용 방식",
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  const viewing = parseViewingFilters(raw);
  const supplied = Object.fromEntries(filterKeys.map((key) => {
    const value = raw[key];
    return [key, typeof value === "string" && value !== "all" ? value.slice(0, 100) : ""];
  })) as Record<FilterKey, string>;
  const values: Record<FilterKey, string> = {
    q: supplied.q,
    genre: genres.includes(supplied.genre) ? supplied.genre : "",
    country: countries.includes(supplied.country) ? supplied.country : "",
    kind: supplied.kind === "애니메이션" || supplied.kind === "극영화" ? supplied.kind : "",
    age: ages.includes(supplied.age) ? supplied.age : "",
    ...viewing.values,
  };
  const requestedPage = typeof raw.page === "string" && /^\d+$/.test(raw.page) ? Number(raw.page) : 1;
  const page = Math.max(1, Math.min(50, requestedPage));
  const { services, unavailable: providersUnavailable } = await getKoreanWatchServices();
  const providerError = values.provider && !services.some(service => service.id === values.provider)
    ? providersUnavailable ? "선택한 시청처를 확인할 수 없습니다. 잠시 후 다시 검색해 주세요."
      : "한국 시청처 목록에 없는 서비스입니다. 세부 조건에서 다시 선택해 주세요." : null;
  const validationError = viewing.error || providerError || (raw.invalid === "1" ? "이전 검색 조건을 확인할 수 없습니다. 세부 조건에서 다시 선택해 주세요." : null);
  const result = validationError
    ? { movies: [], source: "tmdb" as const, unavailable: true, error: validationError, page: 1, totalPages: 1 }
    : await searchCatalog({ ...values, page });
  const activeFilters = filterKeys.filter((key) => values[key]);
  const viewingActive = hasViewingFilters(values);
  const quickStartHeading = !values.q && !values.kind && !values.age && !viewingActive
    ? values.genre && !values.country ? `${values.genre} 영화`
      : values.country && !values.genre ? `${values.country} 영화` : null
    : null;
  const displayValues: Record<FilterKey, string> = {
    ...values,
    kind: values.kind === "극영화" ? "애니메이션 제외" : values.kind,
    provider: services.find(service => service.id === values.provider)?.name ?? "선택한 시청처",
    maxRuntime: runtimeOptions.find(item => item.value === values.maxRuntime)?.label ?? "",
    period: releasePeriods.find(item => item.value === values.period)?.label ?? "",
    access: accessOptions.find(item => item.value === values.access)?.label ?? "",
  };

  const hrefFor = (excluded?: FilterKey, newPage?: number) => {
    const query = new URLSearchParams();
    for (const key of filterKeys) if (key !== excluded && values[key]) query.set(key, values[key]);
    if (newPage !== undefined) query.set("page", String(newPage));
    const params = query.toString();
    return params ? `/search?${params}` : "/search";
  };

  const emptyHint = result.unavailable ? "조건을 확인하거나 잠시 후 다시 시도해 주세요."
    : result.partial
    ? "일부 영화의 상세 정보를 확인하지 못했습니다. 잠시 후 같은 조건으로 다시 검색해 주세요."
    : result.source === "demo" && values.age
    ? "시연 목록에는 관람등급 정보가 없습니다. 등급 조건을 지우고 다시 찾아보세요."
    : result.searchScope && result.page < result.totalPages
      ? "확인한 검색 범위에서는 일치하는 영화를 찾지 못했습니다. 다음 범위에 결과가 있을 수 있습니다."
      : result.searchScope
        ? "확인한 검색 범위에서는 일치하는 영화를 찾지 못했습니다. 제목이나 조건을 바꿔 보세요."
    : result.page < result.totalPages
      ? "이 페이지에서는 일치하는 영화를 찾지 못했습니다. 다음 페이지도 살펴보세요."
      : values.q
        ? "제목의 일부만 입력하거나 원제로 다시 검색해 보세요."
        : "선택한 조건을 하나씩 줄여서 다시 찾아보세요.";

  return (
    <main className="site-shell">
      <SiteHeader active="search" />
      <div className="content-wrap inner-content">
        <div className="page-heading">
          <p className="section-kicker">DISCOVER MOVIES</p>
          <h1>{quickStartHeading ?? "영화 찾기"}</h1>
          <p>{quickStartHeading
            ? "선택한 조건의 영화를 아래에서 확인하세요. 세부 조건을 추가해 더 좁힐 수 있습니다."
            : "제목으로 찾거나, 시청처·상영시간·장르 등 원하는 조건을 조합해 보세요."}</p>
        </div>

        <FilterForm values={values} demoMode={result.source === "demo"} services={services} providersUnavailable={providersUnavailable} expanded={raw.advanced === "1" || Boolean(validationError)} />

        {!activeFilters.length ? (
          <div className={styles.startHere}>
            <span>무엇부터 볼지 고민된다면</span>
            <Link href="/search?genre=드라마">드라마</Link>
            <Link href="/search?genre=SF">SF</Link>
            <Link href="/search?country=한국">한국 영화</Link>
            <Link href="/search?kind=애니메이션">애니메이션</Link>
          </div>
        ) : (
          <div className={styles.activeFilters} aria-label="적용 중인 검색 조건">
            <span>적용한 조건</span>
            {activeFilters.map((key) => (
              <Link key={key} href={hrefFor(key)} className={styles.filterChip} aria-label={`${filterLabels[key]} ${displayValues[key]} 조건 지우기`}>
                {filterLabels[key]}: {displayValues[key]}
                <span aria-hidden="true">×</span>
              </Link>
            ))}
          </div>
        )}

        {result.error ? <div className="inline-alert" role="status">{result.error}</div> : null}
        {result.source === "demo" ? <div className="inline-info">현재는 기능 시연용 영화 목록입니다. 최신 작품 정보와 관람등급은 영화 데이터 API 연결 후 제공됩니다.</div> : null}
        {viewingActive ? <p className={styles.sourceNote}>개봉 영화 중 선택한 조건으로 찾습니다. 시청처 정보: <a href="https://www.justwatch.com/kr" target="_blank" rel="noopener noreferrer">JustWatch</a> · TMDB (한국 기준). 실제 제공 여부와 가격은 해당 서비스에서 확인해 주세요.</p> : null}

        <div className="results-line" id="search-results">
          <strong>{result.searchScope ? "현재 검색 범위" : "현재 페이지"} 영화 {result.movies.length}편</strong>
          <span>{result.source === "tmdb"
            ? result.unavailable ? "검색 정보 확인 필요"
              : result.error && !result.partial ? "TMDB 최근 저장 정보"
              : result.searchScope ? `TMDB 인기 지수 높은 순 · 제목 검색 후보 ${result.searchScope.from}–${result.searchScope.to} / ${result.searchScope.totalCandidates}편`
              : "TMDB 인기 지수 높은 순 · 조회 시점 기준"
            : "기능 시연용 영화 목록"}</span>
        </div>
        {result.searchScope && result.searchScope.totalSourcePages > result.searchScope.sourcePages ? <p className={styles.sourceNote}>제목 검색에서 확인한 {result.searchScope.sourcePages}개 페이지의 후보를 인기 지수로 정렬합니다. 확인 범위 밖의 영화는 포함하지 않습니다.</p> : null}
        {result.source === "tmdb" && !result.unavailable ? <p className={styles.sortNote}>인기 지수는 TMDB의 관심도 지표이며 평점과 다릅니다. 각 영화에 표시된 인기 지수를 기준으로 정렬합니다.</p> : null}
        {result.movies.length ? (
          <div className="film-grid">{result.movies.map((movie, index) => <MovieCard key={movie.id} movie={movie} index={index} showPopularity={result.source === "tmdb"} compare />)}</div>
        ) : (
          <div className="empty-panel">
            <h2>{result.unavailable ? validationError ? "검색 조건을 확인해 주세요" : "영화 정보를 불러오지 못했어요" : result.searchScope ? "이 검색 범위에서 영화를 찾지 못했어요" : "이 페이지에서 영화를 찾지 못했어요"}</h2>
            <p>{emptyHint}</p>
            <div className={styles.emptyActions}>
              {result.page < result.totalPages ? <Link href={hrefFor(undefined, result.page + 1)} className="solid-button">{result.searchScope ? "다음 검색 범위 보기" : "다음 페이지 보기"}</Link> : null}
              <Link href="/search" className="outline-button">조건 지우고 다시 보기</Link>
            </div>
          </div>
        )}

        {result.totalPages > 1 ? (
          <Pagination className="site-pagination">
            <PaginationContent>
              {result.page > 1 ? <PaginationItem><PaginationLink href={hrefFor(undefined, result.page - 1)} size="default">이전</PaginationLink></PaginationItem> : null}
              <PaginationItem>
                <form action="/search" method="get" className={styles.pageJump}>
                  {filterKeys.map((key) => values[key] ? <input key={key} type="hidden" name={key} value={values[key]} /> : null)}
                  <label htmlFor="search-page-jump" className="sr-only">이동할 {result.searchScope ? "검색 범위" : "페이지"} 번호 (1부터 {result.totalPages}까지)</label>
                  {result.searchScope ? <span>검색 범위</span> : null}
                  <span className={styles.pageCount}>
                    <input
                      id="search-page-jump"
                      name="page"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={result.totalPages}
                      step={1}
                      defaultValue={result.page}
                      required
                    />
                    <span aria-hidden="true">/ {result.totalPages}</span>
                  </span>
                  <button type="submit">이동</button>
                </form>
              </PaginationItem>
              {result.page < result.totalPages ? <PaginationItem><PaginationLink href={hrefFor(undefined, result.page + 1)} size="default">다음</PaginationLink></PaginationItem> : null}
            </PaginationContent>
          </Pagination>
        ) : null}
      </div>
    </main>
  );
}

