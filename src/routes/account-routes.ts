import { Router } from "express";
import type { createAccountService } from "../services/account-service.js";
import type { createDepositService } from "../services/deposit-service.js";
import { RequestValidationError } from "../middleware/error-handler.js";

type AccountService = ReturnType<typeof createAccountService>;
type DepositService = ReturnType<typeof createDepositService>;

function getBodyObject(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new RequestValidationError("Request body must be a JSON object.");
  }
  return body as Record<string, unknown>;
}

export function createAccountRouter(accountService: AccountService, depositService: DepositService) {
  const router = Router();

  router.post("/accounts", (_request, response) => {
    const account = accountService.createAccount();
    response.status(201).json({ id: account.id, balance: account.balancePaise });
  });

  router.get("/accounts/:accountId/balance", (request, response) => {
    const account = accountService.getAccountById(request.params.accountId);
    response.status(200).json({ accountId: account.id, balance: account.balancePaise });
  });

  router.post("/accounts/:accountId/deposits", (request, response) => {
    const body = getBodyObject(request.body);
    const account = depositService.depositToAccount(request.params.accountId, body.amount as number);
    response.status(200).json({ accountId: account.id, balance: account.balancePaise });
  });

  return router;
}
