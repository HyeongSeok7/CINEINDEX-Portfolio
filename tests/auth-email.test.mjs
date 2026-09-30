import assert from "node:assert/strict";
import test from "node:test";
import { authEmailReady, sendAuthEmail } from "../lib/auth-email.ts";

test("email registration gate requires both server settings", () => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.EMAIL_FROM;
  try {
    delete process.env.RESEND_API_KEY;
    process.env.EMAIL_FROM = "CINEINDEX <hello@example.com>";
    assert.equal(authEmailReady(), false);
    process.env.RESEND_API_KEY = "test-key";
    assert.equal(authEmailReady(), true);
  } finally {
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = originalFrom;
  }
});

test("auth emails go to Resend and never send a token to a different origin", async () => {
  const originals = {
    key: process.env.RESEND_API_KEY,
    from: process.env.EMAIL_FROM,
    base: process.env.BETTER_AUTH_URL,
    fetch: globalThis.fetch,
  };
  let calls = 0;
  let sent;
  try {
    process.env.RESEND_API_KEY = "test-key";
    process.env.EMAIL_FROM = "CINEINDEX <hello@example.com>";
    process.env.BETTER_AUTH_URL = "https://cineindex.example";
    globalThis.fetch = async (url, options) => {
      calls++;
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(options.headers.Authorization, "Bearer test-key");
      sent = JSON.parse(options.body);
      return new Response(JSON.stringify({ id: "test-id" }), { status: 200 });
    };

    await sendAuthEmail({
      to: "viewer@example.com",
      subject: "CINEINDEX 이메일 인증",
      action: "이메일 인증",
      url: "https://cineindex.example/api/auth/verify-email?token=abc",
    });
    assert.equal(calls, 1);
    assert.deepEqual(sent.to, ["viewer@example.com"]);
    assert.match(sent.text, /token=abc/);

    await assert.rejects(sendAuthEmail({
      to: "viewer@example.com",
      subject: "CINEINDEX 이메일 인증",
      action: "이메일 인증",
      url: "https://attacker.example/steal?token=abc",
    }), /EMAIL_LINK_ORIGIN_MISMATCH/);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originals.fetch;
    for (const [key, value] of [
      ["RESEND_API_KEY", originals.key],
      ["EMAIL_FROM", originals.from],
      ["BETTER_AUTH_URL", originals.base],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
