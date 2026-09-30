"use client";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
export default function ErrorPage({reset}:{error:Error&{digest?:string};reset:()=>void}){return <main className="site-shell"><div className="content-wrap error-wrap"><AlertTriangle size={34}/><p className="section-kicker">TEMPORARILY UNAVAILABLE</p><h1>잠시 연결이 원활하지 않습니다</h1><p>입력한 내용은 그대로 두고 다시 시도해 주세요. 문제가 계속되면 잠시 뒤 방문해 주세요.</p><div><button className="solid-button" onClick={reset}>다시 시도</button><Link href="/" className="outline-button">홈으로</Link></div></div></main>;}
