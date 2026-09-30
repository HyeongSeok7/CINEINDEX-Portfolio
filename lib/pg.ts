import { Pool } from "pg";

declare global {
  // Reuse one pool across Next.js development reloads.
  var cineindexPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL_NOT_CONFIGURED");
  if (!globalThis.cineindexPool) {
    globalThis.cineindexPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalThis.cineindexPool;
}
