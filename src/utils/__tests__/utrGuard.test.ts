import { describe, expect, it } from 'vitest';
import { createSeedData } from '../../data/seedData';
import {
  findDuplicateUtr,
  normalizeUtr,
  reconcileWithBankFeed,
  validateUtrFormat,
} from '../utrGuard';

describe('utrGuard', () => {
  it('blocks duplicate UTR when an active Issued receipt uses it', () => {
    const seed = createSeedData();
    const dup = findDuplicateUtr('402918374612', seed.receipts);
    expect(dup).not.toBeNull();
    expect(dup?.receiptNo).toBe('SGITO/2026-27/1141');
  });

  it('normalizes spaces/hyphens when checking duplicate UTRs', () => {
    const seed = createSeedData();
    expect(normalizeUtr(' 4029-1837 4612 ')).toBe('402918374612');
    const dup = findDuplicateUtr('4029-1837-4612', seed.receipts);
    expect(dup?.id).toBe('rcpt-01');
  });

  it('allows reusing a UTR if the prior receipt was Voided', () => {
    const seed = createSeedData();
    // rcpt-08 in seedData is Voided with UTR 402918374699
    const dup = findDuplicateUtr('402918374699', seed.receipts);
    expect(dup).toBeNull();
  });

  it('validates UPI UTR minimum length while permitting Cash without UTR', () => {
    expect(validateUtrFormat('', 'Cash').valid).toBe(true);
    expect(validateUtrFormat('12345', 'Online / UPI').valid).toBe(false);
    expect(validateUtrFormat('402918374688', 'Online / UPI').valid).toBe(true);
  });

  it('matches Pending Bank Match receipts against SBI bank statement CSV rows', () => {
    const seed = createSeedData();
    const summary = reconcileWithBankFeed(seed.receipts, seed.bankStatement);
    expect(summary.matched.length).toBe(2);
    expect(summary.remainingPendingCount).toBe(0);
    const updated1142 = summary.updatedReceipts.find(
      (r) => r.receiptNo === 'SGITO/2026-27/1142',
    );
    expect(updated1142?.reconciliationStatus).toBe('Verified');
  });
});
