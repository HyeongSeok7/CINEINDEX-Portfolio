export function naverMovieSearchHref(title: string, year?: string | number): string {
  const productionYear = String(year ?? "").trim();
  const query = ["영화", title.trim(), /^\d{4}$/.test(productionYear) && Number(productionYear) > 0 ? productionYear : ""]
    .filter(Boolean).join(" ");
  const url = new URL("https://search.naver.com/search.naver");
  url.searchParams.set("where", "nexearch");
  url.searchParams.set("query", query);
  return url.href;
}
