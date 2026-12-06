import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { initializeDatabase } from "../src/db/database.js";

describe("wallet HTTP API", () => {
  let database: ReturnType<typeof initializeDatabase>;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    database = initializeDatabase(":memory:");
    app = createApp(database);
  });

  afterEach(() => {
    if (database?.open) database.close();
  });

  async function createAccount(): Promise<{ id: string; balance: number }> {
    const response = await request(app).post("/accounts").expect(201);
    return response.body;
  }

  async function getBalance(accountId: string): Promise<number> {
    const response = await request(app).get(`/accounts/${accountId}/balance`).expect(200);
    return response.body.balance;
  }

  async function expectError(response: request.Response, status: number, code: string) {
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({
      error: { code, message: expect.any(String) },
    });
    expect(Object.keys(response.body.error).sort()).toEqual(["code", "message"]);
  }

  it("returns informational API details from the root endpoint", async () => {
    const response = await request(app).get("/").expect(200);

    expect(response.body).toEqual({
      name: "SafeAI Wallet API",
      status: "running",
      version: "1.0.0",
      message: "Welcome to the SafeAI Wallet API.",
      endpoints: {
        createAccount: "POST /accounts",
        getBalance: "GET /accounts/:accountId/balance",
        deposit: "POST /accounts/:accountId/deposits",
        transfer: "POST /transfers",
      },
    });
  });

  it("creates an account and retrieves its zero balance", async () => {
    const account = await createAccount();

    expect(account).toMatchObject({ id: expect.any(String), balance: 0 });
    expect(Object.keys(account).sort()).toEqual(["balance", "id"]);
    const response = await request(app).get(`/accounts/${account.id}/balance`).expect(200);
    expect(response.body).toEqual({ accountId: account.id, balance: 0 });
  });

  it("deposits paise and returns the updated balance", async () => {
    const account = await createAccount();

    const response = await request(app)
      .post(`/accounts/${account.id}/deposits`)
      .send({ amount: 2500 })
      .expect(200);

    expect(response.body).toEqual({ accountId: account.id, balance: 2500 });
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid deposit amount %s and leaves the balance unchanged",
    async (amount) => {
      const account = await createAccount();
      const response = await request(app)
        .post(`/accounts/${account.id}/deposits`)
        .send({ amount });

      await expectError(response, 400, "INVALID_INPUT");
      expect(await getBalance(account.id)).toBe(0);
    },
  );

  it("returns 404 when depositing into or retrieving a missing account", async () => {
    const depositResponse = await request(app)
      .post("/accounts/missing/deposits")
      .send({ amount: 100 });
    await expectError(depositResponse, 404, "ACCOUNT_NOT_FOUND");

    const balanceResponse = await request(app).get("/accounts/missing/balance");
    await expectError(balanceResponse, 404, "ACCOUNT_NOT_FOUND");
  });

  it("transfers between accounts and returns both updated balances", async () => {
    const sender = await createAccount();
    const recipient = await createAccount();
    await request(app).post(`/accounts/${sender.id}/deposits`).send({ amount: 1000 }).expect(200);

    const response = await request(app).post("/transfers").send({
      fromAccountId: sender.id,
      toAccountId: recipient.id,
      amount: 400,
    }).expect(200);

    expect(response.body).toEqual({
      fromAccountId: sender.id,
      fromBalance: 600,
      toAccountId: recipient.id,
      toBalance: 400,
    });
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid transfer amount %s and leaves both balances unchanged",
    async (amount) => {
      const sender = await createAccount();
      const recipient = await createAccount();
      await request(app).post(`/accounts/${sender.id}/deposits`).send({ amount: 1000 }).expect(200);

      const response = await request(app).post("/transfers").send({
        fromAccountId: sender.id,
        toAccountId: recipient.id,
        amount,
      });

      await expectError(response, 400, "INVALID_INPUT");
      expect(await getBalance(sender.id)).toBe(1000);
      expect(await getBalance(recipient.id)).toBe(0);
    },
  );

  it("returns 404 for missing transfer accounts without changing the existing account", async () => {
    const account = await createAccount();
    await request(app).post(`/accounts/${account.id}/deposits`).send({ amount: 300 }).expect(200);

    const missingSender = await request(app).post("/transfers").send({
      fromAccountId: "missing-sender",
      toAccountId: account.id,
      amount: 100,
    });
    await expectError(missingSender, 404, "ACCOUNT_NOT_FOUND");
    expect(await getBalance(account.id)).toBe(300);

    const missingRecipient = await request(app).post("/transfers").send({
      fromAccountId: account.id,
      toAccountId: "missing-recipient",
      amount: 100,
    });
    await expectError(missingRecipient, 404, "ACCOUNT_NOT_FOUND");
    expect(await getBalance(account.id)).toBe(300);
  });

  it("returns 409 for insufficient funds without changing either balance", async () => {
    const sender = await createAccount();
    const recipient = await createAccount();
    await request(app).post(`/accounts/${sender.id}/deposits`).send({ amount: 100 }).expect(200);
    await request(app).post(`/accounts/${recipient.id}/deposits`).send({ amount: 250 }).expect(200);

    const response = await request(app).post("/transfers").send({
      fromAccountId: sender.id,
      toAccountId: recipient.id,
      amount: 101,
    });

    await expectError(response, 409, "INSUFFICIENT_FUNDS");
    expect(await getBalance(sender.id)).toBe(100);
    expect(await getBalance(recipient.id)).toBe(250);
  });

  it("rejects same-account transfers without changing the balance", async () => {
    const account = await createAccount();
    await request(app).post(`/accounts/${account.id}/deposits`).send({ amount: 500 }).expect(200);

    const response = await request(app).post("/transfers").send({
      fromAccountId: account.id,
      toAccountId: account.id,
      amount: 100,
    });

    await expectError(response, 400, "INVALID_INPUT");
    expect(await getBalance(account.id)).toBe(500);
  });

  it.each([
    ["empty sender ID", "", true],
    ["empty recipient ID", "", false],
    ["whitespace-only sender ID", "   ", true],
    ["whitespace-only recipient ID", "   ", false],
  ])("rejects an %s without changing either balance", async (_caseName, invalidId, isSender) => {
    const sender = await createAccount();
    const recipient = await createAccount();
    await request(app).post(`/accounts/${sender.id}/deposits`).send({ amount: 500 }).expect(200);

    const response = await request(app).post("/transfers").send({
      fromAccountId: isSender ? invalidId : sender.id,
      toAccountId: isSender ? recipient.id : invalidId,
      amount: 100,
    });

    await expectError(response, 400, "INVALID_INPUT");
    expect(await getBalance(sender.id)).toBe(500);
    expect(await getBalance(recipient.id)).toBe(0);
  });

  it("returns 409 and rolls back when the recipient balance would overflow", async () => {
    const sender = await createAccount();
    const recipient = await createAccount();
    await request(app).post(`/accounts/${sender.id}/deposits`).send({ amount: 100 }).expect(200);
    database.prepare("UPDATE accounts SET balance_paise = ? WHERE id = ?")
      .run(Number.MAX_SAFE_INTEGER, recipient.id);

    const response = await request(app).post("/transfers").send({
      fromAccountId: sender.id,
      toAccountId: recipient.id,
      amount: 1,
    });

    await expectError(response, 409, "RECIPIENT_BALANCE_OVERFLOW");
    expect(await getBalance(sender.id)).toBe(100);
    expect(await getBalance(recipient.id)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await request(app)
      .post("/transfers")
      .set("Content-Type", "application/json")
      .send('{"amount":');

    await expectError(response, 400, "MALFORMED_JSON");
  });

  it("returns a generic 500 response without exposing database details", async () => {
    database.exec("DROP TABLE accounts");

    const response = await request(app).get("/accounts/any/balance");

    await expectError(response, 500, "INTERNAL_SERVER_ERROR");
    expect(JSON.stringify(response.body)).not.toContain("no such table");
  });
});
