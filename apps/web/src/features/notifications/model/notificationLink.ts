import type { NotificationItem } from "./notification";

type Role = "STUDENT" | "STAFF" | "ORGANIZER";

const ALLOWLIST_BY_ROLE: Record<Role, RegExp[]> = {
  STUDENT: [
    /^\/workshops(?:\/[a-z0-9-]+)?$/,
    /^\/tickets(?:\/[a-zA-Z0-9-]+)?$/,
    /^\/payments(?:\/[a-zA-Z0-9-]+)?$/,
    /^\/account\/settings$/,
  ],
  STAFF: [
    /^\/workshops(?:\/[a-z0-9-]+)?$/,
    /^\/staff\/workshops(?:\/[a-zA-Z0-9-]+)?$/,
    /^\/account\/settings$/,
  ],
  ORGANIZER: [
    /^\/workshops(?:\/[a-z0-9-]+)?$/,
    /^\/organizer\/workshops(?:\/[a-zA-Z0-9-]+(?:\/(?:edit|roster|attendance|staff))?)?$/,
    /^\/organizer\/members(?:\/[a-zA-Z0-9-]+)?$/,
    /^\/organizer\/ingestion-reports$/,
    /^\/account\/settings$/,
  ],
};

function extractCandidatePath(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) return null;

  if (trimmed.startsWith("/")) {
    try {
      const parsed = new URL(trimmed, "https://unihub.local");
      return parsed.pathname;
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    const isAllowedHost =
      host === "unihub.edu.vn" ||
      host.endsWith(".unihub.edu.vn") ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      (typeof window !== "undefined" &&
        host === window.location.hostname.toLowerCase());
    if (!isAllowedHost) return null;
    return parsed.pathname;
  } catch {
    return null;
  }
}

export function resolveSafeNotificationRoute(
  item: Pick<NotificationItem, "actionUrl" | "payload">,
  role: Role,
): string | null {
  const rawCandidate =
    typeof item.actionUrl === "string" && item.actionUrl.trim().length > 0
      ? item.actionUrl
      : typeof item.payload?.actionUrl === "string"
        ? item.payload.actionUrl
        : null;

  if (!rawCandidate) return null;
  const rawPath = extractCandidatePath(rawCandidate);
  if (!rawPath) return null;
  const path =
    role === "ORGANIZER" && rawPath === "/admin/import"
      ? "/organizer/ingestion-reports"
      : rawPath;

  const patterns = ALLOWLIST_BY_ROLE[role];
  return patterns.some((pattern) => pattern.test(path)) ? path : null;
}
