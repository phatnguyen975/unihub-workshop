import { describe, expect, it } from "vitest";
import type { Identity } from "../model/access";
import type { UserProfile } from "../model/settings";
import { AccessController } from "./controller";
import type { AccountSettingsService } from "./settingsService";

const identity: Identity = {
  id: "user-1",
  email: "student@university.edu",
  name: "Student One",
  role: "STUDENT",
  organization: null,
  temporary: false,
};

const profile: UserProfile = {
  email: identity.email,
  role: "STUDENT",
  fullName: "Student Updated",
  phoneNumber: null,
  avatarUrl: null,
};

function accessService() {
  return {
    current: () => identity,
    locked: () => false,
    storageFailed: () => false,
    login: async () => identity,
    replace: async () => identity,
    restore: async () => identity,
    logout: async () => {},
    lock: () => {},
    clear: () => {},
    registerStudent: async () => {},
    activateStudent: async () => true,
    resendStudentActivation: async () => true,
    requestPasswordReset: async () => {},
    resetPassword: async () => {},
    resendPasswordReset: async () => {},
  };
}

function settingsService(
  overrides: Partial<AccountSettingsService> = {},
): AccountSettingsService {
  return {
    getProfile: async () => profile,
    updateProfile: async () => profile,
    uploadAvatar: async () => profile,
    changePassword: async () => {},
    listSessions: async () => ({ items: [], hasMore: false, nextCursor: null }),
    revokeSession: async () => ({ revokedCurrent: false }),
    revokeAllOtherSessions: async () => {},
    ...overrides,
  };
}

describe("access controller identity", () => {
  it("refreshes the displayed name from the profile during restore", async () => {
    const controller = new AccessController(
      accessService(),
      () => {},
      settingsService(),
    );

    await controller.restore();

    expect(controller.getSnapshot()).toMatchObject({
      kind: "authenticated",
      identity: { id: identity.id, name: "Student Updated" },
    });
  });

  it("updates the authenticated name after a profile edit", async () => {
    const controller = new AccessController(
      accessService(),
      () => {},
      settingsService(),
    );
    await controller.restore();

    controller.updateIdentityName("Edited Name");

    expect(controller.getSnapshot()).toMatchObject({
      kind: "authenticated",
      identity: { id: identity.id, name: "Edited Name" },
    });
  });

  it("refreshes the avatar from the profile during restore and after upload", async () => {
    const controller = new AccessController(
      accessService(),
      () => {},
      settingsService({
        getProfile: async () => ({
          ...profile,
          avatarUrl: "https://example.test/avatar.png",
        }),
      }),
    );
    await controller.restore();

    expect(controller.getSnapshot()).toMatchObject({
      kind: "authenticated",
      identity: {
        id: identity.id,
        avatarUrl: "https://example.test/avatar.png",
      },
    });

    controller.updateIdentityAvatar("https://example.test/new-avatar.png");

    expect(controller.getSnapshot()).toMatchObject({
      kind: "authenticated",
      identity: {
        id: identity.id,
        avatarUrl: "https://example.test/new-avatar.png",
      },
    });
  });

  it("keeps the restored identity when the profile cannot be loaded", async () => {
    const controller = new AccessController(
      accessService(),
      () => {},
      settingsService({
        getProfile: async () => {
          throw new Error("unavailable");
        },
      }),
    );

    await controller.restore();

    expect(controller.getSnapshot()).toMatchObject({
      kind: "authenticated",
      identity: { id: identity.id, name: identity.name },
    });
  });
});
