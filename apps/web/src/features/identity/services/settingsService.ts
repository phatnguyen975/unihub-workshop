import type { Identity } from "../model/access";
import {
  SettingsServiceError,
  type ActiveSession,
  type SessionPage,
  type UserProfile,
} from "../model/settings";

const DEFAULT_SESSIONS: ActiveSession[] = [
  {
    id: "sess-current-01",
    deviceInfo: "Chrome 131 on Windows 11",
    ipAddress: "118.69.42.10",
    createdAt: "2026-12-06T03:15:00Z",
    isCurrentSession: true,
  },
  {
    id: "sess-mobile-02",
    deviceInfo: "UniHub Mobile on Android 15",
    ipAddress: "118.69.42.18",
    createdAt: "2026-12-05T14:20:00Z",
    isCurrentSession: false,
  },
  {
    id: "sess-lab-03",
    deviceInfo: "Firefox 133 on Ubuntu 24.04 (Lab B2)",
    ipAddress: "10.20.14.55",
    createdAt: "2026-12-04T08:05:00Z",
    isCurrentSession: false,
  },
  {
    id: "sess-tablet-04",
    deviceInfo: "Safari on iPadOS 18",
    ipAddress: "171.244.19.82",
    createdAt: "2026-12-02T19:40:00Z",
    isCurrentSession: false,
  },
];

export interface AccountSettingsService {
  getProfile(identity: Identity): Promise<UserProfile>;
  updateProfile(
    identity: Identity,
    patch: { fullName: string; phoneNumber: string | null },
  ): Promise<UserProfile>;
  uploadAvatar(identity: Identity, file: File): Promise<UserProfile>;
  changePassword(
    identity: Identity,
    currentPassword: string,
    newPassword: string,
  ): Promise<void>;
  listSessions(
    identity: Identity,
    limit?: number,
    cursor?: string | null,
  ): Promise<SessionPage>;
  revokeSession(
    identity: Identity,
    sessionId: string,
  ): Promise<{ revokedCurrent: boolean }>;
  revokeAllOtherSessions(identity: Identity): Promise<void>;
}

export class MockAccountSettingsService implements AccountSettingsService {
  private profiles = new Map<string, UserProfile>();
  private sessions = new Map<string, ActiveSession[]>();
  private pageSize = 2;

  private ensureUser(identity: Identity) {
    if (!this.profiles.has(identity.email)) {
      this.profiles.set(identity.email, {
        email: identity.email,
        role: identity.role,
        fullName: identity.name,
        phoneNumber: "+84901234567",
        avatarUrl: null,
      });
    }
    if (!this.sessions.has(identity.email)) {
      this.sessions.set(
        identity.email,
        DEFAULT_SESSIONS.map((s) => ({ ...s })),
      );
    }
  }

  async getProfile(identity: Identity): Promise<UserProfile> {
    this.ensureUser(identity);
    return { ...this.profiles.get(identity.email)! };
  }

  async updateProfile(
    identity: Identity,
    patch: { fullName: string; phoneNumber: string | null },
  ): Promise<UserProfile> {
    this.ensureUser(identity);
    const current = this.profiles.get(identity.email)!;
    const updated: UserProfile = {
      ...current,
      fullName: patch.fullName,
      phoneNumber: patch.phoneNumber,
    };
    this.profiles.set(identity.email, updated);
    return { ...updated };
  }

  async uploadAvatar(identity: Identity, file: File): Promise<UserProfile> {
    this.ensureUser(identity);
    const current = this.profiles.get(identity.email)!;
    const avatarUrl =
      typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : `blob:${identity.email}/${file.name}`;
    const updated: UserProfile = { ...current, avatarUrl };
    this.profiles.set(identity.email, updated);
    return { ...updated };
  }

  async changePassword(
    identity: Identity,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    void identity;
    void newPassword;
    this.ensureUser(identity);
    if (currentPassword === "wrong-password") {
      throw new SettingsServiceError(
        "WRONG_CURRENT_PASSWORD",
        "Current password is incorrect.",
      );
    }
    const list = this.sessions.get(identity.email) ?? [];
    this.sessions.set(
      identity.email,
      list.filter((s) => s.isCurrentSession),
    );
  }

  async listSessions(
    identity: Identity,
    limit?: number,
    cursor?: string | null,
  ): Promise<SessionPage> {
    this.ensureUser(identity);
    const all = this.sessions.get(identity.email) ?? [];
    const count = limit ?? this.pageSize;
    const offset = cursor ? Number.parseInt(cursor, 10) || 0 : 0;
    const items = all.slice(offset, offset + count).map((s) => ({ ...s }));
    const next = offset + items.length;
    const hasMore = next < all.length;
    return { items, hasMore, nextCursor: hasMore ? String(next) : null };
  }

  async revokeSession(
    identity: Identity,
    sessionId: string,
  ): Promise<{ revokedCurrent: boolean }> {
    this.ensureUser(identity);
    const all = this.sessions.get(identity.email) ?? [];
    const target = all.find((s) => s.id === sessionId);
    if (!target) return { revokedCurrent: false };
    this.sessions.set(
      identity.email,
      all.filter((s) => s.id !== sessionId),
    );
    return { revokedCurrent: target.isCurrentSession };
  }

  async revokeAllOtherSessions(identity: Identity): Promise<void> {
    this.ensureUser(identity);
    const all = this.sessions.get(identity.email) ?? [];
    this.sessions.set(
      identity.email,
      all.filter((s) => s.isCurrentSession),
    );
  }
}
