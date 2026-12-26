/**
 * Generates an RFC 4122 UUID v4 string without external dependencies.
 */
export function uuidv4() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Produces a deterministic virtual client IP in 10.200.x.y so local Nginx +
 * ClientIpExtractor treat each VU as a distinct client when testing throughput.
 */
export function virtualIp(vu, salt = 0) {
  const n = (vu + salt) % 65025;
  const third = Math.floor(n / 255) % 255;
  const fourth = (n % 254) + 1;
  return `10.200.${third}.${fourth}`;
}

/**
 * Builds standard JSON request headers with optional Bearer token and extra headers.
 */
export function jsonHeaders(token = null, extra = {}) {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Correlation-ID": `k6-${uuidv4().slice(0, 8)}`,
    ...extra,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Safely parses a JSON response body, returning null on invalid JSON.
 */
export function parseJsonSafe(res) {
  try {
    return res.json();
  } catch (_) {
    return null;
  }
}

/**
 * Picks an item from an array deterministically or randomly.
 */
export function pickRandom(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}
