import { Router } from "express";

export function createInfoRouter() {
  const router = Router();

  router.get("/", (_request, response) => {
    response.status(200).json({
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

  return router;
}
