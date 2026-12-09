import { execFileSync, spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Pool } from "pg";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { getMigrations } from "better-auth/db/migration";

const sourceUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
if (!sourceUrl) throw new Error("E2E requires TEST_DATABASE_URL; tests create a separate disposable schema.");
// Each run owns its database AND generated caches. A previous fixture's
// successful metadata must not leak into a later test run through Next's cache.
execFileSync(process.execPath, [fileURLToPath(new URL("./clean-build.mjs", import.meta.url))], { stdio: "inherit", windowsHide: true });
const schema = "cineindex_e2e_" + crypto.randomUUID().replaceAll("-", "");
const target = new URL(sourceUrl);
if (target.hostname.endsWith(".neon.tech")) target.hostname = target.hostname.replace("-pooler.", ".");
target.searchParams.set("options", "-c search_path=" + schema);
const adminPool = new Pool({ connectionString: sourceUrl, max: 1 });
const pool = new Pool({ connectionString: target.href, max: 4 });
const base = "http://localhost:3017";
const secret = "e2e-only-disposable-auth-secret-000000000000";
let server;
const logs = [];
try {
  await adminPool.query(`CREATE SCHEMA "${schema}"`);
  if ((await pool.query("SELECT current_schema() AS schema")).rows[0].schema !== schema) throw new Error("E2E schema isolation failed");
  const auth = betterAuth({ database: pool, baseURL: base, secret, plugins: [admin()], emailAndPassword: { enabled: true }, advanced: { database: { validateSchema: false } } });
  await (await getMigrations(auth.options)).runMigrations();
  await pool.query(await readFile(new URL("../db/pg-schema.sql", import.meta.url), "utf8"));
  for (const name of ["member", "admin", "security-member"]) {
    const result = await auth.api.signUpEmail({ body: { name: `E2E ${name}`, email: `${name}@example.invalid`, password: "E2E-Only-Password-2026!" } });
    await pool.query('UPDATE "user" SET "emailVerified"=true,role=$1 WHERE id=$2', [name === "admin" ? "admin" : "user", result.user.id]);
  }
  await pool.query(`INSERT INTO movie_identity_links (kobis_id, tmdb_id, verified_at, evidence)
    VALUES ('kobis-20259999', 'tmdb-910004', 1, 'Isolated comparison test fixture')`);
  await pool.query(`INSERT INTO reviews (id, movie_id, user_id, display_name, rating, created_at, updated_at)
    SELECT 'comparison-review-fixture', 'kobis-20259999', id, name, 9, 1, 1
    FROM "user" WHERE email='admin@example.invalid'`);
  const fixture = fileURLToPath(new URL("../tests/e2e/upstream-fixture.mjs", import.meta.url));
  const env = { ...process.env, DATABASE_URL: target.href, TEST_DATABASE_URL: target.href, BETTER_AUTH_URL: base, BETTER_AUTH_SECRET: secret,
    CINEINDEX_E2E: "1", TMDB_ACCESS_TOKEN: "e2e-fixture", KOBIS_API_KEY: "e2e-fixture", SYNC_SECRET: "e2e-fixture-sync", EMAIL_FROM: "", BREVO_API_KEY: "", RESEND_API_KEY: "", RENDER_EXTERNAL_HOSTNAME: "", NEXT_TELEMETRY_DISABLED: "1", NODE_OPTIONS: `--import=${pathToFileURL(fixture).href}` };
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--port", "3017"], { env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  for (const stream of [server.stdout, server.stderr]) stream.on("data", chunk => { logs.push(chunk.toString()); if (logs.length > 100) logs.shift(); });
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error("Isolated E2E server exited before startup");
    try { if ((await fetch(base + "/api/live", { signal: AbortSignal.timeout(2000) })).ok) { ready = true; break; } } catch { /* Server still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  if (!ready) throw new Error("Isolated E2E server did not become ready");
  const testProcess = spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], { env: { ...process.env, CINEINDEX_E2E: "1" }, stdio: "inherit", windowsHide: true });
  const exitCode = await new Promise((resolve, reject) => { testProcess.on("error", reject); testProcess.on("exit", resolve); });
  if (exitCode !== 0) {
    // Print diagnostic messages only, never the environment or connection strings.
    console.error(logs.join("").split("\n").filter(line => /Error:|error:|GET \/|POST \//.test(line)).slice(-30).join("\n"));
    process.exitCode = 1;
  }
} finally {
  if (server && server.exitCode === null) { server.kill(); await new Promise(resolve => { server.once("exit", resolve); setTimeout(resolve, 5000); }); }
  await pool.end();
  if (!/^cineindex_e2e_[a-f0-9]{32}$/.test(schema)) throw new Error("Unexpected E2E cleanup target");
  await adminPool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await adminPool.end();
}
