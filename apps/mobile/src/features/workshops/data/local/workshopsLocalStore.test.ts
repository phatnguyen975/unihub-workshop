import type { DatabaseExecutor, SqliteBindValue } from "@/shared/platform";
import type { AssignedWorkshopSummary } from "../../model/workshopTypes";
import { createWorkshopsLocalStore } from "./workshopsLocalStore";

interface StoredRow {
  id: string;
  owner_user_id: string;
  title: string;
  slug: string;
  description: string | null;
  cover_image_url: string | null;
  location: string;
  starts_at: string;
  ends_at: string;
  timezone: string | null;
  status: string;
  organization_name: string;
  assigned_at: string;
  last_synced_at: string;
}

function createInMemoryWorkshopDb(): DatabaseExecutor {
  const rows = new Map<string, StoredRow>();

  return {
    async execAsync() {
      return undefined;
    },
    async getFirstAsync<T>(sql: string, ...params: SqliteBindValue[]) {
      if (/MAX\(last_synced_at\)/i.test(sql)) {
        const ownerId = String(params[0]);
        let latest: string | null = null;
        for (const row of rows.values()) {
          if (row.owner_user_id === ownerId) {
            if (!latest || row.last_synced_at > latest) {
              latest = row.last_synced_at;
            }
          }
        }
        return { last_synced_at: latest } as T;
      }
      if (/WHERE owner_user_id = \? AND id = \?/i.test(sql)) {
        const key = `${String(params[0])}:${String(params[1])}`;
        return (rows.get(key) ?? null) as T | null;
      }
      return null;
    },
    async getAllAsync<T>(sql: string, ...params: SqliteBindValue[]) {
      if (/WHERE owner_user_id = \?/i.test(sql)) {
        const ownerId = String(params[0]);
        const list = [...rows.values()]
          .filter((row) => row.owner_user_id === ownerId)
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
        return list as T[];
      }
      return [] as T[];
    },
    async runAsync(sql: string, ...params: SqliteBindValue[]) {
      if (
        /DELETE FROM mobile_assigned_workshops WHERE owner_user_id = \? AND id = \?/i.test(
          sql,
        )
      ) {
        const key = `${String(params[0])}:${String(params[1])}`;
        const existed = rows.delete(key);
        return { changes: existed ? 1 : 0, lastInsertRowId: 0 };
      }
      if (
        /DELETE FROM mobile_assigned_workshops WHERE owner_user_id = \?/i.test(
          sql,
        )
      ) {
        const ownerId = String(params[0]);
        let changes = 0;
        for (const [key, row] of rows.entries()) {
          if (row.owner_user_id === ownerId) {
            rows.delete(key);
            changes += 1;
          }
        }
        return { changes, lastInsertRowId: 0 };
      }
      if (/INSERT OR REPLACE INTO mobile_assigned_workshops/i.test(sql)) {
        const [
          id,
          owner_user_id,
          title,
          slug,
          description,
          cover_image_url,
          location,
          starts_at,
          ends_at,
          timezone,
          status,
          organization_name,
          assigned_at,
          last_synced_at,
        ] = params;
        const row: StoredRow = {
          id: String(id),
          owner_user_id: String(owner_user_id),
          title: String(title),
          slug: String(slug),
          description: description === null ? null : String(description),
          cover_image_url:
            cover_image_url === null ? null : String(cover_image_url),
          location: String(location),
          starts_at: String(starts_at),
          ends_at: String(ends_at),
          timezone: timezone === null ? null : String(timezone),
          status: String(status),
          organization_name: String(organization_name),
          assigned_at: String(assigned_at),
          last_synced_at: String(last_synced_at),
        };
        rows.set(`${row.owner_user_id}:${row.id}`, row);
        return { changes: 1, lastInsertRowId: 0 };
      }
      return { changes: 0, lastInsertRowId: 0 };
    },
    async withTransactionAsync(task: () => Promise<void>) {
      await task();
    },
  };
}

const sampleWorkshop: AssignedWorkshopSummary = {
  id: "w-1",
  title: "Offline Workshop",
  slug: "offline-workshop",
  location: "Room B2",
  startsAt: "2026-12-26T02:00:00Z",
  endsAt: "2026-12-26T04:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  status: "PUBLISHED",
  organizationName: "Engineering",
  assignedAt: "2026-12-20T00:00:00Z",
};

describe("createWorkshopsLocalStore", () => {
  it("isolates cached workshops by owner_user_id", async () => {
    const db = createInMemoryWorkshopDb();
    const store = createWorkshopsLocalStore(() => Promise.resolve(db));

    await store.replaceSnapshot(
      "staff-a",
      [sampleWorkshop],
      "2026-12-25T07:00:00Z",
    );

    const staffAList = await store.listCached("staff-a", {
      preset: "all",
      search: "",
    });
    const staffBList = await store.listCached("staff-b", {
      preset: "all",
      search: "",
    });

    expect(staffAList.items).toHaveLength(1);
    expect(staffAList.lastSyncedAt).toBe("2026-12-25T07:00:00Z");
    expect(staffBList.items).toHaveLength(0);
    expect(staffBList.lastSyncedAt).toBeNull();
  });

  it("removes a single revoked workshop on 404 eviction", async () => {
    const db = createInMemoryWorkshopDb();
    const store = createWorkshopsLocalStore(() => Promise.resolve(db));

    await store.replaceSnapshot(
      "staff-a",
      [sampleWorkshop],
      "2026-12-25T07:00:00Z",
    );
    await store.removeWorkshop("staff-a", "w-1");

    const result = await store.getCachedById("staff-a", "w-1");
    expect(result).toBeNull();
  });
});
