import { getCurrentUser } from "@/app/auth-user";
import { removeReview,withinWriteLimit } from "@/lib/data";
import { jsonError,sameOrigin } from "@/lib/http";
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){
  if(!sameOrigin(request))return jsonError("요청 출처를 확인할 수 없습니다.",403);
  const user=await getCurrentUser();if(!user)return jsonError("로그인이 필요합니다.",401);
  const {id}=await params;if(!id||id.length>80)return jsonError("리뷰 ID가 올바르지 않습니다.",400);
  try{if(!await withinWriteLimit(user.userId,"review-delete",10))return jsonError("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",429);
    const status=await removeReview(id,user.userId,"작성자 삭제",false);
    if(status==="forbidden")return jsonError("다른 사람의 리뷰는 삭제할 수 없습니다.",403);
    if(status==="missing")return jsonError("이미 삭제되었거나 없는 리뷰입니다.",404);
    return Response.json({ok:true});
  }catch(error){console.error("own-review-delete",error);return jsonError("리뷰를 삭제하지 못했습니다.",503);}
}

