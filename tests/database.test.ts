import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initializeDatabase } from "../src/db/database.js";

describe("database initialization", () => {
  let directory: string;
  let databasePath: string;
  let database: ReturnType<typeof initializeDatabase>;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "wallet-db-test-"));
    databasePath = join(directory, "nested", "wallet.sqlite");
    database = initializeDatabase(databasePath);
  });

  afterEach(() => {
    if (database?.open) database.close();
    rmSync(directory, { recursive: true, force: true });
  });

  it("creates the accounts table and enables foreign key enforcement", () => {
    const table = database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'accounts'")
      .get();

    expect(table).toBeDefined();
    expect(database.pragma("foreign_keys", { simple: true })).toBe(1);
  });

  it("persists account rows and initializes balance and timestamp defaults", () => {
    database.prepare("INSERT INTO accounts (id) VALUES (?)").run("account-1");
    database.close();

    database = initializeDatabase(databasePath);
    const account = database
      .prepare("SELECT id, balance_paise, created_at FROM accounts WHERE id = ?")
      .get("account-1") as { id: string; balance_paise: number; created_at: string };

    expect(account).toMatchObject({ id: "account-1", balance_paise: 0 });
    expect(account.created_at).toBeTruthy();
  });

  it("enforces the primary key and rejects negative balances", () => {
    const insert = database.prepare("INSERT INTO accounts (id, balance_paise) VALUES (?, ?)");

    insert.run("account-1", 0);
    expect(() => insert.run("account-1", 1)).toThrow();
    expect(() => insert.run("account-2", -1)).toThrow();
  });

  it("rejects null balances", () => {
    expect(() => database.prepare("INSERT INTO accounts (id, balance_paise) VALUES (?, NULL)").run("account-1")).toThrow();
  });
});
