import type { ErrorRequestHandler } from "express";
import { AccountNotFoundError } from "../services/account-service.js";
import { InvalidTransferError, InvalidTransferAmountError, InsufficientFundsError, RecipientBalanceOverflowError } from "../services/transfer-service.js";

export class RequestValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RequestValidationError";
  }
}

function isMalformedJson(error: unknown): boolean {
  return typeof error === "object" && error !== null && "type" in error && error.type === "entity.parse.failed";
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (isMalformedJson(error)) {
    response.status(400).json({
      error: { code: "MALFORMED_JSON", message: "Request body contains malformed JSON." },
    });
    return;
  }

  if (error instanceof AccountNotFoundError) {
    response.status(404).json({
      error: { code: "ACCOUNT_NOT_FOUND", message: error.message },
    });
    return;
  }

  if (error instanceof InsufficientFundsError) {
    response.status(409).json({
      error: { code: "INSUFFICIENT_FUNDS", message: error.message },
    });
    return;
  }

  if (error instanceof RecipientBalanceOverflowError) {
    response.status(409).json({
      error: { code: "RECIPIENT_BALANCE_OVERFLOW", message: error.message },
    });
    return;
  }

  if (error instanceof InvalidTransferError || error instanceof InvalidTransferAmountError || error instanceof RequestValidationError || error instanceof RangeError) {
    response.status(400).json({
      error: { code: "INVALID_INPUT", message: error.message },
    });
    return;
  }

  response.status(500).json({
    error: { code: "INTERNAL_SERVER_ERROR", message: "An unexpected server error occurred." },
  });
};
