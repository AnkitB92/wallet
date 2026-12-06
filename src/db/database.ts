import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { INITIAL_SCHEMA } from "./schema.js";

export const DEFAULT_DATABASE_PATH = resolve(process.cwd(), "data", "wallet.sqlite");

/** Opens the persistent database, applies connection settings, and initializes its schema. */
export function initializeDatabase(
  databasePath = process.env.DATABASE_PATH ?? DEFAULT_DATABASE_PATH,
): Database.Database {
  if (databasePath !== ":memory:") {
    mkdirSync(dirname(resolve(databasePath)), { recursive: true });
  }

  const database = new Database(databasePath);
  try {
    database.pragma("foreign_keys = ON");
    database.exec(INITIAL_SCHEMA);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}
