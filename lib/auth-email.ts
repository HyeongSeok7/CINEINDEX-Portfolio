type AuthEmail = {
  to: string;
  subject: string;
  action: string;
  url: string;
};

export function authEmailReady(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());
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

export async function sendAuthEmail({ to, subject, action, url }: AuthEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) throw new Error("EMAIL_NOT_CONFIGURED");

  const link = new URL(url);
  if (link.origin !== publicOrigin()) throw new Error("EMAIL_LINK_ORIGIN_MISMATCH");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text: `CINEINDEX ${action}을 완료하려면 다음 링크를 열어 주세요.\n\n${link.href}\n\n이 요청을 하지 않았다면 이 메일을 무시하세요.`,
      html: `<p>CINEINDEX ${escapeHtml(action)}을 완료하려면 아래 링크를 열어 주세요.</p><p><a href="${escapeHtml(link.href)}">${escapeHtml(action)}하기</a></p><p>이 요청을 하지 않았다면 이 메일을 무시하세요.</p>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`EMAIL_DELIVERY_HTTP_${response.status}`);
}
