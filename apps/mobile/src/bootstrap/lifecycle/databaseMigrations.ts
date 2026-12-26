import {
  getAppDatabase,
  runMigrations,
  type DatabaseExecutor,
  type SqliteMigration,
} from "@/shared/platform";
import {
  attendancePublicKeysMigrationV2,
  attendanceSummaryCacheMigrationV4,
  attendanceSyncQueueMigrationV3,
} from "@/features/attendance/data/local/index";
import { notificationsCacheMigrationV5 } from "@/features/notifications/data/local/index";
import { workshopsMigrationV1 } from "@/features/workshops/data/local/index";

export const appDatabaseMigrations: readonly SqliteMigration[] = [
  workshopsMigrationV1,
  attendancePublicKeysMigrationV2,
  attendanceSyncQueueMigrationV3,
  attendanceSummaryCacheMigrationV4,
  notificationsCacheMigrationV5,
];

let initializedPromise: Promise<DatabaseExecutor> | null = null;

export async function initializeAppDatabase(
  getDb: () => Promise<DatabaseExecutor> = () => getAppDatabase(),
  migrations: readonly SqliteMigration[] = appDatabaseMigrations,
): Promise<DatabaseExecutor> {
  const db = await getDb();
  await runMigrations(db, migrations);
  return db;
}

export function getInitializedAppDatabase(): Promise<DatabaseExecutor> {
  if (!initializedPromise) {
    initializedPromise = initializeAppDatabase().catch((error: unknown) => {
      initializedPromise = null;
      throw error;
    });
  }
  return initializedPromise;
}
