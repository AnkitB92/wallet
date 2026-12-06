import express from "express";
import type Database from "better-sqlite3";
import { errorHandler } from "./middleware/error-handler.js";
import { createAccountRouter } from "./routes/account-routes.js";
import { createInfoRouter } from "./routes/info-routes.js";
import { createTransferRouter } from "./routes/transfer-routes.js";
import { createAccountService } from "./services/account-service.js";
import { createDepositService } from "./services/deposit-service.js";
import { createTransferService } from "./services/transfer-service.js";

export function createApp(database: Database.Database) {
  const app = express();
  const accountService = createAccountService(database);
  const depositService = createDepositService(database);
  const transferService = createTransferService(database);

  app.use(express.json());
  app.use(createInfoRouter());
  app.use(createAccountRouter(accountService, depositService));
  app.use(createTransferRouter(transferService));
  app.use((_request, response) => {
    response.status(404).json({
      error: { code: "NOT_FOUND", message: "The requested endpoint was not found." },
    });
  });
  app.use(errorHandler);

  return app;
}
