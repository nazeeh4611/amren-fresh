/**
 * Keeps the Render free-tier instance awake.
 *
 * Render spins a free web service down after ~15 minutes without inbound
 * HTTP traffic, and the next request then waits 30-60s for a cold start -
 * the "login takes forever" problem shop owners and the admin see.
 *
 * While the server is up, this pings its own PUBLIC URL every 10 minutes.
 * The request goes out through Render's edge and back in, so it counts as
 * inbound traffic and the idle timer never fires. Render sets
 * RENDER_EXTERNAL_URL automatically; locally (no such variable) this is a
 * no-op. The GitHub Actions workflow in .github/workflows/keep-awake.yml is
 * the backup that wakes the server if it ever does fall asleep (e.g. after
 * a redeploy or a Render restart).
 */
const INTERVAL_MS = 10 * 60 * 1000;

export function startKeepAlive(): void {
  const baseUrl = process.env.KEEP_ALIVE_URL ?? process.env.RENDER_EXTERNAL_URL;
  if (!baseUrl || process.env.KEEP_ALIVE === "off") return;

  const url = `${baseUrl.replace(/\/+$/, "")}/health`;
  const ping = async () => {
    try {
      await fetch(url, { signal: AbortSignal.timeout(30_000) });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn("[keep-alive] ping failed:", (err as Error).message);
    }
  };

  const timer = setInterval(ping, INTERVAL_MS);
  timer.unref(); // never keep the process alive on its own (tests, shutdown)
  // eslint-disable-next-line no-console
  console.log(`[keep-alive] pinging ${url} every ${INTERVAL_MS / 60000} min`);
}
