import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Star } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { MovieDetailPoster } from "@/components/movie-detail-poster";
import { MovieExtras } from "@/components/movie-extras";
import { NaverMovieSearchButton } from "@/components/naver-movie-search-button";
import { FavoriteButton, ReviewForm } from "@/components/movie-actions";
import { MovieRecordControls } from "@/components/movie-record-controls";
import { ReviewBody } from "@/components/review-body";
import { movieRecord, type MovieRecord } from "@/lib/library-data";
import { DeleteOwnReviewButton } from "@/components/delete-own-review-button";
import { ReportReviewButton } from "@/components/report-review-button";
import { getCurrentUser, signInPath } from "@/app/auth-user";
import { getMovie, MovieTemporarilyUnavailableError, searchCatalog } from "@/lib/providers";
import { demoMovies, genres, type Movie } from "@/lib/catalog";
import { isFavorite, movieIdentity, movieReviews, reviewStats, userReview, type Review } from "@/lib/data";
import styles from "./movie-detail.module.css";
import { kobisCodeFromId } from "@/lib/movie-links";

export const dynamic = "force-dynamic";

async function moviesInSameGenre(movie: Movie): Promise<Movie[]> {
  const genre = movie.genres.find(item => genres.includes(item)) ?? movie.genres[0];
  if (!genre) return [];
  const result = movie.source === "tmdb" ? await searchCatalog({ genre }) : null;
  const candidates = movie.source === "demo" ? demoMovies : result?.source === "tmdb" ? result.movies : [];
  return candidates
    .filter(candidate => candidate.id !== movie.id && candidate.genres.some(item => movie.genres.includes(item)))
    .sort((a, b) => b.genres.filter(item => movie.genres.includes(item)).length - a.genres.filter(item => movie.genres.includes(item)).length)
    .slice(0, 3);
}

