import type { DatabaseExecutor, SqliteRunResult } from "@/shared/platform";
import type { NotificationItem } from "../../model/notificationTypes";
import { createNotificationsLocalStore } from "./notificationsLocalStore";

interface StoredNotificationRow {
  id: string;
  owner_user_id: string;
  event_key: string;
  payload_json: string;
  is_read: number;
  read_at: string | null;
  action_url: string | null;
  created_at: string;
  last_synced_at: string;
}

interface StoredMetaRow {
  owner_user_id: string;
  unread_count: number;
  last_synced_at: string;
}

function createInMemoryDb(): DatabaseExecutor {
  let userVersion = 0;
  const rows = new Map<string, StoredNotificationRow>();
  const meta = new Map<string, StoredMetaRow>();

  return {
    async execAsync(source: string) {
      const match = /PRAGMA\s+user_version\s*=\s*(\d+)/i.exec(source);
      if (match) {
        userVersion = Number(match[1]);
      }
    },
    async getFirstAsync<T>(source: string, ...params: unknown[]) {
      if (source.includes("PRAGMA user_version")) {
        return { user_version: userVersion } as T;
      }
      if (source.includes("FROM mobile_notification_meta")) {
        const ownerUserId = String(params[0]);
        return (meta.get(ownerUserId) ?? null) as T;
      }
      return null;
    },
    async getAllAsync<T>(source: string, ...params: unknown[]) {
      if (source.includes("FROM mobile_notifications")) {
        const ownerUserId = String(params[0]);
        const onlyUnread = source.includes("is_read = 0");
        const matched = Array.from(rows.values())
          .filter((r) => r.owner_user_id === ownerUserId)
          .filter((r) => (!onlyUnread ? true : r.is_read === 0))
          .sort((a, b) => {
            const cmp = b.created_at.localeCompare(a.created_at);
            return cmp !== 0 ? cmp : b.id.localeCompare(a.id);
          });
        return matched as T[];
      }
      return [] as T[];
    },
    async runAsync(
      source: string,
      ...params: unknown[]
    ): Promise<SqliteRunResult> {
      if (source.includes("DELETE FROM mobile_notifications")) {
        const ownerUserId = String(params[0]);
        for (const [key, row] of rows.entries()) {
          if (row.owner_user_id === ownerUserId) {
            rows.delete(key);
          }
        }
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (source.includes("INSERT OR REPLACE INTO mobile_notifications")) {
        const row: StoredNotificationRow = {
          id: String(params[0]),
          owner_user_id: String(params[1]),
          event_key: String(params[2]),
          payload_json: String(params[3]),
          is_read: Number(params[4]),
          read_at: params[5] === null ? null : String(params[5]),
          action_url: params[6] === null ? null : String(params[6]),
          created_at: String(params[7]),
          last_synced_at: String(params[8]),
        };
        rows.set(`${row.owner_user_id}:${row.id}`, row);
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (source.includes("INSERT OR REPLACE INTO mobile_notification_meta")) {
        const row: StoredMetaRow = {
          owner_user_id: String(params[0]),
          unread_count: Number(params[1]),
          last_synced_at: String(params[2]),
        };
        meta.set(row.owner_user_id, row);
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (
        source.includes("UPDATE mobile_notifications") &&
        source.includes("AND id = ?")
      ) {
        const readAt = String(params[0]);
        const ownerUserId = String(params[1]);
        const id = String(params[2]);
        const existing = rows.get(`${ownerUserId}:${id}`);
        if (existing) {
          existing.is_read = 1;
          existing.read_at = readAt;
        }
        return { changes: existing ? 1 : 0, lastInsertRowId: 0 };
      }
      if (
        source.includes("UPDATE mobile_notifications") &&
        !source.includes("AND id = ?")
      ) {
        const readAt = String(params[0]);
        const ownerUserId = String(params[1]);
        for (const row of rows.values()) {
          if (row.owner_user_id === ownerUserId && row.is_read === 0) {
            row.is_read = 1;
            row.read_at = readAt;
          }
        }
        return { changes: 1, lastInsertRowId: 0 };
      }
      return { changes: 0, lastInsertRowId: 0 };
    },
    async withTransactionAsync(task: () => Promise<void>) {
      await task();
    },
  };
}

describe("createNotificationsLocalStore", () => {
  const itemA: NotificationItem = {
    id: "e4b1c2d3-1111-4aaa-8bbb-000000000001",
    eventKey: "WORKSHOP_RESCHEDULED",
    payload: { workshopTitle: "Career Sprint 101" },
    isRead: false,
    actionUrl:
      "https://unihub.edu.vn/workshops/8e4b9b3b-9c1a-4a8d-9f6b-3c8b7f9f2c10",
    createdAt: "2026-10-08T10:00:00Z",
  };

  const itemB: NotificationItem = {
    id: "e4b1c2d3-2222-4aaa-8bbb-000000000002",
    eventKey: "USER_STATUS_CHANGED",
    payload: { reason: "Verified" },
    isRead: true,
    readAt: "2026-10-08T09:15:00Z",
    createdAt: "2026-10-08T08:00:00Z",
  };

  it("replaces snapshot, filters all/unread, and isolates strictly by owner_user_id", async () => {
    const db = createInMemoryDb();
    const store = createNotificationsLocalStore(async () => db);

    await store.replaceSnapshot(
      "user-1",
      [itemA, itemB],
      1,
      "2026-10-08T12:00:00Z",
    );

    const allUser1 = await store.listCached("user-1", "all");
    expect(allUser1.items).toHaveLength(2);
    expect(allUser1.unreadCount).toBe(1);
    expect(allUser1.lastSyncedAt).toBe("2026-10-08T12:00:00Z");
    expect(allUser1.items[0]?.id).toBe(itemA.id);
    expect(allUser1.items[0]?.readAt).toBeUndefined();
    expect(allUser1.items[1]?.readAt).toBe("2026-10-08T09:15:00Z");

    const unreadUser1 = await store.listCached("user-1", "unread");
    expect(unreadUser1.items).toHaveLength(1);
    expect(unreadUser1.items[0]?.id).toBe(itemA.id);

    const user2 = await store.listCached("user-2", "all");
    expect(user2.items).toHaveLength(0);
    expect(user2.unreadCount).toBe(0);
    expect(user2.lastSyncedAt).toBeNull();
  });

  it("updates single and bulk read states and persists unread count", async () => {
    const db = createInMemoryDb();
    const store = createNotificationsLocalStore(async () => db);

    await store.replaceSnapshot(
      "user-1",
      [itemA, itemB],
      1,
      "2026-10-08T12:00:00Z",
    );
    await store.markRead("user-1", itemA.id, "2026-10-08T12:05:00Z", 0);

    const afterSingle = await store.listCached("user-1", "unread");
    expect(afterSingle.items).toHaveLength(0);
    expect(afterSingle.unreadCount).toBe(0);

    await store.replaceSnapshot("user-1", [itemA], 1, "2026-10-08T13:00:00Z");
    await store.markAllRead("user-1", "2026-10-08T13:05:00Z");

    const afterAll = await store.listCached("user-1", "all");
    expect(afterAll.items[0]?.isRead).toBe(true);
    expect(afterAll.unreadCount).toBe(0);
  });
});
