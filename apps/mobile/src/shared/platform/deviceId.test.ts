import { getOrCreateDeviceId } from "./deviceId";
import { SECURE_STORAGE_KEYS, type SecureStorage } from "./secureStorage";

function createMemoryStorage(initial?: string): SecureStorage {
  const store = new Map<string, string>();
  if (initial !== undefined) {
    store.set(SECURE_STORAGE_KEYS.deviceId, initial);
  }
  return {
    getItem: async (key) => store.get(key) ?? null,
    setItem: async (key, value) => {
      store.set(key, value);
    },
    deleteItem: async (key) => {
      store.delete(key);
    },
  };
}

describe("getOrCreateDeviceId", () => {
  it("returns existing deviceId from storage without regenerating", async () => {
    const storage = createMemoryStorage("mobile-existing-id");
    const generateUuid = jest.fn(() => "new-uuid");

    const id = await getOrCreateDeviceId(storage, generateUuid);
    expect(id).toBe("mobile-existing-id");
    expect(generateUuid).not.toHaveBeenCalled();
  });

  it("creates, persists, and returns mobile-<uuid> when absent", async () => {
    const storage = createMemoryStorage();
    const id = await getOrCreateDeviceId(
      storage,
      () => "11111111-1111-4111-8111-111111111111",
    );

    expect(id).toBe("mobile-11111111-1111-4111-8111-111111111111");
    expect(await storage.getItem(SECURE_STORAGE_KEYS.deviceId)).toBe(id);
  });
});