export default async function MoviePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kobisCode=kobisCodeFromId(id);
  if(kobisCode)redirect("/box-office/movie/"+kobisCode);
  let movie: Awaited<ReturnType<typeof getMovie>>;
  try {
    movie = await getMovie(id, { throwOnUnavailable: true });
  } catch (error) {
    if (!(error instanceof MovieTemporarilyUnavailableError)) throw error;
    return <main className="site-shell"><SiteHeader active="movie" /><div className="content-wrap inner-content"><div className="empty-panel" role="status"><h1>영화 정보를 잠시 불러올 수 없습니다</h1><p>요청이 많거나 영화 정보 제공처에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.</p><Link href="/search" className="outline-button">영화 찾기로 돌아가기</Link></div></div></main>;
  }
  if (!movie) notFound();

  const moviePath = "/movie/" + encodeURIComponent(id);
  const browseGenre = movie.genres.find(item => genres.includes(item));
  const hasExternalScore = movie.source === "tmdb" && (movie.externalVotes ?? 0) > 0 && typeof movie.externalRating === "number";
  const ratingSignInPath = signInPath(moviePath + "#my-rating");
  const [user, related] = await Promise.all([getCurrentUser(), moviesInSameGenre(movie)]);
  let reviews: Review[] = [];
  let favorite = false;
  let record: MovieRecord = { watched: false, watchedOn: null, hidden: false };
  let own: Review | null = null;
  let score: null | { count: number; average: number } = null;
  let linkedKobisId: string | null = null;
  let dataError = false;
  try {
    const identity=await movieIdentity(id);
    linkedKobisId=identity.link?.kobisId??null;
    const [list, stats, fav, mine, savedRecord] = await Promise.all([
      movieReviews(id),
      reviewStats(),
      user ? isFavorite(user.userId, id) : false,
      user ? userReview(user.userId, id) : null,
      user ? movieRecord(user.userId, id) : record,
    ]);
    reviews = list;
    favorite = fav;
    own = mine;
    record = savedRecord;
    score = stats.get(identity.canonicalId) ?? null;
  } catch (error) {
    console.error("movie-data", error);
    dataError = true;
  }

  return <main className="site-shell"><SiteHeader active="movie" /><div className="content-wrap inner-content">
    <Link href="/search" className="back-link"><ArrowLeft size={16} /> 영화 찾기로</Link>
    {dataError ? <div className="inline-alert" role="alert">사이트 평점과 내 기록을 잠시 불러올 수 없습니다. <Link href={moviePath}>다시 시도</Link></div> : null}
    <div className="detail-grid">
      <div className={styles.posterColumn}><MovieDetailPoster src={movie.image??null} title={movie.title}/></div>
      <div className="detail-main">
        <p className="section-kicker">{movie.source === "demo" ? "시연용 영화 정보" : "TMDB 영화 정보"}</p>
        <h1>{movie.title}</h1>
        {movie.originalTitle !== movie.title ? <p className="original-title">{movie.originalTitle}</p> : null}
        <div className="detail-tags"><span>{movie.year || "연도 미상"}</span><span>{movie.country}</span>{movie.kind === "애니메이션" ? <span>애니메이션</span> : null}<span>{movie.age || "관람등급 미확인"}</span></div>
        <p className="detail-genres">{movie.genres.join(" · ") || "장르 정보 없음"}</p>
        <p className="detail-overview">{movie.overview}</p>
        <div className={"rating-cards " + styles.ratingCards} aria-label="영화 평점">
          <div><span>이 사이트 이용자 평점</span><strong>{score ? (score.average / 2).toFixed(1) : "—"} <small>/ 5</small></strong><small>{dataError ? "평점을 불러올 수 없음" : score ? score.count + "명 평가 · 이곳에 남긴 점수" : "아직 평가 없음"}</small></div>
          <div><span>TMDB 이용자 평점</span><strong>{hasExternalScore ? movie.externalRating?.toFixed(1) : "—"} <small>/ 10</small></strong><small>{hasExternalScore ? movie.externalVotes?.toLocaleString("ko-KR") + "명 투표 · 외부 제공 점수" : "제공된 평점 없음"}</small></div>
        </div>
        <p className={styles.ratingHelp}>두 평점은 평가한 사람과 점수 기준이 달라 따로 표시합니다.</p>
        <div className={styles.actions}>
          {!dataError ? <>
          <FavoriteButton key={id + ":" + favorite} movieId={id} initial={favorite} signedIn={Boolean(user)} signInPath={signInPath(moviePath)} />
          <Link href={user ? "#my-rating" : ratingSignInPath} className="solid-button">{own ? "내 평점 수정하기" : user ? "내 평점 남기기" : "로그인하고 평가하기"}</Link>
          </> : null}
          <NaverMovieSearchButton title={movie.title}/>
        </div>
        {!dataError ? <MovieRecordControls key={`${id}:${record.watched}:${record.watchedOn}:${record.hidden}`} movieId={id} initialWatched={record.watched} initialWatchedOn={record.watchedOn} initialHidden={record.hidden} signedIn={Boolean(user)} signInPath={signInPath(moviePath)} /> : null}
        {!dataError ? <p className={styles.actionHelp}>내 취향에서 보고 싶은 영화와 본 영화를 따로 관리할 수 있습니다. 저장하거나 높게 평가한 영화의 장르는 개인 추천에 반영됩니다.</p> : null}
        {movie.source === "demo" ? <p className="detail-source">시연용 영화 정보입니다. 외부 평점·관람등급은 임의로 채우지 않았습니다.</p> : <p className="detail-source">영화 정보와 외부 평점: TMDB. TMDB API를 사용하지만 TMDB의 보증·인증을 받은 서비스는 아닙니다.</p>}
        {linkedKobisId ? <p className="detail-source">같은 작품으로 검증된 <Link href={`/box-office/movie/${linkedKobisId.slice(6)}`}>KOBIS 박스오피스 영화 정보</Link>와 이 사이트 평점·보관함을 공유합니다.</p> : null}
      </div>
    </div>
    {movie.source === "tmdb" ? <MovieExtras movieId={id} title={movie.title} /> : null}
    <div className="review-layout">
      <section id="my-rating" className={styles.ratingSection}>
        <div className="section-head"><div><p className="section-kicker">내 기록</p><h2>{own ? "내 평점 수정하기" : "내 평점 남기기"}</h2></div>{own && !dataError ? <DeleteOwnReviewButton id={own.id} /> : null}</div>
        {dataError ? <div className="empty-panel"><p>내 평점을 불러온 뒤 다시 이용해 주세요.</p><Link href={moviePath + "#my-rating"} className="outline-button">다시 시도</Link></div> : <ReviewForm key={own?.id ?? "new"} movieId={id} signedIn={Boolean(user)} signInPath={ratingSignInPath} initialRating={own?.rating} initialBody={own?.body} initialSpoiler={own?.spoiler} />}
      </section>
      <section>
        <div className="section-head"><div><p className="section-kicker">이용자 의견</p><h2>관객 리뷰 <span>{dataError ? "—" : score?.count ?? reviews.length}</span></h2></div></div>
        {dataError ? <div className="empty-panel"><p>리뷰를 잠시 불러올 수 없습니다.</p></div> : reviews.length ? <><div className="review-list">{reviews.map(review => <article className="review-item" key={review.id}><div><strong>{review.displayName}</strong><span><Star size={14} fill="currentColor" /> {(review.rating / 2).toFixed(1)} / 5</span></div><ReviewBody body={review.body} spoiler={review.spoiler} /><div className="flex-wrap"><small>{new Date(review.createdAt * 1000).toLocaleDateString("ko-KR")}</small>{review.userId !== user?.userId ? <ReportReviewButton reviewId={review.id} signedIn={Boolean(user)} signInPath={signInPath(moviePath)} /> : null}</div></article>)}</div>{score && score.count > reviews.length ? <p className={styles.reviewLimit}>최근 리뷰 {reviews.length}개를 표시합니다.</p> : null}</> : <div className="empty-panel"><p>아직 리뷰가 없습니다. 첫 평점을 남겨 보세요.</p></div>}
      </section>
    </div>
    <section className={styles.relatedSection} aria-labelledby="related-heading">
      <div className="section-head"><div><p className="section-kicker">다음 영화 찾기</p><h2 id="related-heading">같은 장르에서 더 보기</h2></div>{browseGenre ? <Link className="section-link" href={"/search?genre=" + encodeURIComponent(browseGenre)}>{browseGenre} 영화 모두 보기 <ArrowRight size={15} /></Link> : <Link className="section-link" href="/search">영화 더 보기 <ArrowRight size={15} /></Link>}</div>
      {related.length ? <><p className={styles.relatedIntro}>이 영화와 장르가 겹치는 작품입니다.</p><div className={styles.relatedGrid}>{related.map(candidate => <Link href={"/movie/" + encodeURIComponent(candidate.id)} className={styles.relatedCard} key={candidate.id}><div className={styles.relatedPoster}>{candidate.image ? <img src={candidate.image} alt="" loading="lazy" /> : <span aria-hidden="true">{candidate.title}</span>}</div><div><strong>{candidate.title}</strong><small>{candidate.year || "연도 미상"} · {candidate.genres.filter(item => movie.genres.includes(item)).slice(0, 2).join(" · ")}</small></div><ArrowRight size={16} aria-hidden="true" /></Link>)}</div></> : <p className={styles.relatedIntro}>다른 영화를 찾고 싶다면 장르별 영화 목록을 둘러보세요.</p>}
    </section>
  </div></main>;
}
