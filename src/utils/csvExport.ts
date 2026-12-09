import type { CampusState, FeeReceipt } from '../types/campus';
import { SGITO_INSTITUTION } from '../data/sgitoConfig';
import { evaluateStudentEligibility } from './eligibility';

function escapeCsvCell(raw: string | number | boolean | undefined | null): string {
  const text = raw === undefined || raw === null ? '' : String(raw);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsv(headers: readonly string[], rows: readonly (readonly (string | number | boolean | undefined)[])[]): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

/**
 * Generates a Tally-compatible Daily Collection & Audit Register CSV.
 */
export function buildDailyCollectionCsv(receipts: readonly FeeReceipt[]): string {
  const headers = [
    'Receipt No',
    'Date (ISO)',
    'Student / Candidate',
    'Register No',
    'Program',
    'Academic Year',
    'Visiting College',
    'Admission Fee',
    'Tuition Fee',
    'Examination Fee',
    'Clinical Posting Fee',
    'University Fee',
    'Misc Fee',
    'Total Amount (INR)',
    'Payment Mode',
    'UTR / Ref No',
    'Bank / Branch',
    'Reconciliation Status',
    'Clerk Name',
    'Clerk Emp ID',
    'Receipt Status',
    'Void Reason',
    'Verification Hash',
  ];

  const rows = receipts.map((r) => [
    r.receiptNo,
    r.dateISO,
    r.studentName,
    r.registerNo,
    r.program,
    r.academicYear,
    r.otherCollegeName ?? '',
    r.fees.admission,
    r.fees.tuition,
    r.fees.examination,
    r.fees.clinicalPosting,
    r.fees.university,
    r.fees.miscellaneous,
    r.totalAmount,
    r.paymentMode,
    r.utrNumber ?? '',
    r.bankName ?? '',
    r.reconciliationStatus,
    r.receivedByName,
    r.receivedByEmpId,
    r.status,
    r.voidReason ?? '',
    r.verificationHash,
  ]);

  return toCsv(headers, rows);
}

/**
 * Generates an RGUHS / INC / KNC Inspection Readiness Summary CSV.
 */
export function buildInspectionSummaryCsv(state: CampusState): string {
  const headers = [
    'Institution',
    'Register No',
    'Student Name',
    'Program',
    'Academic Year',
    'Quota',
    'Theory %',
    'Clinical %',
    'Fee Balance (INR)',
    'Hall Ticket Status',
    'Docs Complete (of 6)',
  ];

  const rows = state.students.map((stu) => {
    const att = state.attendance.find((a) => a.studentId === stu.id);
    const elig = evaluateStudentEligibility(stu, att);
    const docCount = Object.values(stu.docs).filter(Boolean).length;
    return [
      SGITO_INSTITUTION.shortName,
      stu.registerNo,
      stu.name,
      stu.program,
      stu.academicYear,
      stu.quota,
      `${elig.theoryPercent}%`,
      `${elig.clinicalPercent}%`,
      elig.balanceDue,
      elig.status,
      `${docCount}/6`,
    ];
  });

  return toCsv(headers, rows);
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
