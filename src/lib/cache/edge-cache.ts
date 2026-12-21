import { getCloudflareContext } from '@opennextjs/cloudflare';

const CACHE_ORIGIN = 'https://edge-cache.kcarts.internal';

function getDefaultEdgeCache(): Cache | null {
  try {
    const cachesObj = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    return cachesObj?.default ?? null;
  } catch {
    return null;
  }
}

function scheduleBackground(promise: Promise<unknown>) {
  try {
    const cfCtx = getCloudflareContext()?.ctx;
    if (cfCtx && typeof cfCtx.waitUntil === 'function') {
      cfCtx.waitUntil(promise.catch(() => {}));
      return;
    }
  } catch {
    // Ignore outside Cloudflare Workers
  }
  void promise.catch(() => {});
}

/**
 * Caches public read-only data in Cloudflare's free Edge Cache (`caches.default`)
 * so storefront pages respond in <50ms without opening a MongoDB connection on every hit.
 */
export async function withEdgeCache<T>(
  cacheKey: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  if (process.env.VITEST || ttlSeconds <= 0) {
    return fetcher();
  }

  const edgeCache = getDefaultEdgeCache();
  if (!edgeCache) {
    return fetcher();
  }

  const reqUrl = `${CACHE_ORIGIN}/${encodeURIComponent(cacheKey)}`;
  const cacheReq = new Request(reqUrl, { method: 'GET' });

  try {
    const cached = await edgeCache.match(cacheReq);
    if (cached) {
      return (await cached.json()) as T;
    }
  } catch {
    // Fall through to live fetch on cache read error
  }

  const fresh = await fetcher();

  try {
    const body = JSON.stringify(fresh);
    const cacheRes = new Response(body, {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${ttlSeconds}`,
      },
    });
    scheduleBackground(edgeCache.put(cacheReq, cacheRes));
  } catch {
    // Ignore non-serializable or cache write errors
  }

  return fresh;
}

export function purgeEdgeCache(cacheKeys: string[]) {
  if (process.env.VITEST) return;
  const edgeCache = getDefaultEdgeCache();
  if (!edgeCache) return;

  for (const key of cacheKeys) {
    const reqUrl = `${CACHE_ORIGIN}/${encodeURIComponent(key)}`;
    scheduleBackground(edgeCache.delete(new Request(reqUrl, { method: 'GET' })));
  }
}
