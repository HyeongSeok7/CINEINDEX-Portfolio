import { redirect } from "next/navigation";
import { legacyTonightSearchHref } from "@/lib/tonight";

export default async function TonightPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  redirect(legacyTonightSearchHref(await searchParams));
}
