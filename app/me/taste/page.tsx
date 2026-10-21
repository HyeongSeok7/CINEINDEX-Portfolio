import Link from "next/link";
import { requireUser } from "@/app/auth-user";
import { SiteHeader } from "@/components/site-header";
import { TasteSettingsForm, type TasteMovie } from "@/components/taste-settings-form";
import { userTaste } from "@/lib/taste-data";
import { cachedMoviesByIds } from "@/lib/data";
import { getMovie } from "@/lib/providers";

export const dynamic = "force-dynamic";
export default async function TastePage() {
  const user = await requireUser("/me/taste");
  let preference: Awaited<ReturnType<typeof userTaste>> = null;
  let unavailable = false;
  try { preference = await userTaste(user.userId); } catch { unavailable = true; }
  const movies: TasteMovie[] = [];
  if (preference?.seedMovieIds.length) {
    const byId = new Map<string, TasteMovie>();
    try { for (const movie of await cachedMoviesByIds(preference.seedMovieIds, true)) byId.set(movie.id, movie); } catch { /* Read-only preference IDs remain removable below. */ }
    const missing = preference.seedMovieIds.filter(id => !byId.has(id));
    for (let offset = 0; offset < missing.length; offset += 3) {
      const found = await Promise.allSettled(missing.slice(offset, offset + 3).map(id => getMovie(id)));
      for (const result of found) if (result.status === "fulfilled" && result.value) byId.set(result.value.id, result.value);
    }
    for (const id of preference.seedMovieIds) movies.push(byId.get(id) ?? { id, title: `선택한 영화 ${id.slice(5)}`, year: 0, image: null });
  }
  return <main className="site-shell"><SiteHeader active="me" /><div className="content-wrap inner-content">
    <Link href="/me" className="back-link">← 내 취향으로</Link>
    <div className="page-heading"><p className="section-kicker">YOUR MOVIE TASTE</p><h1>어떤 영화를 좋아하세요?</h1><p>장르나 좋아하는 영화 몇 편만 알려 주세요. 첫 추천을 더 쉽게 시작할 수 있습니다.</p></div>
    {unavailable ? <div className="empty-panel" role="status"><h2>취향 설정을 잠시 불러올 수 없습니다</h2><p>기존 영화 기록은 내 취향에서 계속 이용할 수 있습니다.</p><Link href="/me/taste" className="outline-button">다시 시도</Link></div> : <TasteSettingsForm initialGenres={preference?.genres ?? []} initialMovies={movies} configured={preference?.status === "configured"} />}
  </div></main>;
}
