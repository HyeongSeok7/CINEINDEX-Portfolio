import { getCurrentUser } from "@/app/auth-user";
import { isAdmin, removeReview, withinWriteLimit } from "@/lib/data";
import { jsonError, sameOrigin, readJsonRequest } from "@/lib/http";

export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){
  if(!sameOrigin(request))return jsonError("요청 출처를 확인할 수 없습니다.",403);
  const user=await getCurrentUser();if(!user)return jsonError("로그인이 필요합니다.",401);
  try{
    if(!await isAdmin(user.userId,user.email))return jsonError("관리자 권한이 없습니다.",403);
    const {id}=await params;
    if(!id||id.length>80)return jsonError("리뷰 ID가 올바르지 않습니다.",400);
    const parsed=await readJsonRequest(request);if(!parsed.ok)return parsed.response;
    const body=parsed.value;
    const reason=typeof (body as {reason?:unknown})?.reason==="string"?(body as {reason:string}).reason.trim():"";
    if(!reason||reason.length>300)return jsonError("삭제 사유는 1~300자로 입력해 주세요.",400);
    if(!await withinWriteLimit(user.userId,"admin-review-delete",30))return jsonError("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",429);
    const result=await removeReview(id,user.userId,reason,true);
    if(result==="missing")return jsonError("이미 삭제되었거나 없는 리뷰입니다.",404);
    return Response.json({ok:true});
  }catch(error){console.error("admin-review-delete",error);return jsonError("리뷰를 삭제하지 못했습니다.",503);}
}

