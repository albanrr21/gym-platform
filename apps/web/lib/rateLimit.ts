type Bucket = { windowMs: number; hits: number[] };

const requests = new Map<string, Bucket>();
const SWEEP_THRESHOLD = 10_000;

// Drop buckets whose hits have all expired so per-IP keys don't grow unbounded.
function sweep(now: number) {
  for (const [key, bucket] of requests) {
    const last = bucket.hits[bucket.hits.length - 1] ?? 0;
    if (now - last >= bucket.windowMs) requests.delete(key);
  }
}

// Sliding window: allows `limit` hits per `windowMs` for each key. In-memory, so
// each server instance keeps its own counts (not shared across serverless instances).
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  if (requests.size > SWEEP_THRESHOLD) sweep(now);

  const current = (requests.get(key)?.hits ?? []).filter(
    (t) => now - t < windowMs,
  );
  if (current.length >= limit) return false;
  requests.set(key, { windowMs, hits: [...current, now] });
  return true;
}

// Seconds until the oldest hit in the key's window expires, i.e. when the next
// request will be allowed. Used for the Retry-After header on 429 responses.
export function getRetryAfterSeconds(key: string): number {
  const bucket = requests.get(key);
  const oldest = bucket?.hits[0];
  if (!bucket || oldest === undefined) return 0;
  const msLeft = oldest + bucket.windowMs - Date.now();
  return Math.max(0, Math.ceil(msLeft / 1000));
}

export function getClientIp(headers: Headers): string {
  return (
    (headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  );
}
