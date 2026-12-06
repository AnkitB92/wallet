import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initializeDatabase } from "../src/db/database.js";
import { AccountNotFoundError, createAccountService } from "../src/services/account-service.js";
import { createDepositService } from "../src/services/deposit-service.js";

describe("deposit service", () => {
  let database: ReturnType<typeof initializeDatabase>;
  let accountService: ReturnType<typeof createAccountService>;
  let depositService: ReturnType<typeof createDepositService>;

  beforeEach(() => {
    database = initializeDatabase(":memory:");
    accountService = createAccountService(database);
    depositService = createDepositService(database);
  });

  afterEach(() => {
    if (database?.open) database.close();
  });

  it("deposits paise and returns the updated account details", () => {
    const account = accountService.createAccount();

    expect(depositService.depositToAccount(account.id, 2500)).toEqual({
      ...account,
      balancePaise: 2500,
    });
  });

  it("accumulates multiple deposits and returns the current balance", () => {
    const account = accountService.createAccount();

    depositService.depositToAccount(account.id, 125);
    const updated = depositService.depositToAccount(account.id, 375);

    expect(updated).toEqual({ ...account, balancePaise: 500 });
    expect(accountService.getAccountById(account.id).balancePaise).toBe(500);
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid deposit amount %s without changing the balance",
    (amount) => {
      const account = accountService.createAccount();

      expect(() => depositService.depositToAccount(account.id, amount)).toThrow(RangeError);
      expect(accountService.getAccountById(account.id).balancePaise).toBe(0);
    },
  );

  it("rejects deposits to nonexistent accounts with AccountNotFoundError", () => {
    expect(() => depositService.depositToAccount("missing-account", 100)).toThrow(AccountNotFoundError);
  });

  it("rejects a deposit that would make the balance unsafe to return", () => {
    const account = accountService.createAccount();
    depositService.depositToAccount(account.id, Number.MAX_SAFE_INTEGER);

    expect(() => depositService.depositToAccount(account.id, 1)).toThrow(RangeError);
    expect(accountService.getAccountById(account.id).balancePaise).toBe(Number.MAX_SAFE_INTEGER);
  });
});
