import { Router } from "express";
import type { createTransferService } from "../services/transfer-service.js";
import { RequestValidationError } from "../middleware/error-handler.js";

type TransferService = ReturnType<typeof createTransferService>;

function getBodyObject(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new RequestValidationError("Request body must be a JSON object.");
  }
  return body as Record<string, unknown>;
}

export function createTransferRouter(transferService: TransferService) {
  const router = Router();

  router.post("/transfers", (request, response) => {
    const body = getBodyObject(request.body);
    if (typeof body.fromAccountId !== "string") {
      throw new RequestValidationError("fromAccountId must be a string.");
    }
    if (typeof body.toAccountId !== "string") {
      throw new RequestValidationError("toAccountId must be a string.");
    }

    const result = transferService.transfer({
      fromAccountId: body.fromAccountId,
      toAccountId: body.toAccountId,
      amountPaise: body.amount as number,
    });

    response.status(200).json({
      fromAccountId: result.fromAccount.id,
      fromBalance: result.fromAccount.balancePaise,
      toAccountId: result.toAccount.id,
      toBalance: result.toAccount.balancePaise,
    });
  });

  return router;
}
