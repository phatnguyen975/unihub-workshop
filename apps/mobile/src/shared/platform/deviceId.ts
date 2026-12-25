import * as Crypto from "expo-crypto";
import { SECURE_STORAGE_KEYS, type SecureStorage } from "./secureStorage";

const MAX_DEVICE_ID_LENGTH = 100;

export async function getOrCreateDeviceId(
  storage: SecureStorage,
  generateUuid: () => string = () => Crypto.randomUUID(),
): Promise<string> {
  const existing = await storage.getItem(SECURE_STORAGE_KEYS.deviceId);
  if (existing && existing.trim().length > 0) {
    return existing.slice(0, MAX_DEVICE_ID_LENGTH);
  }

  const created = `mobile-${generateUuid()}`.slice(0, MAX_DEVICE_ID_LENGTH);
  await storage.setItem(SECURE_STORAGE_KEYS.deviceId, created);
  return created;
}
