import { describe, expect, it } from 'vitest';
import {
  accounts,
  applyTransaction,
  getRate,
  interestRateLabel,
  isFixedType,
  isValidOpeningAmountCents,
  nextUserId,
  validatePassword,
  validateUsername,
  yearlyInterestCents,
  MAX_TRANSACTION_CENTS,
} from './accounts';

/**
 * Expected values are read directly from atm-system/src/system.c and
 * atm-system/src/register.c at commit 132f65c78c46fcbdb33982105985e34b615dc301:
 *  - getRate(): savings 0.07, fixed01 0.04, fixed02 0.05, fixed03 0.08, else 0
 *  - isFixedType(): fixed01 | fixed02 | fixed03 block all transactions
 *  - makeTransaction(): amount <= 0 rejected; deposit ceiling 10^15 dollars;
 *    withdrawal above balance rejected
 *  - register.c: nextUserId = max + 1 (0 when empty); username 1-20 chars,
 *    no spaces, not taken; password 4-20 chars, no spaces
 * All fixtures are synthetic — no real users, phones or credentials.
 */

describe('getRate mirrors system.c getRate()', () => {
  it('returns the coded rates', () => {
    expect(getRate('savings')).toBe(0.07);
    expect(getRate('fixed01')).toBe(0.04);
    expect(getRate('fixed02')).toBe(0.05);
    expect(getRate('fixed03')).toBe(0.08);
  });

  it('returns 0 for current and unknown types', () => {
    expect(getRate('current')).toBe(0);
    expect(getRate('')).toBe(0);
    expect(getRate('premium')).toBe(0);
  });
});

describe('yearly interest estimate mirrors checkAccountDetails()', () => {
  it('computes balance * rate', () => {
    expect(yearlyInterestCents(125_000, 'savings')).toBe(8_750); // $1,250.00 * 7%
    expect(yearlyInterestCents(200_000, 'fixed01')).toBe(8_000); // $2,000.00 * 4%
    expect(yearlyInterestCents(300_000, 'fixed02')).toBe(15_000); // $3,000.00 * 5%
    expect(yearlyInterestCents(400_000, 'fixed03')).toBe(32_000); // $4,000.00 * 8%
  });

  it('reports $0 for current and unknown types', () => {
    expect(yearlyInterestCents(48_000, 'current')).toBe(0);
    expect(yearlyInterestCents(48_000, 'mystery')).toBe(0);
  });

  it('labels current as N/A and unknown rates as Unknown, as in system.c', () => {
    expect(interestRateLabel('current')).toBe('N/A (Current Account)');
    expect(interestRateLabel('savings')).toBe('7%');
    expect(interestRateLabel('fixed01')).toBe('4%');
    expect(interestRateLabel('fixed02')).toBe('5%');
    expect(interestRateLabel('fixed03')).toBe('8%');
    expect(interestRateLabel('mystery')).toBe('Unknown');
  });
});

describe('isFixedType mirrors system.c isFixedType()', () => {
  it('blocks only the three fixed types', () => {
    expect(isFixedType('fixed01')).toBe(true);
    expect(isFixedType('fixed02')).toBe(true);
    expect(isFixedType('fixed03')).toBe(true);
    expect(isFixedType('savings')).toBe(false);
    expect(isFixedType('current')).toBe(false);
    expect(isFixedType('fixed04')).toBe(false);
  });
});

