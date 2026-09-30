import { Skeleton } from "@/components/ui/skeleton";
export default function Loading(){return <div className="content-wrap inner-content" aria-label="영화 정보 불러오는 중"><Skeleton className="h-12 w-56"/><Skeleton className="mt-8 h-40 w-full"/><div className="film-grid mt-8">{[0,1,2,3].map(x=><Skeleton key={x} className="h-60 w-full"/>)}</div></div>;}
