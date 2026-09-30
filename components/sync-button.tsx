"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function SyncButton(){const [pending,setPending]=useState(false);const [message,setMessage]=useState("");const router=useRouter();
  async function run(){setPending(true);setMessage("");try{
    const response=await fetch("/api/internal/sync",{method:"POST"});
    const data=await response.json() as {error?:string;status?:string;count?:number};
    if(!response.ok)throw new Error(data.error||"갱신 실패");
    setMessage(data.status==="already_ran_today"?"오늘 이미 갱신했습니다.":data.count+"편 갱신 완료");router.refresh();
  }catch(error){setMessage(error instanceof Error?error.message:"갱신 실패");}finally{setPending(false);}}
  return <div><button type="button" className="outline-button" onClick={run} disabled={pending}>{pending?"갱신 중":"지금 갱신"}</button>{message?<p role="status" className="sync-message">{message}</p>:null}</div>;
}
