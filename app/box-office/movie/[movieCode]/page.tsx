import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ArrowUpRight, Star } from "lucide-react";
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
import { isFavorite, movieIdentity, movieReviews, reviewStats, userReview, type Review } from "@/lib/data";
import { getBoxOffice, getBoxOfficeMoviePoster, getKobisMovieDetail } from "@/lib/providers";
import styles from "./box-movie-detail.module.css";

export const dynamic="force-dynamic";

function displayDate(value:string){
  if(/^\d{8}$/.test(value))return `${value.slice(0,4)}.${value.slice(4,6)}.${value.slice(6,8)}`;
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value.replaceAll("-",".");
  return value||"정보 없음";
}

async function BoxOfficePoster({title,poster}:{title:string;poster:Promise<string|null>}){
  return <MovieDetailPoster src={await poster} title={title} showSource/>;
}

export default async function BoxOfficeMoviePage({params,searchParams}:{
  params:Promise<{movieCode:string}>;
  searchParams:Promise<{date?:string|string[]}>;
}){
  const [{movieCode},query]=await Promise.all([params,searchParams]);
  const requestedDate=typeof query.date==="string"&&/^(?:\d{8}|\d{4}-\d{2}-\d{2})$/.test(query.date)?query.date:undefined;
  const backHref=requestedDate?`/box-office?date=${encodeURIComponent(requestedDate)}`:"/box-office";
  const movieId=`kobis-${movieCode}`;
  const moviePath=`/box-office/movie/${encodeURIComponent(movieCode)}${requestedDate?`?date=${encodeURIComponent(requestedDate)}`:""}`;
  const ratingSignInPath=signInPath(moviePath+"#my-rating");
  const [detail,office,user]=await Promise.all([
    getKobisMovieDetail(movieCode),
    requestedDate?getBoxOffice(requestedDate):Promise.resolve(null),
    getCurrentUser()
  ]);
  const movie=detail.movie;
  const entry=office?.entries.find(item=>item.movieCode===movieCode);
  const officialHref="https://www.kobis.or.kr/kobis/business/mast/mvie/searchMovieList.do";
  let reviews:Review[]=[];
  let own:Review|null=null;
  let score:null|{count:number;average:number}=null;
  let favorite=false;
  let record:MovieRecord={watched:false,watchedOn:null,hidden:false};
  let dataError=false;
  let linkedTmdbId:string|null=null;
  if(movie){
    try{
      const identity=await movieIdentity(movieId);
      linkedTmdbId=identity.link?.tmdbId??null;
      const [list,stats,mine,saved,savedRecord]=await Promise.all([
        movieReviews(movieId),
        reviewStats(),
        user?userReview(user.userId,movieId):Promise.resolve(null),
        user?isFavorite(user.userId,movieId):Promise.resolve(false),
        user?movieRecord(user.userId,movieId):record
      ]);
      reviews=list;
      own=mine;
      score=stats.get(identity.canonicalId)??null;
      favorite=saved;
      record=savedRecord;
    }catch(error){
      console.error("box-movie-review-data",error);
      dataError=true;
    }
  }
  const poster=movie?getBoxOfficeMoviePoster(movie,linkedTmdbId??undefined):Promise.resolve(null);
  const stats=entry?<section className="box-movie-stats" aria-label="선택한 날짜의 박스오피스 기록">
    <div><span>집계 날짜</span><strong>{displayDate(entry.date)}</strong></div>
    <div><span>순위</span><strong>{entry.rank}위</strong></div>
    <div><span>당일 관객</span><strong>{entry.audienceToday.toLocaleString("ko-KR")}명</strong></div>
    <div><span>누적 관객</span><strong>{entry.audienceTotal.toLocaleString("ko-KR")}명</strong></div>
  </section>:null;

  return <main className="site-shell"><SiteHeader active="box-office"/><div className="content-wrap inner-content">
    <Link href={backHref} className="back-link"><ArrowLeft size={16}/> {requestedDate?`${displayDate(requestedDate)} 박스오피스로`:`박스오피스로`}</Link>
    {!movie?<><div className="box-movie-heading"><p className="section-kicker">KOBIS MOVIE · {movieCode}</p><h1>{entry?.title??"영화 정보"}</h1></div>{stats}<div className="empty-panel" role="status"><h2>상세 정보를 표시할 수 없습니다</h2><p>{detail.error??"영화 상세 정보가 제공되지 않습니다."}</p>{entry?<p>위 순위와 관객수는 선택한 날짜의 KOBIS 공식 집계입니다.</p>:null}<Link className="outline-button" href={backHref}>박스오피스로 돌아가기</Link></div></>:<>
      <div className={styles.hero}>
        <div className={styles.posterColumn}>
          <Suspense fallback={<MovieDetailPoster src={null} title={movie.title} pending/>}>
            <BoxOfficePoster title={movie.title} poster={poster}/>
          </Suspense>
        </div>
        <div className={styles.heroCopy}>
          <div className="box-movie-heading">
            <p className="section-kicker">KOBIS MOVIE · {movie.movieCode}</p>
            <h1>{movie.title}</h1>
            {movie.englishTitle?<p className="original-title">{movie.englishTitle}</p>:null}
            <div className="detail-tags">
              {movie.productionYear?<span>{movie.productionYear}년 제작</span>:null}
              {movie.nations.length?<span>{movie.nations.join(" · ")}</span>:null}
              {movie.type?<span>{movie.type}</span>:null}
              {movie.audienceRating?<span>{movie.audienceRating}</span>:null}
            </div>
            {movie.genres.length?<p className="detail-genres">{movie.genres.join(" · ")}</p>:null}
            {movie.directors.length||movie.runtimeMinutes?<p className={styles.summary}>{[movie.directors.length?`감독 ${movie.directors.join(" · ")}`:"",movie.runtimeMinutes?`${movie.runtimeMinutes}분`:""].filter(Boolean).join(" · ")}</p>:null}
          </div>
          {stats??(requestedDate?<p className="inline-alert">선택한 날짜의 순위 기록은 현재 확인할 수 없습니다. 아래 영화 정보는 KOBIS 영화 코드를 기준으로 조회했습니다.</p>:null)}
        </div>
      </div>
      <section className="box-movie-facts" aria-labelledby="box-movie-facts-title">
        <div className="section-head"><div><p className="section-kicker">MOVIE INFORMATION</p><h2 id="box-movie-facts-title">영화 소개</h2></div></div>
        <dl>
          <div><dt>개봉일</dt><dd>{displayDate(movie.releaseDate)}</dd></div>
          <div><dt>장르</dt><dd>{movie.genres.join(" · ")||"정보 없음"}</dd></div>
          <div><dt>감독</dt><dd>{movie.directors.join(" · ")||"정보 없음"}</dd></div>
          <div><dt>출연</dt><dd>{movie.actors.join(" · ")||"정보 없음"}</dd></div>
          <div><dt>상영 시간</dt><dd>{movie.runtimeMinutes?`${movie.runtimeMinutes}분`:"정보 없음"}</dd></div>
          <div><dt>제작 국가</dt><dd>{movie.nations.join(" · ")||"정보 없음"}</dd></div>
          <div><dt>관람 등급</dt><dd>{movie.audienceRating||"정보 없음"}</dd></div>
          {movie.distributors.length?<div><dt>배급</dt><dd>{movie.distributors.join(" · ")}</dd></div>:null}
        </dl>
      </section>
      <div className="method-panel"><h2>정보 출처</h2><p>영화명과 출연진 등은 KOBIS 영화 상세정보 API에서, 순위와 관객수는 선택한 날짜의 KOBIS 일별 박스오피스 API에서 가져왔습니다. 포스터는 같은 작품임을 확인할 수 있는 경우 TMDB에서 보완하며, 줄거리는 KOBIS에서 제공하지 않습니다.</p><p>KOBIS 원본에서 확인할 때는 영화 코드 {movie.movieCode}로 검색해 주세요.</p><div className="box-movie-links"><a className="outline-button" href={officialHref} target="_blank" rel="noopener noreferrer">KOBIS 영화 검색 <ArrowUpRight size={16}/></a><Link className="outline-button" href={`/search?q=${encodeURIComponent(movie.title)}`}>같은 제목으로 영화 검색</Link><NaverMovieSearchButton title={movie.title}/>{linkedTmdbId?<Link className="outline-button" href={`/movie/${linkedTmdbId}`}>검증된 TMDB 영화 정보 보기</Link>:null}</div></div>
      <MovieExtras movieId={linkedTmdbId} title={movie.title} />
      <section className={styles.ratingOverview} aria-labelledby="box-movie-rating-title">
        <div className={styles.ratingCopy}>
          <p className="section-kicker">CINEINDEX 이용자 평가</p>
          <h2 id="box-movie-rating-title">이 영화에 남긴 이용자 평점</h2>
          <p>이 사이트에 남긴 점수입니다. 관객수와는 따로 표시합니다. {linkedTmdbId?"검증된 TMDB 영화 페이지와 평점·후기를 공유합니다.":"TMDB에서 같은 작품임이 검증되면 두 페이지의 평점·후기를 함께 보여줍니다."}</p>
        </div>
        <div className={styles.ratingSummary} aria-label="이 사이트 이용자 평점">
          <span>사이트 평점</span>
          <strong>{dataError||!score?"—":(score.average/2).toFixed(1)} <small>/ 5</small></strong>
          <small>{dataError?"평점을 불러올 수 없음":score?`${score.count}명 평가`:"아직 평가 없음"}</small>
        </div>
        <div className={styles.ratingActions}>
          {!dataError?<><Link href={user?"#my-rating":ratingSignInPath} className="solid-button">{own?"내 평점 수정하기":user?"평점과 후기 남기기":"로그인하고 평가하기"}</Link><FavoriteButton key={`${movieId}:${favorite}`} movieId={movieId} initial={favorite} signedIn={Boolean(user)} signInPath={signInPath(moviePath)}/></>:<Link href={moviePath} className="outline-button">평점 다시 불러오기</Link>}
        </div>
      </section>
      {!dataError?<MovieRecordControls key={`${movieId}:${record.watched}:${record.watchedOn}:${record.hidden}`} movieId={movieId} initialWatched={record.watched} initialWatchedOn={record.watchedOn} initialHidden={record.hidden} signedIn={Boolean(user)} signInPath={signInPath(moviePath)}/>:null}
      <div className={`review-layout ${styles.reviewLayout}`}>
        <section id="my-rating" className={styles.ratingSection}>
          <div className="section-head"><div><p className="section-kicker">내 기록</p><h2>{own?"내 평점 수정하기":"내 평점 남기기"}</h2></div>{own&&!dataError?<DeleteOwnReviewButton id={own.id}/>:null}</div>
          {dataError?<div className="empty-panel"><p>내 평점을 불러온 뒤 다시 이용해 주세요.</p><Link href={moviePath+"#my-rating"} className="outline-button">다시 시도</Link></div>:<ReviewForm key={own?.id??"new"} movieId={movieId} signedIn={Boolean(user)} signInPath={ratingSignInPath} initialRating={own?.rating} initialBody={own?.body} initialSpoiler={own?.spoiler}/>}
        </section>
        <section aria-labelledby="box-movie-reviews-title">
          <div className="section-head"><div><p className="section-kicker">이용자 의견</p><h2 id="box-movie-reviews-title">이용자 후기 <span>{dataError?"—":score?.count??reviews.length}</span></h2></div></div>
          {dataError?<div className="empty-panel"><p>리뷰를 잠시 불러올 수 없습니다.</p></div>:reviews.length?<><div className="review-list">{reviews.map(review=><article className="review-item" key={review.id}><div><strong>{review.displayName}</strong><span><Star size={14} fill="currentColor"/> {(review.rating/2).toFixed(1)} / 5</span></div><ReviewBody body={review.body} spoiler={review.spoiler}/><div className="flex-wrap"><small>{new Date(review.createdAt*1000).toLocaleDateString("ko-KR")}</small>{review.userId!==user?.userId?<ReportReviewButton reviewId={review.id} signedIn={Boolean(user)} signInPath={signInPath(moviePath)}/>:null}</div></article>)}</div>{score&&score.count>reviews.length?<p className={styles.reviewLimit}>최근 리뷰 {reviews.length}개를 표시합니다.</p>:null}</>:<div className="empty-panel"><p>아직 리뷰가 없습니다. 첫 평점과 후기를 남겨 보세요.</p></div>}
        </section>
      </div>
    </>}
  </div></main>;
}
