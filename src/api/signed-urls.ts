// Signed tile URLs live 60 minutes (urls_expire_at). Queries that carry them refetch a few minutes
// before they expire; an image that still fails to load asks for a refetch (see TileMosaic onUrlExpired).
const REFRESH_MARGIN_MS = 5 * 60 * 1000;
const MIN_INTERVAL_MS = 60 * 1000;

export function msUntilUrlRefresh(expiresAt: string | undefined): number | false {
  if (!expiresAt) return false;
  return Math.max(MIN_INTERVAL_MS, new Date(expiresAt).getTime() - Date.now() - REFRESH_MARGIN_MS);
}

/**
 * Image cache key of a signed URL: the object path without the token. Paths carry the slicing version
 * (tiles/{section}/v{n}/…), so a re-sliced painting gets new keys while a refreshed token keeps the cache.
 */
export function imageCacheKey(url: string): string {
  const path = url.split("?")[0] ?? url;
  const marker = "/object/sign/";
  const at = path.indexOf(marker);
  return at >= 0 ? path.slice(at + marker.length) : path;
}
