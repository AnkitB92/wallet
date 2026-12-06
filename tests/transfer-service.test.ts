import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initializeDatabase } from '../src/db/database.js';
import {
  AccountNotFoundError,
  createAccountService,
} from '../src/services/account-service.js';
import { createDepositService } from '../src/services/deposit-service.js';
import {
  createTransferService,
  InsufficientFundsError,
  InvalidTransferAmountError,
  InvalidTransferError,
  RecipientBalanceOverflowError,
} from '../src/services/transfer-service.js';

describe('transfer service', () => {
  let database: ReturnType<typeof initializeDatabase>;
  let accountService: ReturnType<typeof createAccountService>;
  let depositService: ReturnType<typeof createDepositService>;
  let transferService: ReturnType<typeof createTransferService>;

  beforeEach(() => {
    database = initializeDatabase(':memory:');
    accountService = createAccountService(database);
    depositService = createDepositService(database);
    transferService = createTransferService(database);
  });

  afterEach(() => {
    if (database?.open) database.close();
  });

  function createFundedAccounts(senderPaise = 1000, recipientPaise = 250) {
    const sender = accountService.createAccount();
    const recipient = accountService.createAccount();
    if (senderPaise > 0)
      depositService.depositToAccount(sender.id, senderPaise);
    if (recipientPaise > 0)
      depositService.depositToAccount(recipient.id, recipientPaise);
    return { sender, recipient };
  }

  it('transfers paise and returns both updated accounts', () => {
    const { sender, recipient } = createFundedAccounts();

    const result = transferService.transfer({
      fromAccountId: sender.id,
      toAccountId: recipient.id,
      amountPaise: 400,
    });

    expect(result.fromAccount).toEqual({ ...sender, balancePaise: 600 });
    expect(result.toAccount).toEqual({ ...recipient, balancePaise: 650 });
  });

  it('keeps balances correct across multiple transfers', () => {
    const { sender, recipient } = createFundedAccounts(1000, 0);

    transferService.transfer({
      fromAccountId: sender.id,
      toAccountId: recipient.id,
      amountPaise: 200,
    });
    transferService.transfer({
      fromAccountId: sender.id,
      toAccountId: recipient.id,
      amountPaise: 350,
    });

    expect(accountService.getAccountById(sender.id).balancePaise).toBe(450);
    expect(accountService.getAccountById(recipient.id).balancePaise).toBe(550);
  });

  it.each([
    0,
    -1,
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ])(
    'rejects invalid amount %s without changing either account',
    (amountPaise) => {
      const { sender, recipient } = createFundedAccounts();

      expect(() =>
        transferService.transfer({
          fromAccountId: sender.id,
          toAccountId: recipient.id,
          amountPaise,
        }),
      ).toThrow(InvalidTransferAmountError);
      expect(accountService.getAccountById(sender.id).balancePaise).toBe(1000);
      expect(accountService.getAccountById(recipient.id).balancePaise).toBe(
        250,
      );
    },
  );

  it('rejects a transfer to the same account without changing its balance', () => {
    const account = accountService.createAccount();
    depositService.depositToAccount(account.id, 500);

    expect(() =>
      transferService.transfer({
        fromAccountId: account.id,
        toAccountId: account.id,
        amountPaise: 100,
      }),
    ).toThrow(InvalidTransferError);
    expect(accountService.getAccountById(account.id).balancePaise).toBe(500);
  });

  it.each([
    ['empty sender ID', '', 'fromAccountId must be a non-empty string.'],
    ['empty recipient ID', '', 'toAccountId must be a non-empty string.'],
    [
      'whitespace-only sender ID',
      '   ',
      'fromAccountId must be a non-empty string.',
    ],
    [
      'whitespace-only recipient ID',
      '   ',
      'toAccountId must be a non-empty string.',
    ],
  ])(
    'rejects an %s without changing either account',
    (caseName, invalidId, message) => {
      const { sender, recipient } = createFundedAccounts();
      const request = {
        fromAccountId: caseName.includes('sender') ? invalidId : sender.id,
        toAccountId: caseName.includes('recipient') ? invalidId : recipient.id,
        amountPaise: 100,
      };

      expect(() => transferService.transfer(request)).toThrow(
        InvalidTransferError,
      );
      expect(() => transferService.transfer(request)).toThrow(message);
      expect(accountService.getAccountById(sender.id).balancePaise).toBe(1000);
      expect(accountService.getAccountById(recipient.id).balancePaise).toBe(
        250,
      );
    },
  );

  it('rejects a missing sender and leaves the existing recipient unchanged', () => {
    const recipient = accountService.createAccount();
    depositService.depositToAccount(recipient.id, 250);

    expect(() =>
      transferService.transfer({
        fromAccountId: 'missing-sender',
        toAccountId: recipient.id,
        amountPaise: 100,
      }),
    ).toThrow(AccountNotFoundError);
    expect(accountService.getAccountById(recipient.id).balancePaise).toBe(250);
  });

  it('rejects a missing recipient and leaves the sender unchanged', () => {
    const sender = accountService.createAccount();
    depositService.depositToAccount(sender.id, 500);

    expect(() =>
      transferService.transfer({
        fromAccountId: sender.id,
        toAccountId: 'missing-recipient',
        amountPaise: 100,
      }),
    ).toThrow(AccountNotFoundError);
    expect(accountService.getAccountById(sender.id).balancePaise).toBe(500);
  });

  it('rejects insufficient funds and leaves both accounts unchanged', () => {
    const { sender, recipient } = createFundedAccounts(100, 250);

    expect(() =>
      transferService.transfer({
        fromAccountId: sender.id,
        toAccountId: recipient.id,
        amountPaise: 101,
      }),
    ).toThrow(InsufficientFundsError);
    expect(accountService.getAccountById(sender.id).balancePaise).toBe(100);
    expect(accountService.getAccountById(recipient.id).balancePaise).toBe(250);
  });

  it('rolls back the debit if the recipient balance would overflow', () => {
    const { sender, recipient } = createFundedAccounts(500, 0);
    database
      .prepare('UPDATE accounts SET balance_paise = ? WHERE id = ?')
      .run(Number.MAX_SAFE_INTEGER - 50, recipient.id);

    expect(() =>
      transferService.transfer({
        fromAccountId: sender.id,
        toAccountId: recipient.id,
        amountPaise: 100,
      }),
    ).toThrow(RecipientBalanceOverflowError);
    expect(accountService.getAccountById(sender.id).balancePaise).toBe(500);
    expect(accountService.getAccountById(recipient.id).balancePaise).toBe(
      Number.MAX_SAFE_INTEGER - 50,
    );
  });
});
