const buckets = new Map<string, { count: number; resetAt: number }>();
const MAX_BUCKETS = 5_000;

function sweepExpired(now: number) {
  for (const [k, v] of buckets.entries()) {
    if (v.resetAt <= now) {
      buckets.delete(k);
    }
  }
}

/**
 * Rate limiter em memória com limpeza periódica de entradas expiradas
 * (evita crescimento ilimitado em servidores Node de longa duração).
 */
export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  if (buckets.size >= MAX_BUCKETS) {
    sweepExpired(now);
  }

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (current.count >= limit) {
    return { allowed: false, remaining: 0 };
  }

  current.count += 1;
  return { allowed: true, remaining: limit - current.count };
}

export function clearRateLimitsForTest() {
  buckets.clear();
}

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "local";
}
