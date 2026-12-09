import type { FeeBreakdown } from '../types/campus';

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
] as const;

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
] as const;

function twoDigitWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const tenPart = TENS[Math.floor(n / 10)];
  const onePart = ONES[n % 10];
  return onePart ? `${tenPart} ${onePart}` : tenPart;
}

function threeDigitWords(n: number): string {
  if (n === 0) return '';
  const hundreds = Math.floor(n / 100);
  const remainder = n % 100;
  const parts: string[] = [];
  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} Hundred`);
  }
  if (remainder > 0) {
    parts.push(twoDigitWords(remainder));
  }
  return parts.join(' ');
}

/**
 * Converts a non-negative rupee amount into Indian Numbering System words
 * (Crore, Lakh, Thousand, Hundred).
 */
export function toIndianCurrencyWords(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Zero Rupees Only';
  }

  const whole = Math.round(amount);
  const crores = Math.floor(whole / 10_000_000);
  const lakhs = Math.floor((whole % 10_000_000) / 100_000);
  const thousands = Math.floor((whole % 100_000) / 1_000);
  const rest = whole % 1_000;

  const parts: string[] = [];
  if (crores > 0) {
    parts.push(`${toIndianIntegerWords(crores)} Crore`);
  }
  if (lakhs > 0) {
    parts.push(`${twoDigitWords(lakhs)} Lakh`);
  }
  if (thousands > 0) {
    parts.push(`${twoDigitWords(thousands)} Thousand`);
  }
  if (rest > 0) {
    parts.push(threeDigitWords(rest));
  }

  return `${parts.join(' ')} Rupees Only`;
}

function toIndianIntegerWords(n: number): string {
  if (n < 1000) return threeDigitWords(n);
  const lakhs = Math.floor(n / 100_000);
  const thousands = Math.floor((n % 100_000) / 1_000);
  const rest = n % 1_000;
  const parts: string[] = [];
  if (lakhs > 0) parts.push(`${twoDigitWords(lakhs)} Lakh`);
  if (thousands > 0) parts.push(`${twoDigitWords(thousands)} Thousand`);
  if (rest > 0) parts.push(threeDigitWords(rest));
  return parts.join(' ');
}

/**
 * Formats a number in deterministic Indian grouping with the Rupee symbol.
 */
export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function sumFeeBreakdown(fees: FeeBreakdown): number {
  return (
    Math.max(0, Number(fees.admission) || 0) +
    Math.max(0, Number(fees.tuition) || 0) +
    Math.max(0, Number(fees.examination) || 0) +
    Math.max(0, Number(fees.clinicalPosting) || 0) +
    Math.max(0, Number(fees.university) || 0) +
    Math.max(0, Number(fees.miscellaneous) || 0)
  );
}
