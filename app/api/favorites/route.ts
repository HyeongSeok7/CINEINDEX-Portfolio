import { getCurrentUser } from "@/app/auth-user";
import { getMovie, MovieTemporarilyUnavailableError } from "@/lib/providers";
import { cacheReviewedMovie, setFavorite, withinWriteLimit } from "@/lib/data";
import { jsonError, sameOrigin, readJsonRequest } from "@/lib/http";

export async function POST(request:Request){
  if(!sameOrigin(request))return jsonError("요청 출처를 확인할 수 없습니다.",403);
  const user=await getCurrentUser();if(!user)return jsonError("저장하려면 로그인해 주세요.",401);
  const parsed=await readJsonRequest(request);if(!parsed.ok)return parsed.response;
  const input=parsed.value;
  if(!input||typeof input!=="object")return jsonError("요청 내용을 확인해 주세요.",400);
  const body=input as Record<string,unknown>;
  if(typeof body.movieId!=="string"||body.movieId.length>80||typeof body.active!=="boolean")return jsonError("요청 내용을 확인해 주세요.",400);
  try{if(!await withinWriteLimit(user.userId,"favorite",40))return jsonError("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",429);
    const movie=body.active?await getMovie(body.movieId,{throwOnUnavailable:true}):null;
    if(body.active&&!movie)return jsonError("해당 영화를 찾을 수 없습니다.",404);
    await setFavorite(user.userId,body.movieId,body.active);
    if(movie)try{await cacheReviewedMovie(movie);}catch(error){console.error("favorite-movie-cache",error);}
    return Response.json({ok:true,active:body.active});}
  catch(error){if(error instanceof MovieTemporarilyUnavailableError)return jsonError("영화 정보를 잠시 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.",503);
    console.error("favorite-save",error);return jsonError("보관함을 저장하지 못했습니다.",503);}
}

