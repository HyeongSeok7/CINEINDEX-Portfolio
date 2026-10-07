import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { AsyncLocalStorage } from "node:async_hooks";
import { getPool } from "./pg";
import { authEmailReady, sendAuthEmail } from "./auth-email";

const emailReady = authEmailReady();

// Better Auth logs and swallows failures from its background email callback.
// The route handler reads this request-local flag and returns an actionable
// error instead of claiming that a verification email was delivered.
export const authEmailDelivery = new AsyncLocalStorage<{ failed: boolean }>();

async function deliverEmail(message: Parameters<typeof sendAuthEmail>[0]) {
  try {
    await sendAuthEmail(message);
  } catch (error) {
    const state = authEmailDelivery.getStore();
    if (state) state.failed = true;
    console.error("auth-email-delivery", error instanceof Error ? error.message : "unknown");
    throw error;
  }
}

export const auth = betterAuth({
  appName: "CINEINDEX",
  baseURL: process.env.BETTER_AUTH_URL ??
    (process.env.RENDER_EXTERNAL_HOSTNAME
      ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}`
      : "http://localhost:3000"),
  secret: process.env.BETTER_AUTH_SECRET,
  database: getPool(),
  advanced: {
    database: { validateSchema: false },
    ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
  },
  user: {
    changeEmail: emailReady ? {
      enabled: true,
      // A verified account must approve the request in its current inbox
      // before Better Auth sends the second verification link to the new one.
      async sendChangeEmailConfirmation({ user, newEmail, url }) {
        await deliverEmail({
          to: user.email,
          subject: "CINEINDEX 이메일 변경 확인",
          action: "이메일 변경 확인",
          url,
          detail: `변경할 이메일 주소: ${newEmail}`,
        });
      },
    } : undefined,
  },
  emailVerification: emailReady ? {
    sendOnSignUp: true,
    sendOnSignIn: true,
    expiresIn: 3600,
    async sendVerificationEmail({ user, url }) {
      await deliverEmail({
        to: user.email,
        subject: "CINEINDEX 이메일 인증",
        action: "이메일 인증",
        url,
      });
    },
  } : undefined,
  emailAndPassword: {
    enabled: true,
    disableSignUp: !emailReady,
    requireEmailVerification: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 3600,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: emailReady ? async ({ user, url }) => {
      await deliverEmail({
        to: user.email,
        subject: "CINEINDEX 비밀번호 재설정",
        action: "비밀번호 재설정",
        url,
      });
    } : undefined,
    customSyntheticUser: ({ coreFields, additionalFields, id }) => ({
      ...coreFields,
      role: "user",
      banned: false,
      banReason: null,
      banExpires: null,
      ...additionalFields,
      id,
    }),
  },
  plugins: [admin()],
});
