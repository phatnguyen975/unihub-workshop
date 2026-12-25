import {
  runMigrations,
  type DatabaseExecutor,
} from "@/shared/platform";
import { normalizeSearchKeyword } from "../../model/workshopFilters";
import type {
  AssignedWorkshopSummary,
  WorkshopFilterState,
  WorkshopStatus,
} from "../../model/workshopTypes";
import { workshopsMigrationV1 } from "./workshopsSchema";

interface WorkshopRow {
  readonly id: string;
  readonly owner_user_id: string;
  readonly title: string;
  readonly slug: string;
  readonly description: string | null;
  readonly cover_image_url: string | null;
  readonly location: string;
  readonly starts_at: string;
  readonly ends_at: string;
  readonly timezone: string | null;
  readonly status: string;
  readonly organization_name: string;
  readonly assigned_at: string;
  readonly last_synced_at: string;
}

export interface CachedWorkshopsResult {
  readonly items: readonly AssignedWorkshopSummary[];
  readonly lastSyncedAt: string | null;
}

export interface WorkshopsLocalStore {
  replaceSnapshot(
    ownerUserId: string,
    items: readonly AssignedWorkshopSummary[],
    syncedAt: string,
  ): Promise<void>;
  upsertWorkshops(
    ownerUserId: string,
    items: readonly AssignedWorkshopSummary[],
    syncedAt: string,
  ): Promise<void>;
  listCached(
    ownerUserId: string,
    filters: WorkshopFilterState,
    now?: Date,
  ): Promise<CachedWorkshopsResult>;
  getCachedById(
    ownerUserId: string,
    workshopId: string,
  ): Promise<AssignedWorkshopSummary | null>;
  removeWorkshop(ownerUserId: string, workshopId: string): Promise<void>;
}

function mapRow(row: WorkshopRow): AssignedWorkshopSummary {
  const status: WorkshopStatus =
    row.status === "COMPLETED" ? "COMPLETED" : "PUBLISHED";
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    location: row.location,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status,
    organizationName: row.organization_name,
    assignedAt: row.assigned_at,
    ...(row.description !== null ? { description: row.description } : {}),
    ...(row.cover_image_url !== null
      ? { coverImageUrl: row.cover_image_url }
      : {}),
    ...(row.timezone !== null ? { timezone: row.timezone } : {}),
  };
}

function matchesFilters(
  item: AssignedWorkshopSummary,
  filters: WorkshopFilterState,
  now: Date,
): boolean {
  const keyword = normalizeSearchKeyword(filters.search)?.toLowerCase();
  if (keyword) {
    const hay = `${item.title} ${item.slug} ${item.location}`.toLowerCase();
    if (!hay.includes(keyword)) {
      return false;
    }
  }

  const startMs = new Date(item.startsAt).getTime();
  const dayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
  ).getTime();
  const dayEnd = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
  ).getTime();

  switch (filters.preset) {
    case "upcoming":
      return item.status === "PUBLISHED" && startMs >= dayStart;
    case "today":
      return (
        item.status === "PUBLISHED" && startMs >= dayStart && startMs <= dayEnd
      );
    case "published":
      return item.status === "PUBLISHED";
    case "completed":
      return item.status === "COMPLETED";
    case "all":
      return true;
  }
}

export function createWorkshopsLocalStore(
  getDb: () => Promise<DatabaseExecutor>,
): WorkshopsLocalStore {
  let migrated = false;

  async function ensureDb(): Promise<DatabaseExecutor> {
    const db = await getDb();
    if (!migrated) {
      await runMigrations(db, [workshopsMigrationV1]);
      migrated = true;
    }
    return db;
  }

  async function insertItem(
    db: DatabaseExecutor,
    ownerUserId: string,
    item: AssignedWorkshopSummary,
    syncedAt: string,
  ): Promise<void> {
    await db.runAsync(
      `INSERT OR REPLACE INTO mobile_assigned_workshops (
        id, owner_user_id, title, slug, description, cover_image_url,
        location, starts_at, ends_at, timezone, status,
        organization_name, assigned_at, last_synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      item.id,
      ownerUserId,
      item.title,
      item.slug,
      item.description ?? null,
      item.coverImageUrl ?? null,
      item.location,
      item.startsAt,
      item.endsAt,
      item.timezone ?? null,
      item.status,
      item.organizationName,
      item.assignedAt,
      syncedAt,
    );
  }

  return {
    async replaceSnapshot(ownerUserId, items, syncedAt) {
      const db = await ensureDb();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          "DELETE FROM mobile_assigned_workshops WHERE owner_user_id = ?",
          ownerUserId,
        );
        for (const item of items) {
          await insertItem(db, ownerUserId, item, syncedAt);
        }
      });
    },

    async upsertWorkshops(ownerUserId, items, syncedAt) {
      const db = await ensureDb();
      await db.withTransactionAsync(async () => {
        for (const item of items) {
          await insertItem(db, ownerUserId, item, syncedAt);
        }
      });
    },

    async listCached(ownerUserId, filters, now = new Date()) {
      const db = await ensureDb();
      const rows = await db.getAllAsync<WorkshopRow>(
        `SELECT * FROM mobile_assigned_workshops
         WHERE owner_user_id = ?
         ORDER BY starts_at ASC, id ASC`,
        ownerUserId,
      );
      const syncRow = await db.getFirstAsync<{
        last_synced_at: string | null;
      }>(
        "SELECT MAX(last_synced_at) AS last_synced_at FROM mobile_assigned_workshops WHERE owner_user_id = ?",
        ownerUserId,
      );
      const mapped = rows
        .map(mapRow)
        .filter((item) => matchesFilters(item, filters, now));

      return {
        items: mapped,
        lastSyncedAt: syncRow?.last_synced_at ?? null,
      };
    },

    async getCachedById(ownerUserId, workshopId) {
      const db = await ensureDb();
      const row = await db.getFirstAsync<WorkshopRow>(
        "SELECT * FROM mobile_assigned_workshops WHERE owner_user_id = ? AND id = ?",
        ownerUserId,
        workshopId,
      );
      return row ? mapRow(row) : null;
    },

    async removeWorkshop(ownerUserId, workshopId) {
      const db = await ensureDb();
      await db.runAsync(
        "DELETE FROM mobile_assigned_workshops WHERE owner_user_id = ? AND id = ?",
        ownerUserId,
        workshopId,
      );
    },
  };
}
