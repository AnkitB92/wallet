import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initializeDatabase } from "../src/db/database.js";
import { AccountNotFoundError, createAccountService } from "../src/services/account-service.js";

describe("account service", () => {
  let database: ReturnType<typeof initializeDatabase>;
  let accountService: ReturnType<typeof createAccountService>;

  beforeEach(() => {
    database = initializeDatabase(":memory:");
    accountService = createAccountService(database);
  });

  afterEach(() => {
    if (database?.open) database.close();
  });

  it("creates accounts with unique IDs and a zero balance", () => {
    const firstAccount = accountService.createAccount();
    const secondAccount = accountService.createAccount();

    expect(firstAccount.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(secondAccount.id).not.toBe(firstAccount.id);
    expect(firstAccount.balancePaise).toBe(0);
    expect(secondAccount.balancePaise).toBe(0);
    expect(firstAccount.createdAt).toBeTruthy();
  });

  it("retrieves an account by ID with its current balance in paise", () => {
    const created = accountService.createAccount();
    database.prepare("UPDATE accounts SET balance_paise = ? WHERE id = ?").run(725, created.id);

    expect(accountService.getAccountById(created.id)).toEqual({
      ...created,
      balancePaise: 725,
    });
  });

  it("throws a specific error when the account does not exist", () => {
    expect(() => accountService.getAccountById("missing-account")).toThrow(AccountNotFoundError);
    expect(() => accountService.getAccountById("missing-account")).toThrow("Account 'missing-account' was not found.");
  });
});
