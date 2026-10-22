import Link from "next/link";
import type { Movie } from "@/lib/catalog";
import { movieHref } from "@/lib/movie-links";
import { popularityLabel, validTmdbPopularity } from "@/lib/popularity";

const tones=["umber","blue","plum","sand"];
export function MovieCard({movie,index,metric,showPopularity=false}:{movie:Movie;index:number;metric?:string;showPopularity?:boolean}){
  return <Link className="film-card" href={movieHref(movie.id)}>
    <div className={"film-art art-"+tones[index%tones.length]}>
      {movie.image?<img className="film-poster" src={movie.image} alt={movie.title+" 포스터"} loading="lazy"/>:null}
      <span className="film-number">{String(index+1).padStart(2,"0")}</span>
      {!movie.image?<span className="film-art-title">{movie.originalTitle}</span>:null}
    </div>
    <div className="film-meta"><h3>{movie.title}</h3><span>{movie.year||"연도 미상"}{movie.country&&movie.country!=="국가 미확인"?" · "+movie.country:""}</span></div>
    <p>{metric??movie.genres.join(" · ")}</p>
    {showPopularity ? <div className="film-popularity" data-popularity={validTmdbPopularity(movie.externalPopularity)?movie.externalPopularity:undefined}>{popularityLabel(movie.externalPopularity)}</div> : null}
  </Link>;
}
