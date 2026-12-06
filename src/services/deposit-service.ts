import type Database from "better-sqlite3";
import { AccountNotFoundError, type Account } from "./account-service.js";

interface AccountRow {
  id: string;
  balance_paise: number;
  created_at: string;
}

const MAX_SAFE_BALANCE = Number.MAX_SAFE_INTEGER;

export function createDepositService(database: Database.Database) {
  const depositIntoAccount = database.prepare(`
    UPDATE accounts
    SET balance_paise = balance_paise + ?
    WHERE id = ? AND balance_paise <= ?
  `);
  const findAccount = database.prepare("SELECT id, balance_paise, created_at FROM accounts WHERE id = ?");

  const deposit = database.transaction((accountId: string, amountPaise: number): Account => {
    const result = depositIntoAccount.run(amountPaise, accountId, MAX_SAFE_BALANCE - amountPaise);

    if (result.changes === 0) {
      const existingAccount = findAccount.get(accountId);
      if (!existingAccount) throw new AccountNotFoundError(accountId);
      throw new RangeError("Deposit would exceed the maximum safe integer balance.");
    }

    const row = findAccount.get(accountId) as AccountRow;
    return {
      id: row.id,
      balancePaise: row.balance_paise,
      createdAt: row.created_at,
    };
  });

  function depositToAccount(accountId: string, amountPaise: number): Account {
    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      throw new RangeError("Deposit amount must be a positive safe integer number of paise.");
    }

    return deposit(accountId, amountPaise);
  }

  return { depositToAccount };
}
