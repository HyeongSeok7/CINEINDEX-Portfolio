import type { Metadata } from "next";
import "./globals.css";
import { SiteFooter } from "@/components/site-footer";
import { WebMcpSearch } from "@/components/webmcp-search";

export const metadata: Metadata = {
  title: "CINEINDEX | 영화 발견과 추천",
  description: "영화를 검색하고, 평가하고, 취향에 맞는 작품을 발견하세요.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased"><WebMcpSearch/>{children}<SiteFooter/></body>
    </html>
  );
}
