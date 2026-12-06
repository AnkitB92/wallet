# SafeAI – Small Wallet API

## Project Objective

Build a REST API for a simple wallet system that supports account creation, deposits, money transfers, and balance retrieval.

The primary engineering requirement is correctness: an account must never have a negative balance.

## Technology

- Node.js 24
- TypeScript
- Express.js
- SQLite
- Vitest
- npm

## Functional Requirements

### 1. Create Account

- Create a new wallet account.
- Assign a unique account ID.
- Initialize the account balance to zero.

### 2. Deposit

- Deposit money into an existing account.
- Reject invalid amounts.
- Reject deposits to nonexistent accounts.

### 3. Transfer

- Transfer money between two existing accounts.
- Reject transfers involving nonexistent accounts.
- Reject zero or negative transfer amounts.
- Reject transfers exceeding the sender's available balance.
- Prevent an account from transferring money to itself.
- Ensure both account balance changes succeed or fail together.

### 4. Get Balance

- Retrieve the current balance of an account.
- Return an appropriate error for nonexistent accounts.

## Engineering Requirements

- Use appropriate HTTP status codes.
- Validate incoming requests.
- Handle errors consistently.
- Use database transactions for financial operations.
- Prevent negative account balances.
- Store monetary values using integer minor units rather than floating-point arithmetic.
- Keep the implementation modular and maintainable.
- Persist data across application restarts.

## Additional Improvements

Consider implementing:

- Idempotency keys for deposits and transfers.
- Concurrent transfer tests.
- Transaction history.
- Appropriate database constraints.

Implement additional improvements only after the core requirements are complete and tested.

## Development Guidelines

- Prefer straightforward, readable implementations.
- Avoid unnecessary dependencies and abstractions.
- Do not introduce unnecessary frameworks.
- Write automated tests for business rules and edge cases.
- Do not silently ignore failed operations.
- Document setup, API endpoints, and testing instructions in README.md.

## AI Coding Guidelines

- Explain proposed implementation decisions before major changes.
- Work incrementally.
- Do not generate the entire application in one operation.
- Do not invent requirements.
- Ask for clarification when assignment requirements are ambiguous.
- Explain important code changes and their reasoning.
- Run relevant tests after implementation changes.
- Never claim tests pass without actually running them.
