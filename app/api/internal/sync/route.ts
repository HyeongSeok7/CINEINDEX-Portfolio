import { getCurrentUser } from "@/app/auth-user";
import { isAdmin,startSync,cacheMovies,finishSync,withinWriteLimit } from "@/lib/data";
import { fetchTmdbSyncBatch,tmdbReady } from "@/lib/providers";
import { jsonError } from "@/lib/http";
import { timingSafeEqual } from "node:crypto";

export async function POST(request:Request){
  const provided=request.headers.get("x-cineindex-sync");
  const expected=process.env.SYNC_SECRET;
  const service=Boolean(expected&&provided&&
    Buffer.byteLength(expected)===Buffer.byteLength(provided)&&
    timingSafeEqual(Buffer.from(expected),Buffer.from(provided)));
  if(!service){
    const origin=request.headers.get("origin");
    if(!origin||origin!==new URL(request.url).origin)return jsonError("접근 권한이 없습니다.",403);
    const user=await getCurrentUser();
    if(!user)return jsonError("로그인이 필요합니다.",401);
    try{if(!await isAdmin(user.userId,user.email))return jsonError("관리자 권한이 없습니다.",403);
      if(!await withinWriteLimit(user.userId,"manual-sync",2))return jsonError("갱신 요청이 너무 많습니다.",429);}
    catch{return jsonError("권한을 확인하지 못했습니다.",503);}
  }
  if(!tmdbReady())return jsonError("TMDB API 키가 연결되지 않았습니다.",503);
  let lease:Awaited<ReturnType<typeof startSync>>=null;
  try{
    lease=await startSync("tmdb");
    if(!lease)return Response.json({ok:true,status:"already_ran_today"});
    const movies=await fetchTmdbSyncBatch();
    await cacheMovies(movies);
    await finishSync(lease,movies.length);
    return Response.json({ok:true,status:"completed",count:movies.length});
  }catch(error){
    console.error("movie-sync",error);
    if(lease)try{await finishSync(lease,0,error instanceof Error?error.message:"unknown");}catch{}
    return jsonError("영화 정보 갱신에 실패했습니다. 이전 데이터는 유지됩니다.",503);
  }
}


