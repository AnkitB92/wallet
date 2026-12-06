import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";

export interface Account {
  id: string;
  balancePaise: number;
  createdAt: string;
}

interface AccountRow {
  id: string;
  balance_paise: number;
  created_at: string;
}

export class AccountNotFoundError extends Error {
  constructor(accountId: string) {
    super(`Account '${accountId}' was not found.`);
    this.name = "AccountNotFoundError";
  }
}

export function createAccountService(database: Database.Database) {
  const insertAccount = database.prepare("INSERT INTO accounts (id) VALUES (?)");
  const selectAccount = database.prepare("SELECT id, balance_paise, created_at FROM accounts WHERE id = ?");

  function getAccountById(accountId: string): Account {
    const row = selectAccount.get(accountId) as AccountRow | undefined;
    if (!row) throw new AccountNotFoundError(accountId);

    return {
      id: row.id,
      balancePaise: row.balance_paise,
      createdAt: row.created_at,
    };
  }

  function createAccount(): Account {
    const accountId = randomUUID();
    insertAccount.run(accountId);
    return getAccountById(accountId);
  }

  return { createAccount, getAccountById };
}
