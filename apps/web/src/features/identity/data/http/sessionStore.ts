import type { Identity } from "../../model/access";

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: Identity;
}

export interface SessionStore {
  read(): StoredSession | null;
  write(payload: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    user: Identity;
  }): void;
  clear(): void;
  locked(): boolean;
  lock(): void;
  storageFailed(): boolean;
  accessToken(): string | null;
  refreshToken(): string | null;
  user(): Identity | null;
}

interface Persisted {
  version: 1;
  session: StoredSession | null;
  lock: boolean;
}

const KEY = "unihub.access.http.v1";

/**
 * Keeps the short-lived browser session for the real adapter.
 *
 * Tokens live in session storage so a reload can restore the session while a
 * closed tab does not leave a long-lived credential on disk. Passwords and
 * one-time codes are never persisted.
 */
export function createSessionStore(
  storage: Pick<
    Storage,
    "getItem" | "setItem" | "removeItem"
  > = globalThis.sessionStorage,
): SessionStore {
  let failed = false;
  let memory: Persisted = { version: 1, session: null, lock: false };

  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? "null") as unknown;
    if (isPersisted(parsed)) memory = parsed;
  } catch {
    failed = true;
  }

  const save = () => {
    try {
      storage.setItem(KEY, JSON.stringify(memory));
      failed = false;
    } catch {
      failed = true;
      try {
        storage.removeItem(KEY);
      } catch {
        /* The in-memory copy remains authoritative. */
      }
    }
  };

  return {
    read: () => memory.session,
    write(payload) {
      memory = {
        version: 1,
        lock: false,
        session: {
          accessToken: payload.accessToken,
          refreshToken: payload.refreshToken,
          expiresAt: Date.now() + payload.expiresIn * 1000,
          user: payload.user,
        },
      };
      save();
    },
    clear() {
      memory = { version: 1, session: null, lock: false };
      save();
    },
    locked: () => memory.lock,
    lock() {
      memory = { ...memory, lock: true };
      save();
    },
    storageFailed: () => failed,
    accessToken: () => memory.session?.accessToken ?? null,
    refreshToken: () => memory.session?.refreshToken ?? null,
    user: () => memory.session?.user ?? null,
  };
}

function isPersisted(value: unknown): value is Persisted {
  if (!isRecord(value) || value.version !== 1) return false;
  if (typeof value.lock !== "boolean") return false;
  if (value.session === null) return true;
  return isStoredSession(value.session);
}

function isStoredSession(value: unknown): value is StoredSession {
  if (!isRecord(value)) return false;
  return (
    typeof value.accessToken === "string" &&
    typeof value.refreshToken === "string" &&
    typeof value.expiresAt === "number" &&
    isRecord(value.user) &&
    typeof value.user.id === "string" &&
    typeof value.user.email === "string"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
