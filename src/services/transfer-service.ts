import type Database from "better-sqlite3";
import { AccountNotFoundError, type Account } from "./account-service.js";

interface AccountRow {
  id: string;
  balance_paise: number;
  created_at: string;
}

export interface TransferRequest {
  fromAccountId: string;
  toAccountId: string;
  amountPaise: number;
}

export interface TransferResult {
  fromAccount: Account;
  toAccount: Account;
}

export class InvalidTransferAmountError extends RangeError {
  constructor() {
    super("Transfer amount must be a positive safe integer number of paise.");
    this.name = "InvalidTransferAmountError";
  }
}

export class InvalidTransferError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidTransferError";
  }
}

export class InsufficientFundsError extends Error {
  constructor(accountId: string) {
    super(`Account '${accountId}' has insufficient funds for this transfer.`);
    this.name = "InsufficientFundsError";
  }
}

export class RecipientBalanceOverflowError extends RangeError {
  constructor(accountId: string) {
    super(`Transfer would exceed the maximum safe integer balance for account '${accountId}'.`);
    this.name = "RecipientBalanceOverflowError";
  }
}

const MAX_SAFE_BALANCE = Number.MAX_SAFE_INTEGER;

function toAccount(row: AccountRow): Account {
  return {
    id: row.id,
    balancePaise: row.balance_paise,
    createdAt: row.created_at,
  };
}

export function createTransferService(database: Database.Database) {
  const findAccount = database.prepare("SELECT id, balance_paise, created_at FROM accounts WHERE id = ?");
  const debitAccount = database.prepare(`
    UPDATE accounts
    SET balance_paise = balance_paise - ?
    WHERE id = ? AND balance_paise >= ?
  `);
  const creditAccount = database.prepare(`
    UPDATE accounts
    SET balance_paise = balance_paise + ?
    WHERE id = ? AND balance_paise <= ?
  `);

  const runTransfer = database.transaction((request: TransferRequest): TransferResult => {
    const { fromAccountId, toAccountId, amountPaise } = request;
    const sender = findAccount.get(fromAccountId);
    if (!sender) throw new AccountNotFoundError(fromAccountId);

    const recipient = findAccount.get(toAccountId);
    if (!recipient) throw new AccountNotFoundError(toAccountId);

    const debitResult = debitAccount.run(amountPaise, fromAccountId, amountPaise);
    if (debitResult.changes === 0) throw new InsufficientFundsError(fromAccountId);

    const creditResult = creditAccount.run(amountPaise, toAccountId, MAX_SAFE_BALANCE - amountPaise);
    if (creditResult.changes === 0) throw new RecipientBalanceOverflowError(toAccountId);

    return {
      fromAccount: toAccount(findAccount.get(fromAccountId) as AccountRow),
      toAccount: toAccount(findAccount.get(toAccountId) as AccountRow),
    };
  });

  function transfer(request: TransferRequest): TransferResult {
    if (typeof request.fromAccountId !== "string" || request.fromAccountId.trim().length === 0) {
      throw new InvalidTransferError("fromAccountId must be a non-empty string.");
    }
    if (typeof request.toAccountId !== "string" || request.toAccountId.trim().length === 0) {
      throw new InvalidTransferError("toAccountId must be a non-empty string.");
    }
    if (!Number.isSafeInteger(request.amountPaise) || request.amountPaise <= 0) {
      throw new InvalidTransferAmountError();
    }
    if (request.fromAccountId === request.toAccountId) {
      throw new InvalidTransferError("An account cannot transfer money to itself.");
    }

    return runTransfer.immediate(request);
  }

  return { transfer };
}
