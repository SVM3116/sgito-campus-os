import type {
  BankStatementRow,
  FeeReceipt,
  PaymentMode,
} from '../types/campus';

export interface UtrValidationResult {
  valid: boolean;
  normalized: string;
  reason?: string;
}

export interface ReconciliationMatch {
  receiptId: string;
  receiptNo: string;
  bankRowId: string;
  utrNumber: string;
  amount: number;
}

export interface ReconciliationSummary {
  matched: ReconciliationMatch[];
  updatedReceipts: FeeReceipt[];
  updatedBankStatement: BankStatementRow[];
  remainingPendingCount: number;
}

/**
 * Normalizes a UTR / bank transaction reference by trimming whitespace and uppercasing.
 */
export function normalizeUtr(utr?: string | null): string {
  if (!utr) return '';
  return utr.trim().replace(/[\s-]+/g, '').toUpperCase();
}

/**
 * Validates reference ID format depending on payment mode.
 */
export function validateUtrFormat(
  utr: string | undefined,
  mode: PaymentMode,
): UtrValidationResult {
  const normalized = normalizeUtr(utr);
  if (mode === 'Cash') {
    return { valid: true, normalized };
  }

  if (!normalized) {
    return {
      valid: false,
      normalized,
      reason:
        mode === 'Online / UPI'
          ? 'A 12-digit UPI / IMPS / NEFT UTR number is required.'
          : `A valid ${mode} reference number is required.`,
    };
  }

  if (!/^[A-Z0-9]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      reason: 'Reference / UTR must contain only letters and digits.',
    };
  }

  if (mode === 'Online / UPI' && normalized.length < 12) {
    return {
      valid: false,
      normalized,
      reason: 'Online / UPI UTR references must be at least 12 characters.',
    };
  }

  if (mode !== 'Online / UPI' && normalized.length < 6) {
    return {
      valid: false,
      normalized,
      reason: `${mode} reference must be at least 6 characters.`,
    };
  }

  return { valid: true, normalized };
}

/**
 * Detects duplicate UTR usage across active ('Issued') receipts.
 * Voided receipts release their UTR so clerical entry mistakes can be re-issued cleanly.
 */
export function findDuplicateUtr(
  utr: string | undefined,
  receipts: readonly FeeReceipt[],
): FeeReceipt | null {
  const target = normalizeUtr(utr);
  if (!target) return null;

  for (const receipt of receipts) {
    if (receipt.status !== 'Issued') continue;
    const existing = normalizeUtr(receipt.utrNumber);
    if (existing && existing === target) {
      return receipt;
    }
  }
  return null;
}

/**
 * Reconciles 'Pending Bank Match' active receipts against simulated SBI bank statement credits
 * by matching normalized UTR and exact rupee amount.
 */
export function reconcileWithBankFeed(
  receipts: readonly FeeReceipt[],
  bankRows: readonly BankStatementRow[],
): ReconciliationSummary {
  const matched: ReconciliationMatch[] = [];
  const nextBankRows = bankRows.map((row) => ({ ...row }));
  const matchedReceiptIds = new Set<string>();

  const nextReceipts = receipts.map((receipt) => {
    if (
      receipt.status !== 'Issued' ||
      receipt.reconciliationStatus !== 'Pending Bank Match'
    ) {
      return receipt;
    }

    const receiptUtr = normalizeUtr(receipt.utrNumber);
    if (!receiptUtr) return receipt;

    const bankMatch = nextBankRows.find(
      (row) =>
        !row.matchedReceiptId &&
        normalizeUtr(row.utrNumber) === receiptUtr &&
        Math.round(row.amount) === Math.round(receipt.totalAmount),
    );

    if (!bankMatch) return receipt;

    bankMatch.matchedReceiptId = receipt.id;
    matchedReceiptIds.add(receipt.id);
    matched.push({
      receiptId: receipt.id,
      receiptNo: receipt.receiptNo,
      bankRowId: bankMatch.id,
      utrNumber: receipt.utrNumber ?? receiptUtr,
      amount: receipt.totalAmount,
    });

    return {
      ...receipt,
      reconciliationStatus: 'Verified' as const,
      bankName: receipt.bankName || bankMatch.branch,
    };
  });

  const remainingPendingCount = nextReceipts.filter(
    (r) =>
      r.status === 'Issued' &&
      r.reconciliationStatus === 'Pending Bank Match',
  ).length;

  return {
    matched,
    updatedReceipts: nextReceipts,
    updatedBankStatement: nextBankRows,
    remainingPendingCount,
  };
}
