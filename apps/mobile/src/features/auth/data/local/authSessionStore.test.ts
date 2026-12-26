import { SECURE_STORAGE_KEYS, type SecureStorage } from "@/shared/platform";
import { createAuthSessionStore } from "./authSessionStore";

function createMemoryStorage(): SecureStorage {
  const map = new Map<string, string>();
  return {
    getItem: async (key) => map.get(key) ?? null,
    setItem: async (key, value) => {
      map.set(key, value);
    },
    deleteItem: async (key) => {
      map.delete(key);
    },
  };
}

describe("createAuthSessionStore", () => {
  it("stores, reads, and clears auth tokens and cachedUser without touching preferences", async () => {
    const storage = createMemoryStorage();
    await storage.setItem(SECURE_STORAGE_KEYS.locale, "vi");
    await storage.setItem(SECURE_STORAGE_KEYS.theme, "dark");

    const store = createAuthSessionStore(storage);
    await store.saveTokens({ accessToken: "at-1", refreshToken: "rt-1" });
    await store.saveCachedUser({
      id: "u-1",
      email: "staff@unihub.edu",
      fullName: "Bob Tran",
      role: "STAFF",
      phoneNumber: "+84912345678",
      avatarUrl: "https://cdn.unihub.edu/avatar.jpg",
      lastLoginAt: "2026-12-26T00:00:00Z",
      organizationId: "org-1",
    });

    expect(await store.getAccessToken()).toBe("at-1");
    expect(await store.getRefreshToken()).toBe("rt-1");
    expect(await store.getCachedUser()).toEqual({
      id: "u-1",
      email: "staff@unihub.edu",
      fullName: "Bob Tran",
      role: "STAFF",
      phoneNumber: "+84912345678",
      avatarUrl: "https://cdn.unihub.edu/avatar.jpg",
      lastLoginAt: "2026-12-26T00:00:00Z",
      organizationId: "org-1",
    });

    await store.clearAuthSession();

    expect(await store.getAccessToken()).toBeNull();
    expect(await store.getRefreshToken()).toBeNull();
    expect(await store.getCachedUser()).toBeNull();
    expect(await storage.getItem(SECURE_STORAGE_KEYS.locale)).toBe("vi");
    expect(await storage.getItem(SECURE_STORAGE_KEYS.theme)).toBe("dark");
  });

  it("returns null for corrupt cachedUser JSON", async () => {
    const storage = createMemoryStorage();
    await storage.setItem(SECURE_STORAGE_KEYS.cachedUser, "{invalid-json");
    const store = createAuthSessionStore(storage);

    expect(await store.getCachedUser()).toBeNull();
  });
});
