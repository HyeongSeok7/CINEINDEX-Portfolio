"use client";
import { useEffect } from "react";
type Context={registerTool:(tool:{name:string;title:string;description:string;inputSchema:object;annotations:{readOnlyHint:boolean;untrustedContentHint:boolean};execute:(input:unknown)=>Promise<object>},options:{signal:AbortSignal})=>void|Promise<void>};
export function WebMcpSearch(){useEffect(()=>{
  const context=(document as Document&{modelContext?:Context}).modelContext;
  if(!context?.registerTool)return;
  const controller=new AbortController();
  void Promise.resolve(context.registerTool({name:"open_movie_search",title:"영화 검색 열기",description:"영화 제목을 검색하고 결과 페이지를 엽니다.",inputSchema:{type:"object",properties:{query:{type:"string",maxLength:100}},required:["query"],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},async execute(input){
    const query=typeof input==="object"&&input!==null&&"query" in input?(input as {query:unknown}).query:null;
    if(typeof query!=="string"||!query.trim()||query.length>100)throw new Error("검색어를 1~100자로 입력해 주세요.");
    const url="/search?q="+encodeURIComponent(query.trim());
    window.location.assign(url);
    return {status:"navigation_started",path:url};
  }},{signal:controller.signal})).catch(()=>{});
  return ()=>controller.abort();
},[]);return null;}
