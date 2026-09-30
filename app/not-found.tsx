import Link from "next/link";
import { SearchX } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
export default function NotFound(){return <main className="site-shell"><SiteHeader/><div className="content-wrap error-wrap"><SearchX size={34}/><p className="section-kicker">404 · PAGE NOT FOUND</p><h1>이 장면은 찾을 수 없습니다</h1><p>주소가 바뀌었거나 영화 정보가 없는 것 같습니다. 검색에서 다시 찾아보세요.</p><div><Link href="/search" className="solid-button">영화 검색</Link><Link href="/" className="outline-button">홈으로</Link></div></div></main>;}
