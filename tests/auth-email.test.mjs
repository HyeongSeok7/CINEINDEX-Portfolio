import assert from "node:assert/strict";
import test from "node:test";
import { authEmailReady, sendAuthEmail } from "../lib/auth-email.ts";

test("email registration gate requires both server settings", () => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalBrevo = process.env.BREVO_API_KEY;
  const originalFrom = process.env.EMAIL_FROM;
  try {
    delete process.env.RESEND_API_KEY;
    delete process.env.BREVO_API_KEY;
    process.env.EMAIL_FROM = "CINEINDEX <hello@example.com>";
    assert.equal(authEmailReady(), false);
    process.env.RESEND_API_KEY = "test-key";
    assert.equal(authEmailReady(), true);
    delete process.env.RESEND_API_KEY;
    process.env.BREVO_API_KEY = "test-brevo-key";
    assert.equal(authEmailReady(), true);
    process.env.EMAIL_FROM = "not-an-email";
    assert.equal(authEmailReady(), false);
  } finally {
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalBrevo === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = originalBrevo;
    if (originalFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = originalFrom;
  }
});

test("auth emails go to Resend and never send a token to a different origin", async () => {
  const originals = {
    key: process.env.RESEND_API_KEY,
    brevo: process.env.BREVO_API_KEY,
    from: process.env.EMAIL_FROM,
    base: process.env.BETTER_AUTH_URL,
    fetch: globalThis.fetch,
  };
  let calls = 0;
  let sent;
  try {
    process.env.RESEND_API_KEY = "test-key";
    delete process.env.BREVO_API_KEY;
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
      detail: "변경할 이메일 주소: <viewer2@example.com>",
    });
    assert.equal(calls, 1);
    assert.deepEqual(sent.to, ["viewer@example.com"]);
    assert.match(sent.text, /token=abc/);
    assert.match(sent.text, /변경할 이메일 주소: <viewer2@example.com>/);
    assert.match(sent.html, /변경할 이메일 주소: &lt;viewer2@example.com&gt;/);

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
      ["BREVO_API_KEY", originals.brevo],
      ["EMAIL_FROM", originals.from],
      ["BETTER_AUTH_URL", originals.base],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("auth emails can use Brevo without exposing a verification link to another origin", async () => {
  const originals = {
    resend: process.env.RESEND_API_KEY,
    brevo: process.env.BREVO_API_KEY,
    from: process.env.EMAIL_FROM,
    base: process.env.BETTER_AUTH_URL,
    fetch: globalThis.fetch,
  };
  let calls = 0;
  try {
    delete process.env.RESEND_API_KEY;
    process.env.BREVO_API_KEY = "test-brevo-key";
    process.env.EMAIL_FROM = "CINEINDEX <hello@example.com>";
    process.env.BETTER_AUTH_URL = "https://cineindex.example";
    globalThis.fetch = async (url, options) => {
      calls++;
      assert.equal(url, "https://api.brevo.com/v3/smtp/email");
      assert.equal(options.headers["api-key"], "test-brevo-key");
      const sent = JSON.parse(options.body);
      assert.deepEqual(sent.sender, { email: "hello@example.com", name: "CINEINDEX" });
      assert.deepEqual(sent.to, [{ email: "viewer@example.com" }]);
      assert.match(sent.htmlContent, /token=abc/);
      return new Response(JSON.stringify({ messageId: "test-id" }), { status: 201 });
    };

    await sendAuthEmail({
      to: "viewer@example.com",
      subject: "CINEINDEX 이메일 인증",
      action: "이메일 인증",
      url: "https://cineindex.example/api/auth/verify-email?token=abc",
    });
    assert.equal(calls, 1);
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
      ["RESEND_API_KEY", originals.resend],
      ["BREVO_API_KEY", originals.brevo],
      ["EMAIL_FROM", originals.from],
      ["BETTER_AUTH_URL", originals.base],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("email provider failures reject so the request can show a delivery error", async () => {
  const originals = {
    resend: process.env.RESEND_API_KEY,
    brevo: process.env.BREVO_API_KEY,
    from: process.env.EMAIL_FROM,
    base: process.env.BETTER_AUTH_URL,
    fetch: globalThis.fetch,
  };
  try {
    delete process.env.RESEND_API_KEY;
    process.env.BREVO_API_KEY = "test-brevo-key";
    process.env.EMAIL_FROM = "CINEINDEX <hello@example.com>";
    process.env.BETTER_AUTH_URL = "https://cineindex.example";
    globalThis.fetch = async () => new Response("unavailable", { status: 503 });
    await assert.rejects(sendAuthEmail({
      to: "viewer@example.com",
      subject: "CINEINDEX 이메일 인증",
      action: "이메일 인증",
      url: "https://cineindex.example/api/auth/verify-email?token=abc",
    }), /EMAIL_DELIVERY_HTTP_503/);
  } finally {
    globalThis.fetch = originals.fetch;
    for (const [key, value] of [
      ["RESEND_API_KEY", originals.resend],
      ["BREVO_API_KEY", originals.brevo],
      ["EMAIL_FROM", originals.from],
      ["BETTER_AUTH_URL", originals.base],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
