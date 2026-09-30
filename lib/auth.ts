import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { getPool } from "./pg";
import { authEmailReady, sendAuthEmail } from "./auth-email";

const emailReady = authEmailReady();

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
  emailVerification: emailReady ? {
    sendOnSignUp: true,
    sendOnSignIn: true,
    expiresIn: 3600,
    async sendVerificationEmail({ user, url }) {
      void sendAuthEmail({
        to: user.email,
        subject: "CINEINDEX 이메일 인증",
        action: "이메일 인증",
        url,
      }).catch(error => console.error("verification-email", error instanceof Error ? error.message : "unknown"));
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
      void sendAuthEmail({
        to: user.email,
        subject: "CINEINDEX 비밀번호 재설정",
        action: "비밀번호 재설정",
        url,
      }).catch(error => console.error("reset-email", error instanceof Error ? error.message : "unknown"));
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
