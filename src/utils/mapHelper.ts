/**
 * Utility function to normalize CartoCraft map URLs so articles always load
 * the wiki's local integrated maps (/mundo#/map/<id>) instead of external domains.
 */
const LEGACY_MAP_ID_REMAP: Record<string, string> = {
  "map-ym1ypo8": "map-vlndkjx", // Laberinto de Cristal
};

export function getCleanMapUrl(url: string | null | undefined): string {
  if (!url) return "";

  const trimmed = url.trim();
  if (!trimmed) return "";

  // Extract integrated map ID from either local (/mundo#/map/...) or legacy CartoCraft URLs
  const hashMatch = trimmed.match(/#\/map\/([^/?#]+)/);
  if (hashMatch?.[1]) {
    const rawId = decodeURIComponent(hashMatch[1]);
    const resolvedId = LEGACY_MAP_ID_REMAP[rawId] || rawId;
    return `/mundo#/map/${encodeURIComponent(resolvedId)}`;
  }

  // Already a clean local path
  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    return `https://${trimmed}`;
  }

  return trimmed;
}
