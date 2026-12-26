import * as SecureStore from "expo-secure-store";

export const SECURE_STORAGE_KEYS = {
  accessToken: "unihub.auth.accessToken",
  refreshToken: "unihub.auth.refreshToken",
  cachedUser: "unihub.auth.cachedUser",
  locale: "unihub.pref.locale",
  theme: "unihub.pref.theme",
  deviceId: "unihub.device.id",
} as const;

export type SecureStorageKey =
  (typeof SECURE_STORAGE_KEYS)[keyof typeof SECURE_STORAGE_KEYS];

export interface SecureStorage {
  getItem(key: SecureStorageKey): Promise<string | null>;
  setItem(key: SecureStorageKey, value: string): Promise<void>;
  deleteItem(key: SecureStorageKey): Promise<void>;
}

export const expoSecureStorage: SecureStorage = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  deleteItem: (key) => SecureStore.deleteItemAsync(key),
};
