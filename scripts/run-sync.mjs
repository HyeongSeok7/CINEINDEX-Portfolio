const hostport = process.env.WEB_HOSTPORT;
const secret = process.env.SYNC_SECRET;
if (!hostport || !secret) throw new Error("WEB_HOSTPORT and SYNC_SECRET are required");

const url = `http://${hostport}/api/internal/sync`;
for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "x-cineindex-sync": secret },
      signal: AbortSignal.timeout(120_000),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(`Sync failed with HTTP ${response.status}`);
    process.stdout.write(`CINEINDEX sync: ${result.status}, count=${result.count ?? 0}\n`);
    process.exit(0);
  } catch (error) {
    if (attempt === 3) throw error;
    await new Promise(resolve => setTimeout(resolve, attempt * 5000));
  }
}
