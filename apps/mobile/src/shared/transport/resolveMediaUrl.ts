const DEFAULT_API_BASE_URL = "http://localhost:80";
const LOCAL_MEDIA_HOSTS = new Set(["localhost", "127.0.0.1", "minio"]);
const NGINX_MEDIA_PREFIX = "/unihub-media/";

/**
 * Rewrites local development MinIO media URLs (e.g. http://localhost:9000/unihub-media/...)
 * so Android Emulators (10.0.2.2) and physical devices on LAN can load them through
 * the configured API gateway host (Nginx port 80 proxy for /unihub-media/).
 *
 * External HTTPS/CDN URLs and local file:// URIs are returned unchanged.
 */
export function resolveMediaUrl(
  url: string | null | undefined,
  apiBaseUrl: string = process.env.EXPO_PUBLIC_API_BASE_URL ||
    DEFAULT_API_BASE_URL,
): string | undefined {
  if (!url) {
    return undefined;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return undefined;
  }

  let parsedUrl: URL;
  let parsedBase: URL;
  try {
    parsedUrl = new URL(trimmed);
    parsedBase = new URL(apiBaseUrl);
  } catch {
    return trimmed;
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return trimmed;
  }

  if (!LOCAL_MEDIA_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
    return trimmed;
  }

  // Proxy /unihub-media/* via Nginx API gateway so mobile only needs port 80 reachable
  if (parsedUrl.pathname.startsWith(NGINX_MEDIA_PREFIX)) {
    const base = apiBaseUrl.replace(/\/+$/, "");
    return `${base}${parsedUrl.pathname}${parsedUrl.search}`;
  }

  parsedUrl.hostname = parsedBase.hostname;
  return parsedUrl.toString();
}
