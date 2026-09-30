"use client";
export default function GlobalError({reset}:{error:Error&{digest?:string};reset:()=>void}){return <html lang="ko"><body style={{background:"#0b0d12",color:"#f3f1eb",fontFamily:"sans-serif",padding:"15vh 8vw"}}><h1>화면을 불러올 수 없습니다</h1><p>잠시 후 다시 시도해 주세요.</p><button onClick={reset} style={{padding:"12px 18px",background:"#e8ac63",border:0,borderRadius:6}}>다시 시도</button></body></html>;}
