"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from "@/components/ui/select";

export function FavoriteButton({movieId,initial,signedIn,signInPath}:{movieId:string;initial:boolean;signedIn:boolean;signInPath:string}){
  const [active,setActive]=useState(initial);const [pending,setPending]=useState(false);const [message,setMessage]=useState("");
  useEffect(()=>{
    if(!signedIn)return;
    type Context={registerTool:(tool:{name:string;title:string;description:string;inputSchema:object;annotations:{readOnlyHint:boolean;untrustedContentHint:boolean};execute:(input:unknown)=>Promise<object>},options:{signal:AbortSignal})=>void|Promise<void>};
    const context=(document as Document&{modelContext?:Context}).modelContext;
    if(!context?.registerTool)return;
    const controller=new AbortController();
    void Promise.resolve(context.registerTool({name:"set_current_movie_favorite",title:"현재 영화 보관함 설정",description:"현재 상세 화면의 영화를 내 보관함에 저장하거나 제거합니다.",inputSchema:{type:"object",properties:{active:{type:"boolean"}},required:["active"],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},async execute(input){
      const desired=typeof input==="object"&&input!==null&&"active" in input?(input as {active:unknown}).active:null;
      if(typeof desired!=="boolean")throw new Error("active는 true 또는 false여야 합니다.");
      const response=await fetch("/api/favorites",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({movieId,active:desired})});
      const data=await response.json() as {error?:string;active?:boolean};
      if(!response.ok)throw new Error(data.error||"보관함을 저장하지 못했습니다.");
      setActive(Boolean(data.active));
      return {movieId,active:Boolean(data.active)};
    }},{signal:controller.signal})).catch(()=>{});
    return ()=>controller.abort();
  },[movieId,signedIn]);
  if(!signedIn)return <a href={signInPath} target="_top" className="outline-button">로그인 후 저장</a>;
  async function toggle(){
    setPending(true);setMessage("");
    try{
      const response=await fetch("/api/favorites",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({movieId,active:!active})});
      const data=await response.json() as {error?:string;active?:boolean};
      if(!response.ok)throw new Error(data.error||"저장에 실패했습니다.");
      setActive(Boolean(data.active));
    }catch(error){setMessage(error instanceof Error?error.message:"저장에 실패했습니다.");}finally{setPending(false);}
  }
  return <div><button type="button" className={"outline-button "+(active?"button-on":"")} onClick={toggle} disabled={pending}><Heart size={17} fill={active?"currentColor":"none"}/>{active?"보관함에 저장됨":"보관함에 저장"}</button>{message?<p className="form-error" role="alert">{message}</p>:null}</div>;
}

export function ReviewForm({movieId,signedIn,signInPath,initialRating,initialBody}:{movieId:string;signedIn:boolean;signInPath:string;initialRating?:number;initialBody?:string}){
  const router=useRouter();const [rating,setRating]=useState(String(initialRating??10));const [body,setBody]=useState(initialBody??"");const [pending,setPending]=useState(false);const [message,setMessage]=useState("");
  if(!signedIn)return <div className="empty-panel"><p>평점과 리뷰를 남기려면 로그인해 주세요.</p><a href={signInPath} target="_top" className="solid-button">로그인</a></div>;
  async function submit(event:React.FormEvent){event.preventDefault();setPending(true);setMessage("");
    try{
      const response=await fetch("/api/reviews",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({movieId,rating:Number(rating),body})});
      const data=await response.json() as {error?:string};
      if(!response.ok)throw new Error(data.error||"저장에 실패했습니다.");
      setMessage("평점이 저장되었습니다.");router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"저장에 실패했습니다.");}finally{setPending(false);}
  }
  return <form onSubmit={submit} className="review-form">
    <div><label htmlFor="rating-select">내 평점</label><Select value={rating} onValueChange={setRating}><SelectTrigger id="rating-select" className="filter-select"><SelectValue/></SelectTrigger><SelectContent>{Array.from({length:10},(_,index)=>10-index).map(value=><SelectItem value={String(value)} key={value}>{(value/2).toFixed(1)}점</SelectItem>)}</SelectContent></Select></div>
    <div><label htmlFor="review-body">짧은 리뷰 (선택)</label><Textarea id="review-body" maxLength={1000} value={body} onChange={event=>setBody(event.target.value)} placeholder="어떤 점이 기억에 남았나요?"/></div>
    <div className="review-form-bottom"><span>{body.length}/1000자</span><button className="solid-button" type="submit" disabled={pending}>{pending?"저장 중":"평점 저장"}</button></div>
    {message?<p role="status" className={message.includes("저장되었습니다")?"form-success":"form-error"}>{message}</p>:null}
  </form>;
}
