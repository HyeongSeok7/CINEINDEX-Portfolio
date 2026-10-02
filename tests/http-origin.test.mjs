import test from "node:test";
import assert from "node:assert/strict";
import { sameOrigin } from "../lib/http.ts";

test("write requests use the configured public origin behind Render", () => {
  const previousBase = process.env.BETTER_AUTH_URL;
  const previousRenderHost = process.env.RENDER_EXTERNAL_HOSTNAME;
  const request = (origin, extraHeaders = {}) => new Request("http://0.0.0.0:10000/api/reviews", {
    headers: { ...(origin ? { origin } : {}), ...extraHeaders },
  });

  try {
    delete process.env.BETTER_AUTH_URL;
    process.env.RENDER_EXTERNAL_HOSTNAME = "cineindex-web.onrender.com";
    assert.equal(sameOrigin(request("https://cineindex-web.onrender.com")), true);
    assert.equal(sameOrigin(request("https://evil.example")), false);
    assert.equal(sameOrigin(request(null)), false);
    assert.equal(sameOrigin(request("https://evil.example", { "x-forwarded-host": "evil.example" })), false);

    process.env.BETTER_AUTH_URL = "https://movies.example/";
    assert.equal(sameOrigin(request("https://movies.example")), true);
    assert.equal(sameOrigin(request("https://cineindex-web.onrender.com")), false);

    delete process.env.BETTER_AUTH_URL;
    delete process.env.RENDER_EXTERNAL_HOSTNAME;
    const local = new Request("http://localhost:3000/api/reviews", { headers: { origin: "http://localhost:3000" } });
    assert.equal(sameOrigin(local), true);
    assert.equal(sameOrigin(request("https://cineindex-web.onrender.com")), false);
  } finally {
    if (previousBase === undefined) delete process.env.BETTER_AUTH_URL;
    else process.env.BETTER_AUTH_URL = previousBase;
    if (previousRenderHost === undefined) delete process.env.RENDER_EXTERNAL_HOSTNAME;
    else process.env.RENDER_EXTERNAL_HOSTNAME = previousRenderHost;
  }
});
