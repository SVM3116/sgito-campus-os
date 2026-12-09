import { describe, expect, it } from 'vitest';
import { createSeedData } from '../../data/seedData';
import { evaluateStudentEligibility } from '../../utils/eligibility';
import { generateHallTicketPdf } from '../hallTicketPdf';
import { generatePostingCertPdf } from '../postingCertPdf';
import { generateReceiptPdf } from '../receiptPdf';

function startsWithPdfHeader(bytes: Uint8Array): boolean {
  const header = String.fromCharCode(...bytes.slice(0, 5));
  return header === '%PDF-';
}

describe('Vector PDF + QR Generators', () => {
  it('generates valid %PDF- bytes for Fee Receipt in English, Bilingual, and Voided modes', async () => {
    const seed = createSeedData();
    const activeReceipt = seed.receipts.find((r) => r.status === 'Issued')!;
    const voidedReceipt = seed.receipts.find((r) => r.status === 'Voided')!;

    const enBytes = await generateReceiptPdf(activeReceipt, 'en');
    const knBytes = await generateReceiptPdf(activeReceipt, 'bilingual');
    const voidBytes = await generateReceiptPdf(voidedReceipt, 'en');

    expect(enBytes.byteLength).toBeGreaterThan(1500);
    expect(startsWithPdfHeader(enBytes)).toBe(true);
    expect(startsWithPdfHeader(knBytes)).toBe(true);
    expect(startsWithPdfHeader(voidBytes)).toBe(true);
  });

  it('generates valid %PDF- bytes for Visiting Clinical Posting Certificate', async () => {
    const seed = createSeedData();
    const batch = seed.visitingColleges[0]!;

    const enBytes = await generatePostingCertPdf(batch, 'en');
    const knBytes = await generatePostingCertPdf(batch, 'bilingual');

    expect(enBytes.byteLength).toBeGreaterThan(1500);
    expect(startsWithPdfHeader(enBytes)).toBe(true);
    expect(startsWithPdfHeader(knBytes)).toBe(true);
  });

  it('generates valid %PDF- bytes for Examination Hall Ticket', async () => {
    const seed = createSeedData();
    const stu = seed.students[0]!;
    const att = seed.attendance.find((a) => a.studentId === stu.id)!;
    const elig = evaluateStudentEligibility(stu, att);
    const marks = seed.internalMarks.filter((m) => m.studentId === stu.id);

    const enBytes = await generateHallTicketPdf(stu, elig, marks, 'en');
    const knBytes = await generateHallTicketPdf(stu, elig, marks, 'bilingual');

    expect(enBytes.byteLength).toBeGreaterThan(1500);
    expect(startsWithPdfHeader(enBytes)).toBe(true);
    expect(startsWithPdfHeader(knBytes)).toBe(true);
  });
});
