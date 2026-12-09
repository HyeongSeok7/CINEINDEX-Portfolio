import Link from "next/link";
import type { Movie } from "@/lib/catalog";
import { movieHref } from "@/lib/movie-links";
import { isComparableMovie } from "@/lib/compare";
import { CompareToggle } from "./movie-comparison";
import { popularityLabel, validTmdbPopularity } from "@/lib/popularity";

const tones=["umber","blue","plum","sand"];
export function MovieCard({movie,index,metric,showPopularity=false,compare=false}:{movie:Movie;index:number;metric?:string;showPopularity?:boolean;compare?:boolean}){
  const hasExternalRating = movie.source === "tmdb" && typeof movie.externalRating === "number"
    && Number.isFinite(movie.externalRating) && movie.externalRating >= 0 && movie.externalRating <= 10
    && Number.isFinite(movie.externalVotes) && (movie.externalVotes ?? 0) > 0;
  const card = <Link className="film-card" href={movieHref(movie.id)}>
    <div className={"film-art art-"+tones[index%tones.length]}>
      {movie.image?<img className="film-poster" src={movie.image} alt="" loading="lazy" decoding="async"/>:null}
      <span className="film-number">{String(index+1).padStart(2,"0")}</span>
      {!movie.image?<span className="film-art-title">{movie.originalTitle}</span>:null}
    </div>
    <div className="film-meta"><h3>{movie.title}</h3><span>{movie.year||"연도 미상"}{movie.country&&movie.country!=="국가 미확인"?" · "+movie.country:""}</span></div>
    <p>{metric??movie.genres.join(" · ")}</p>
    {showPopularity ? <div className="film-metrics">
      <span className="film-popularity" data-popularity={validTmdbPopularity(movie.externalPopularity)?movie.externalPopularity:undefined}>{popularityLabel(movie.externalPopularity)}</span>
      <span className="film-rating" data-rating={hasExternalRating?movie.externalRating:undefined}>
        <span className="film-rating-star" aria-hidden="true">★</span>
        {hasExternalRating ? <>TMDB 평점 <strong>{movie.externalRating!.toFixed(1)}</strong><span className="film-rating-scale">/10</span></> : "TMDB 평점 없음"}
      </span>
    </div> : null}
  </Link>;

  return compare && isComparableMovie(movie.id) ? <div className="film-card-with-actions">
    {card}
    <CompareToggle id={movie.id} title={movie.title} />
  </div> : card;
}
