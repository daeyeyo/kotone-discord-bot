import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const globalForDb = globalThis as typeof globalThis & {
  __kotoneDb?: DatabaseSync;
  __kotoneDbPath?: string;
  __kotoneHasDisplayNameCol?: boolean;
  __kotoneHasDustCol?: boolean;
};

export function resolveDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim() || "../kpop_cards.db";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

export function isWebWritesEnabled(): boolean {
  return process.env.ENABLE_WEB_WRITES?.trim().toLowerCase() === "true";
}

export class SqliteActionError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "SqliteActionError";
    this.status = status;
  }
}

/**
 * Execute a short, WAL-safe IMMEDIATE write transaction against the shared DB.
 * Gated behind `ENABLE_WEB_WRITES=true`.
 */
export function withWritableTransaction<T>(fn: (db: DatabaseSync) => T): T {
  if (!isWebWritesEnabled()) {
    throw new SqliteActionError(
      "Interactive web writes are disabled (ENABLE_WEB_WRITES=false).",
      403
    );
  }

  const dbPath = resolveDatabasePath();
  if (!fs.existsSync(dbPath)) {
    throw new SqliteActionError(
      `Shared SQLite database not found at "${dbPath}".`,
      503
    );
  }

  const db = new DatabaseSync(dbPath, {
    readOnly: false,
    readBigInts: true,
    timeout: 10000,
  });

  try {
    db.exec("PRAGMA busy_timeout = 5000;");
    db.exec("PRAGMA synchronous = NORMAL;");
    db.exec("BEGIN IMMEDIATE;");
    const result = fn(db);
    db.exec("COMMIT;");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK;");
    } catch {
      // Ignore rollback errors if transaction was never started or already rolled back.
    }
    throw err;
  } finally {
    db.close();
  }
}

/**
 * Strictly read-only SQLite connection to the shared bot database.
 * Uses `readBigInts: true` so 64-bit Discord Snowflake IDs never lose precision.
 */
export function getReadOnlyDb(): DatabaseSync {
  const dbPath = resolveDatabasePath();

  if (globalForDb.__kotoneDb && globalForDb.__kotoneDbPath === dbPath) {
    return globalForDb.__kotoneDb;
  }

  if (globalForDb.__kotoneDb && globalForDb.__kotoneDbPath !== dbPath) {
    try {
      globalForDb.__kotoneDb.close();
    } catch {
      // Ignore close errors when switching database paths.
    }
    globalForDb.__kotoneDb = undefined;
    globalForDb.__kotoneDbPath = undefined;
    globalForDb.__kotoneHasDisplayNameCol = undefined;
    globalForDb.__kotoneHasDustCol = undefined;
  }

  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `Shared SQLite database not found at "${dbPath}". Check DATABASE_PATH in .env.local.`
    );
  }

  const db = new DatabaseSync(dbPath, {
    readOnly: true,
    readBigInts: true,
    timeout: 10000,
  });

  globalForDb.__kotoneDb = db;
  globalForDb.__kotoneDbPath = dbPath;

  return db;
}

export function hasUsersDisplayNameColumn(db: DatabaseSync): boolean {
  if (globalForDb.__kotoneHasDisplayNameCol) {
    return true;
  }
  try {
    const columns = db
      .prepare("PRAGMA table_info(users)")
      .all() as Array<{ name: string }>;
    const exists = columns.some((col) => col.name === "display_name");
    if (exists) {
      globalForDb.__kotoneHasDisplayNameCol = true;
    }
    return exists;
  } catch {
    return false;
  }
}

export function hasUsersDustColumn(db: DatabaseSync): boolean {
  if (globalForDb.__kotoneHasDustCol) {
    return true;
  }
  try {
    const columns = db
      .prepare("PRAGMA table_info(users)")
      .all() as Array<{ name: string }>;
    const exists = columns.some((col) => col.name === "dust");
    if (exists) {
      globalForDb.__kotoneHasDustCol = true;
    }
    return exists;
  } catch {
    return false;
  }
}

export function parseSnowflake(value: string | null | undefined): bigint | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\d{15,22}$/.test(trimmed)) {
    return null;
  }
  try {
    return BigInt(trimmed);
  } catch {
    return null;
  }
}

export function toSnowflakeString(
  value: bigint | number | string | null | undefined
): string {
  if (value === null || value === undefined) return "";
  return typeof value === "bigint" ? value.toString() : String(value);
}

export function toInt(value: bigint | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return typeof value === "bigint" ? Number(value) : Number(value);
}
