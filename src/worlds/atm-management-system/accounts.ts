/**
 * Pure TypeScript mirror of the account / interest / transaction rules in the
 * upstream C program (atm-system/src/system.c, commit 132f65c).
 *
 * This module backs the browser simulation on the ATM world page and is
 * exercised directly by unit tests. It contains no real user data: every
 * account below is synthetic demo data invented for this page.
 */

export type AccountType = 'savings' | 'current' | 'fixed01' | 'fixed02' | 'fixed03';

export interface DemoAccount {
  /** Synthetic account number shown in the simulation (not a real account). */
  number: string;
  type: AccountType;
  /** Human label, e.g. "Fixed01 · 1 year". */
  label: string;
  /** Opening balance in cents, as stored with %.2lf in the C program. */
  cents: number;
}

/** Synthetic demo accounts. No real names, phones, countries or credentials. */
export const accounts: readonly DemoAccount[] = [
  { number: '101', label: 'Savings', cents: 125_000, type: 'savings' },
  { number: '102', label: 'Current', cents: 48_000, type: 'current' },
  { number: '103', label: 'Fixed01 · 1 year', cents: 200_000, type: 'fixed01' },
  { number: '104', label: 'Fixed02 · 2 years', cents: 300_000, type: 'fixed02' },
  { number: '105', label: 'Fixed03 · 3 years', cents: 400_000, type: 'fixed03' },
] as const;

/**
 * Deposit ceiling in the C code: `amount > 1000000000000000` dollars is
 * rejected in both createNewAcc and makeTransaction. (The deposit error
 * message in system.c misleadingly says "$100,000.00"; the comparison
 * itself is against 10^15 dollars. The simulation follows the comparison.)
 */
export const MAX_TRANSACTION_DOLLARS = 1_000_000_000_000_000;
export const MAX_TRANSACTION_CENTS = MAX_TRANSACTION_DOLLARS * 100;

/** Mirrors getRate() in system.c (lines 1021-1032). Unknown/current -> 0. */
export function getRate(type: string): number {
  switch (type) {
    case 'savings':
      return 0.07;
    case 'fixed01':
      return 0.04;
    case 'fixed02':
      return 0.05;
    case 'fixed03':
      return 0.08;
    default:
      return 0;
  }
}

/** Mirrors isFixedType() in system.c (lines 1138-1143). */
export function isFixedType(type: string): boolean {
  return type === 'fixed01' || type === 'fixed02' || type === 'fixed03';
}

export function isFixedAccount(account: DemoAccount): boolean {
  return isFixedType(account.type);
}

/**
 * Mirrors the interest display in checkAccountDetails() (system.c 1113-1131):
 * yearly interest is simply balance * rate, estimated, never credited.
 * `current` shows "N/A (Current Account)", any other zero-rate type shows
 * "Unknown"; both report $0.00.
 */
export function yearlyInterestCents(amountCents: number, type: string): number {
  return Math.round(amountCents * getRate(type));
}

export function interestRateLabel(type: string): string {
  if (type === 'current') return 'N/A (Current Account)';
  const rate = getRate(type);
  if (rate <= 0) return 'Unknown';
  return `${Math.round(rate * 100)}%`;
}

export type TransactionKind = 'deposit' | 'withdraw';

export type TransactionResult =
  | { ok: true; balanceCents: number }
  | { ok: false; reason: 'fixed-blocked' | 'non-positive' | 'over-limit' | 'insufficient-funds'; balanceCents: number };

/**
 * Mirrors makeTransaction() in system.c (lines 1145-1347):
 * 1. Fixed-type accounts are blocked before any amount is read.
 * 2. Amounts <= 0 are rejected.
 * 3. Deposits above the 10^15-dollar ceiling are rejected.
 * 4. Withdrawals above the current balance are rejected.
 * On success the C program rewrites data/records.txt with %.2lf; here the
 * caller keeps the returned balance in memory only.
 */
export function applyTransaction(
  account: DemoAccount,
  balanceCents: number,
  kind: TransactionKind,
  amountCents: number,
): TransactionResult {
  if (isFixedType(account.type)) {
    return { ok: false, reason: 'fixed-blocked', balanceCents };
  }
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return { ok: false, reason: 'non-positive', balanceCents };
  }
  if (kind === 'deposit' && amountCents > MAX_TRANSACTION_CENTS) {
    return { ok: false, reason: 'over-limit', balanceCents };
  }
  if (kind === 'withdraw' && amountCents > balanceCents) {
    return { ok: false, reason: 'insufficient-funds', balanceCents };
  }
  return {
    ok: true,
    balanceCents: kind === 'deposit' ? balanceCents + amountCents : balanceCents - amountCents,
  };
}

/**
 * Mirrors the opening-deposit validation in createNewAcc() (system.c
 * 650-670-ish): negative, zero and over-ceiling opening amounts are refused.
 */
export function isValidOpeningAmountCents(amountCents: number): boolean {
  return Number.isFinite(amountCents) && amountCents > 0 && amountCents <= MAX_TRANSACTION_CENTS;
}

/** Mirrors getNextUserId() in register.c: max existing id + 1, or 0 if none. */
export function nextUserId(existingIds: readonly number[]): number {
  if (existingIds.length === 0) return 0;
  return Math.max(...existingIds) + 1;
}

export type UsernameVerdict =
  | { ok: true }
  | { ok: false; reason: 'empty' | 'contains-space' | 'too-long' | 'taken' };

/** Mirrors the username checks in registerMenu()/usernameExists() (register.c). */
export function validateUsername(name: string, existingNames: readonly string[] = []): UsernameVerdict {
  if (name.length === 0) return { ok: false, reason: 'empty' };
  if (/\s/.test(name)) return { ok: false, reason: 'contains-space' };
  if (name.length > 20) return { ok: false, reason: 'too-long' };
  if (existingNames.includes(name)) return { ok: false, reason: 'taken' };
  return { ok: true };
}

export type PasswordVerdict =
  | { ok: true }
  | { ok: false; reason: 'empty' | 'contains-space' | 'too-long' | 'too-short' };

/** Mirrors the password checks in registerMenu() (register.c): 4-20 chars, no spaces. */
export function validatePassword(password: string): PasswordVerdict {
  if (password.length === 0) return { ok: false, reason: 'empty' };
  if (/\s/.test(password)) return { ok: false, reason: 'contains-space' };
  if (password.length > 20) return { ok: false, reason: 'too-long' };
  if (password.length < 4) return { ok: false, reason: 'too-short' };
  return { ok: true };
}

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatBalance(cents: number): string {
  return dollars.format(cents / 100);
}
