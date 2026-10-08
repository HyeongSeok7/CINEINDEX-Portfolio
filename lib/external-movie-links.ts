export function naverMovieSearchHref(title: string): string {
  const query = ["영화", title.trim()].filter(Boolean).join(" ");
  const url = new URL("https://search.naver.com/search.naver");
  url.searchParams.set("where", "nexearch");
  url.searchParams.set("query", query);
  return url.href;
}