describe('applyTransaction mirrors makeTransaction()', () => {
  const savings = accounts[0]!;
  const current = accounts[1]!;
  const fixed01 = accounts[2]!;
  const fixed02 = accounts[3]!;
  const fixed03 = accounts[4]!;

  it('demo fixtures cover all five coded account types', () => {
    expect(accounts.map((a) => a.type)).toEqual([
      'savings',
      'current',
      'fixed01',
      'fixed02',
      'fixed03',
    ]);
    expect(savings.type).toBe('savings');
    expect(current.type).toBe('current');
    expect(fixed01.type).toBe('fixed01');
    expect(fixed02.type).toBe('fixed02');
    expect(fixed03.type).toBe('fixed03');
  });

  it('deposits and withdrawals on savings/current adjust the balance', () => {
    expect(applyTransaction(savings!, savings!.cents, 'deposit', 10_000)).toEqual({
      ok: true,
      balanceCents: 135_000,
    });
    expect(applyTransaction(savings!, savings!.cents, 'withdraw', 25_000)).toEqual({
      ok: true,
      balanceCents: 100_000,
    });
    expect(applyTransaction(current!, current!.cents, 'withdraw', current!.cents)).toEqual({
      ok: true,
      balanceCents: 0,
    });
  });

  it('blocks both deposits and withdrawals on every fixed type, before amounts', () => {
    for (const fixed of [fixed01!, fixed02!, fixed03!]) {
      expect(applyTransaction(fixed, fixed.cents, 'deposit', 1_00)).toMatchObject({
        ok: false,
        reason: 'fixed-blocked',
        balanceCents: fixed.cents,
      });
      expect(applyTransaction(fixed, fixed.cents, 'withdraw', 1_00)).toMatchObject({
        ok: false,
        reason: 'fixed-blocked',
        balanceCents: fixed.cents,
      });
      // Fixed check precedes the amount check in system.c, so even $0 stays fixed-blocked.
      expect(applyTransaction(fixed, fixed.cents, 'deposit', 0)).toMatchObject({
        ok: false,
        reason: 'fixed-blocked',
      });
    }
  });

  it('rejects zero and negative amounts', () => {
    expect(applyTransaction(savings!, savings!.cents, 'deposit', 0)).toMatchObject({
      ok: false,
      reason: 'non-positive',
    });
    expect(applyTransaction(savings!, savings!.cents, 'withdraw', -500)).toMatchObject({
      ok: false,
      reason: 'non-positive',
    });
  });

  it('rejects withdrawals above the balance but allows the exact balance', () => {
    expect(applyTransaction(savings!, savings!.cents, 'withdraw', savings!.cents + 1)).toEqual({
      ok: false,
      reason: 'insufficient-funds',
      balanceCents: savings!.cents,
    });
    expect(applyTransaction(savings!, savings!.cents, 'withdraw', savings!.cents).ok).toBe(true);
  });

  it('enforces the coded deposit ceiling of 10^15 dollars', () => {
    expect(applyTransaction(savings!, 0, 'deposit', MAX_TRANSACTION_CENTS)).toMatchObject({
      ok: true,
    });
    // $1,000,000 over the ceiling: at 10^17 cents a JS number (like C's double) cannot resolve a 1-cent delta.
    expect(applyTransaction(savings!, 0, 'deposit', MAX_TRANSACTION_CENTS + 100_000_000)).toMatchObject({
      ok: false,
      reason: 'over-limit',
      balanceCents: 0,
    });
  });
});

describe('opening deposit and registration mirror createNewAcc()/register.c', () => {
  it('requires an opening amount above $0 and at or below the ceiling', () => {
    expect(isValidOpeningAmountCents(1)).toBe(true);
    expect(isValidOpeningAmountCents(MAX_TRANSACTION_CENTS)).toBe(true);
    expect(isValidOpeningAmountCents(0)).toBe(false);
    expect(isValidOpeningAmountCents(-100)).toBe(false);
    expect(isValidOpeningAmountCents(MAX_TRANSACTION_CENTS + 100_000_000)).toBe(false);
  });

  it('assigns the next user id as max + 1, starting at 0', () => {
    expect(nextUserId([])).toBe(0);
    expect(nextUserId([0])).toBe(1);
    expect(nextUserId([3, 9, 2])).toBe(10);
  });

  it('validates usernames like registerMenu()', () => {
    expect(validateUsername('demo-user')).toEqual({ ok: true });
    expect(validateUsername('')).toMatchObject({ ok: false, reason: 'empty' });
    expect(validateUsername('two words')).toMatchObject({ ok: false, reason: 'contains-space' });
    expect(validateUsername('x'.repeat(21))).toMatchObject({ ok: false, reason: 'too-long' });
    expect(validateUsername('taken', ['taken'])).toMatchObject({ ok: false, reason: 'taken' });
  });

  it('validates passwords like registerMenu(): 4-20 chars, no spaces', () => {
    expect(validatePassword('demo-pass')).toEqual({ ok: true });
    expect(validatePassword('abc')).toMatchObject({ ok: false, reason: 'too-short' });
    expect(validatePassword('x'.repeat(21))).toMatchObject({ ok: false, reason: 'too-long' });
    expect(validatePassword('has space')).toMatchObject({ ok: false, reason: 'contains-space' });
    expect(validatePassword('')).toMatchObject({ ok: false, reason: 'empty' });
  });
});
