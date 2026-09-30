"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle,AlertDialogTrigger } from "@/components/ui/alert-dialog";

export function DeleteReviewButton({id}:{id:string}){
  const [reason,setReason]=useState("");const [message,setMessage]=useState("");const [pending,setPending]=useState(false);const [open,setOpen]=useState(false);const router=useRouter();
  async function remove(){if(!reason.trim())return;setPending(true);setMessage("");
    try{
      const response=await fetch("/api/admin/reviews/"+id,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason:reason.trim()})});
      const data=await response.json() as {error?:string};
      if(!response.ok)throw new Error(data.error||"삭제에 실패했습니다.");
      setOpen(false);router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"삭제에 실패했습니다.");}finally{setPending(false);}
  }
  return <AlertDialog open={open} onOpenChange={setOpen}><AlertDialogTrigger asChild><button className="danger-button" type="button">리뷰 삭제</button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>리뷰를 삭제할까요?</AlertDialogTitle><AlertDialogDescription>모든 이용자에게서 숨겨지고 삭제자·사유가 기록됩니다. 이 작업은 되돌릴 수 없습니다.</AlertDialogDescription></AlertDialogHeader><label htmlFor={"reason-"+id}>삭제 사유</label><Input id={"reason-"+id} value={reason} onChange={event=>setReason(event.target.value)} maxLength={300} placeholder="예: 스팸 또는 운영 정책 위반"/>{message?<p className="form-error" role="alert">{message}</p>:null}<AlertDialogFooter><AlertDialogCancel>취소</AlertDialogCancel><AlertDialogAction onClick={event=>{event.preventDefault();void remove();}} disabled={!reason.trim()||pending}>삭제</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}
