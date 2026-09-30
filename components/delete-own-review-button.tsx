"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle,AlertDialogTrigger } from "@/components/ui/alert-dialog";
export function DeleteOwnReviewButton({id}:{id:string}){
  const [message,setMessage]=useState("");const [pending,setPending]=useState(false);const [open,setOpen]=useState(false);const router=useRouter();
  async function remove(){setPending(true);setMessage("");try{
    const response=await fetch("/api/reviews/"+id,{method:"DELETE"});
    const data=await response.json() as {error?:string};
    if(!response.ok)throw new Error(data.error||"삭제에 실패했습니다.");
    setOpen(false);router.refresh();
  }catch(error){setMessage(error instanceof Error?error.message:"삭제에 실패했습니다.");}finally{setPending(false);}}
  return <AlertDialog open={open} onOpenChange={setOpen}><AlertDialogTrigger asChild><button type="button" className="text-button">내 리뷰 삭제</button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>내 리뷰를 삭제할까요?</AlertDialogTitle><AlertDialogDescription>평점과 리뷰가 순위에서 제외됩니다. 나중에 다시 작성할 수 있습니다.</AlertDialogDescription></AlertDialogHeader>{message?<p className="form-error" role="alert">{message}</p>:null}<AlertDialogFooter><AlertDialogCancel>취소</AlertDialogCancel><AlertDialogAction onClick={event=>{event.preventDefault();void remove();}} disabled={pending}>삭제</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}
