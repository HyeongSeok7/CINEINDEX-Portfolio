type AuthEmail = {
  to: string;
  subject: string;
  action: string;
  url: string;
  detail?: string;
};

type EmailProvider = { kind: "resend" | "brevo"; apiKey: string; from: string };

function parseSender(from: string): { email: string; name: string } {
  const match = /^(.*?)\s*<([^<>]+)>$/.exec(from);
  const email = (match ? match[2] : from).trim();
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
    throw new Error("EMAIL_FROM_INVALID");
  }
  return { email, name: match?.[1].trim() || "CINEINDEX" };
}

function emailProvider(): EmailProvider | null {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from) return null;
  // Retain the existing Resend configuration if both provider keys are present.
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) return { kind: "resend", apiKey: resendKey, from };
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  return brevoKey ? { kind: "brevo", apiKey: brevoKey, from } : null;
}

export function authEmailReady(): boolean {
  const provider = emailProvider();
  if (!provider) return false;
  try {
    parseSender(provider.from);
    return true;
  } catch {
    return false;
  }
}

function publicOrigin(): string {
  const configured = process.env.BETTER_AUTH_URL ??
    (process.env.RENDER_EXTERNAL_HOSTNAME
      ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}`
      : "http://localhost:3000");
  return new URL(configured).origin;
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export async function sendAuthEmail({ to, subject, action, url, detail }: AuthEmail): Promise<void> {
  const provider = emailProvider();
  if (!provider) throw new Error("EMAIL_NOT_CONFIGURED");
  const sender = parseSender(provider.from);
  const link = new URL(url);
  if (link.origin !== publicOrigin()) throw new Error("EMAIL_LINK_ORIGIN_MISMATCH");

  const text = `CINEINDEX ${action}을 완료하려면 다음 링크를 열어 주세요.\n${detail ? `\n${detail}\n` : ""}\n${link.href}\n\n이 요청을 하지 않았다면 이 메일을 무시하세요.`;
  const html = `<p>CINEINDEX ${escapeHtml(action)}을 완료하려면 아래 링크를 열어 주세요.</p>${detail ? `<p>${escapeHtml(detail)}</p>` : ""}<p><a href="${escapeHtml(link.href)}">${escapeHtml(action)}하기</a></p><p>이 요청을 하지 않았다면 이 메일을 무시하세요.</p>`;

  const response = provider.kind === "resend"
    ? await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: provider.from, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(10_000),
    })
    : await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": provider.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ sender, to: [{ email: to }], subject, htmlContent: html }),
      signal: AbortSignal.timeout(10_000),
    });
  if (!response.ok) throw new Error(`EMAIL_DELIVERY_HTTP_${response.status}`);
}
