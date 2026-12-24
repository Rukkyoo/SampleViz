// Best-effort limit held in memory. Each server instance counts separately, so this slows down casual
// abuse but is not a hard cap: add a Vercel Firewall rate-limit rule on /api/chat for that.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 20;
const MAX_TRACKED_CLIENTS = 5000;

const hits = new Map<string, { count: number; resetAt: number }>();

// Returns 0 when the request is allowed, or the number of seconds to wait when it is not.
export function secondsUntilAllowed(client: string, now = Date.now()): number {
  const entry = hits.get(client);
  if (!entry || entry.resetAt <= now) {
    if (hits.size >= MAX_TRACKED_CLIENTS) {
      for (const [key, value] of hits) if (value.resetAt <= now) hits.delete(key);
      // Still full of active clients: drop the oldest so memory stays bounded.
      if (hits.size >= MAX_TRACKED_CLIENTS) hits.delete(hits.keys().next().value!);
    }
    hits.set(client, { count: 1, resetAt: now + WINDOW_MS });
    return 0;
  }
  if (entry.count >= MAX_REQUESTS) return Math.ceil((entry.resetAt - now) / 1000);
  entry.count += 1;
  return 0;
}

// Vercel sets x-real-ip itself, so callers can't spoof it. In local dev there is no such header.
export function clientFrom(request: Request): string {
  return request.headers.get("x-real-ip") ?? "local";
}
