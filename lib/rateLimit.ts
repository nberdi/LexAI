import { LRUCache } from "lru-cache";
import { NextResponse } from "next/server";

interface RateLimitConfig {
  namespace: string;
  limit: number;
  windowMs: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const DEFAULT_CLIENT_ID = "unknown-client";
const RATE_LIMIT_ERROR = "Too many requests. Please try again later.";

const rateLimitCache = new LRUCache<string, RateLimitEntry>({
  max: 5000
});

function getClientId(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  const firstForwardedIp = forwardedFor?.split(",")[0]?.trim();

  return firstForwardedIp || DEFAULT_CLIENT_ID;
}

export function rateLimit(
  request: Request,
  { namespace, limit, windowMs }: RateLimitConfig
): NextResponse<{ error: string }> | null {
  const now = Date.now();
  const clientId = getClientId(request.headers);
  const cacheKey = `${namespace}:${clientId}`;
  const entry = rateLimitCache.get(cacheKey);

  if (!entry || entry.resetAt <= now) {
    rateLimitCache.set(cacheKey, { count: 1, resetAt: now + windowMs }, { ttl: windowMs });
    return null;
  }

  if (entry.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    return NextResponse.json(
      { error: RATE_LIMIT_ERROR },
      {
        status: 429,
        headers: {
          "Retry-After": retryAfterSeconds.toString()
        }
      }
    );
  }

  const remainingTtl = Math.max(1, entry.resetAt - now);
  rateLimitCache.set(cacheKey, { count: entry.count + 1, resetAt: entry.resetAt }, { ttl: remainingTtl });

  return null;
}
