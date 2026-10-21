import type { Movie } from "./catalog";
import { rankingGenreNames } from "./ranking-genres";
export type ReviewStat={movieId:string;count:number;average:number;score:number};
export type RankingInputReview={movieId:string;rating:number};
export type RankedMovie={movie:Movie;stats:ReviewStat|null;personalScore:number;reason:string};
export type ExternalRankedMovie={movie:Movie;score:number;votes:number};
export function bayesianScore(average:number,count:number,prior=3.5,weight=5){
  if(!Number.isFinite(average)||!Number.isFinite(count)||count<0)throw new Error("INVALID_RATING_INPUT");
  return (count*average+weight*prior)/(count+weight);
}
export function rankExternalMovies(movies:Movie[],limit=10):ExternalRankedMovie[]{
  const unique=new Map(movies.map(movie=>[movie.id,movie]));
  return [...unique.values()].filter(movie=>movie.source==="tmdb"&&Number.isFinite(movie.externalRating)&&Number.isFinite(movie.externalVotes)&&
    (movie.externalRating??0)>0&&(movie.externalRating??0)<=10&&(movie.externalVotes??0)>=20)
    .map(movie=>({movie,score:bayesianScore(movie.externalRating!,movie.externalVotes!,6.5,200),votes:movie.externalVotes!}))
    .sort((a,b)=>b.score-a.score||b.votes-a.votes||a.movie.title.localeCompare(b.movie.title,"ko"))
    .slice(0,limit);
}
export function rankMovies(movies:Movie[],stats:Map<string,ReviewStat>,favoriteIds:string[]=[],ownReviews:RankingInputReview[]=[],useExternal=false,explicitGenres:readonly string[]=[]):RankedMovie[]{
  const liked=new Map<string,number>();
  const explicit = new Set(explicitGenres.flatMap(genre => rankingGenreNames(genre)));
  for (const genre of explicit) liked.set(genre, 2);
  for(const review of ownReviews){
    const movie=movies.find(item=>item.id===review.movieId);
    if(movie&&review.rating>=7)for(const genre of movie.genres)liked.set(genre,(liked.get(genre)||0)+1);
  }
  for(const id of favoriteIds){
    const movie=movies.find(item=>item.id===id);
    if(movie)for(const genre of movie.genres)liked.set(genre,(liked.get(genre)||0)+1);
  }
  return movies.map(movie=>{
    const stat=stats.get(movie.id)??null;
    const match=movie.genres.reduce((sum,genre)=>sum+Math.min(2,liked.get(genre)||0),0);
    const external=useExternal&&movie.source==="tmdb"&&Number.isFinite(movie.externalRating)&&Number.isFinite(movie.externalVotes)&&
      (movie.externalRating??0)>0&&(movie.externalVotes??0)>=20?bayesianScore(movie.externalRating!,movie.externalVotes!,6.5,200)/2:null;
    const personalScore=(stat?.score??external??3.5)+Math.min(.8,match*.18);
    const explicitMatch=movie.genres.filter(genre=>explicit.has(genre));
    const reason=explicitMatch.length?"설정한 "+explicitMatch.slice(0,2).join(" · ")+" 선호 반영":match>0?movie.genres.filter(genre=>liked.has(genre)).slice(0,2).join(" · ")+" 선호 반영":stat?"사이트 평점 반영":external!==null?"TMDB 평점 반영":"평가 데이터 수집 중";
    return {movie,stats:stat,personalScore,reason};
  }).sort((a,b)=>b.personalScore-a.personalScore||a.movie.title.localeCompare(b.movie.title,"ko"));
}

// Personal selection uses a wider bounded candidate pool than the community
// ranking. A small overlap penalty introduces variety without changing the
// published rating order or outweighing a large difference in score.
export function selectPersonalRecommendations(
  movies:Movie[],stats:Map<string,ReviewStat>,favoriteIds:string[],ownReviews:RankingInputReview[],limit=6,excludedIds:string[]=[],explicitGenres:readonly string[]=[],
):RankedMovie[]{
  if(limit<=0)return [];
  const seen=new Set([...favoriteIds,...ownReviews.map(review=>review.movieId),...excludedIds]);
  const candidates=rankMovies(movies,stats,favoriteIds,ownReviews,true,explicitGenres)
    .filter(item=>!seen.has(item.movie.id))
    .filter(item=>item.stats||(item.movie.source==="tmdb"&&(item.movie.externalVotes??0)>=20));
  const selected:RankedMovie[]=[];
  const selectedGenreCounts=new Map<string,number>();
  while(selected.length<limit&&candidates.length){
    let bestIndex=0;let bestValue=-Infinity;
    for(let index=0;index<candidates.length;index++){
      const item=candidates[index];
      const overlap=item.movie.genres.reduce((sum,genre)=>sum+(selectedGenreCounts.get(genre)??0),0);
      const value=item.personalScore-Math.min(.48,overlap*.12);
      if(value>bestValue){bestValue=value;bestIndex=index;}
    }
    const [choice]=candidates.splice(bestIndex,1);
    selected.push(choice);
    for(const genre of choice.movie.genres)selectedGenreCounts.set(genre,(selectedGenreCounts.get(genre)??0)+1);
  }
  return selected;
}
