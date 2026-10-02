export function sameOrigin(request:Request){
  const origin=request.headers.get("origin");
  if(!origin)return false;
  const publicUrl=process.env.BETTER_AUTH_URL?.trim()||
    (process.env.RENDER_EXTERNAL_HOSTNAME?.trim()
      ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME.trim()}`
      : request.url);
  try{return new URL(origin).origin===new URL(publicUrl).origin;}catch{return false;}
}
export function jsonError(message:string,status:number){return Response.json({error:message},{status});}

export async function readJsonRequest(request:Request,maxBytes=8192):Promise<{ok:true;value:unknown}|{ok:false;response:Response}> {
  if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return {ok:false,response:jsonError("JSON 형식으로 요청해 주세요.",415)};
  const length=Number(request.headers.get("content-length"));
  if(Number.isFinite(length)&&length>maxBytes)
    return {ok:false,response:jsonError("요청 크기가 너무 큽니다.",413)};
  if(!request.body)return {ok:false,response:jsonError("요청 내용이 없습니다.",400)};
  const reader=request.body.getReader();
  const chunks:Uint8Array[]=[];let size=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>maxBytes){await reader.cancel();return {ok:false,response:jsonError("요청 크기가 너무 큽니다.",413)};}
      chunks.push(value);
    }
    const bytes=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    return {ok:true,value:JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))};
  }catch{return {ok:false,response:jsonError("요청 내용을 확인해 주세요.",400)};}
  finally{reader.releaseLock();}
}
