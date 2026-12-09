// Signed tile URLs live 60 minutes (urls_expire_at). Queries that carry them refetch a few minutes
// before they expire; an image that still fails to load asks for a refetch (see TileMosaic onUrlExpired).
const REFRESH_MARGIN_MS = 5 * 60 * 1000;
const MIN_INTERVAL_MS = 60 * 1000;

export function msUntilUrlRefresh(expiresAt: string | undefined): number | false {
  if (!expiresAt) return false;
  return Math.max(MIN_INTERVAL_MS, new Date(expiresAt).getTime() - Date.now() - REFRESH_MARGIN_MS);
}
