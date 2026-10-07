import { getCurrentUser } from "@/app/auth-user";
import { getMovie, MovieTemporarilyUnavailableError } from "@/lib/providers";
import { jsonError, sameOrigin, readJsonRequest } from "@/lib/http";
import { cacheReviewedMovie, movieIdentity, saveReview, withinWriteLimit } from "@/lib/data";

export async function POST(request:Request){
  if(!sameOrigin(request))return jsonError("요청 출처를 확인할 수 없습니다.",403);
  const user=await getCurrentUser();
  if(!user)return jsonError("평점을 남기려면 로그인해 주세요.",401);
  const parsed=await readJsonRequest(request);
  if(!parsed.ok)return parsed.response;
  const body=parsed.value;
  if(!body||typeof body!=="object")return jsonError("요청 내용을 확인해 주세요.",400);
  const input=body as Record<string,unknown>;
  const movieId=typeof input.movieId==="string"?input.movieId:"";
  const rating=Number(input.rating);
  const comment=typeof input.body==="string"?input.body.trim():"";
  if(input.spoiler!==undefined&&typeof input.spoiler!=="boolean")return jsonError("스포일러 표시가 올바르지 않습니다.",400);
  if(!movieId||movieId.length>80||!Number.isInteger(rating)||rating<1||rating>10||comment.length>1000)return jsonError("평점은 0.5~5점, 리뷰는 1000자 이내로 입력해 주세요.",400);
  try{
    if(!await withinWriteLimit(user.userId,"review",10))return jsonError("평점 수정 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",429);
    const movie=await getMovie(movieId,{throwOnUnavailable:true});
    if(!movie)return jsonError("해당 영화를 찾을 수 없습니다.",404);
    const displayName="관객 "+user.userId.slice(-6);
    const id=await saveReview(user.userId,displayName,movieId,rating,comment,input.spoiler===true);
    // KOBIS API results cannot be retained. A verified link may instead cache
    // the matching TMDB metadata for community rankings.
    try {
      const identity=await movieIdentity(movieId);
      const cacheMovie=movie.source==="kobis"&&identity.link
        ?await getMovie(identity.canonicalId):movie;
      if(cacheMovie)await cacheReviewedMovie(cacheMovie);
    }
    catch (error) { console.error("review-movie-cache",error); }
    return Response.json({ok:true,id});
  }catch(error){
    if(error instanceof Error&&error.message==="REVIEW_REMOVED")return jsonError("관리자에 의해 삭제된 평점은 다시 등록할 수 없습니다.",403);
    if(error instanceof MovieTemporarilyUnavailableError)return jsonError("영화 정보를 잠시 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.",503);
    console.error("review-save",error);return jsonError("평점을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",503);
  }
}

