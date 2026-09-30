import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export type SiteUser = {
  userId: string;
  displayName: string;
  email: string;
};

export async function getCurrentUser(): Promise<SiteUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  return {
    userId: session.user.id,
    displayName: session.user.name,
    email: session.user.email,
  };
}

export async function requireUser(returnTo: string): Promise<SiteUser> {
  const user = await getCurrentUser();
  if (user) return user;
  redirect(signInPath(returnTo));
}

export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    const url = new URL(value, "https://app.local");
    if (url.origin !== "https://app.local" || url.pathname.startsWith("/api/auth")) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

export function signInPath(returnTo: string): string {
  return `/sign-in?return_to=${encodeURIComponent(safeReturnPath(returnTo))}`;
}
