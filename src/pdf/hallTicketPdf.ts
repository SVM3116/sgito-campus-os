import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type {
  EligibilityResult,
  InternalMark,
  LanguageMode,
  Student,
} from '../types/campus';
import { BILINGUAL_LABELS, SGITO_INSTITUTION } from '../data/sgitoConfig';
import {
  computeVerificationHash,
  formatPdfINR,
  generateQrPngBytes,
  renderKannadaStripPngBytes,
  toWinAnsiSafe,
} from './pdfHelpers';

/**
 * Generates an A4 Digital Examination Hall Ticket PDF showing Theory & Clinical eligibility,
 * Fee No-Dues status, Internal Assessment marks, and QR verification code.
 */
export async function generateHallTicketPdf(
  student: Student,
  eligibility: EligibilityResult,
  marks: readonly InternalMark[],
  lang: LanguageMode = 'en',
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.059, 0.153, 0.267);
  const teal = rgb(0.051, 0.451, 0.467);
  const slate = rgb(0.28, 0.34, 0.41);
  const border = rgb(0.8, 0.85, 0.9);
  const green = rgb(0.082, 0.502, 0.239);
  const amber = rgb(0.706, 0.325, 0.035);

  page.drawRectangle({ x: 0, y: height - 26, width, height: 26, color: navy });
  page.drawText(
    'CONCEPTUAL ACADEMIC PROTOTYPE — Engineered by Manoj Kumar V (VTU) | Anonymized Sample Data Only',
    { x: 42, y: height - 17, size: 7.5, font: fontBold, color: rgb(0.95, 0.97, 0.99) },
  );

  page.drawRectangle({
    x: 32,
    y: 34,
    width: width - 64,
    height: height - 74,
    borderColor: border,
    borderWidth: 1.2,
  });

  let y = height - 60;
  page.drawText(toWinAnsiSafe(SGITO_INSTITUTION.instituteName.toUpperCase()), {
    x: 48,
    y,
    size: 11,
    font: fontBold,
    color: navy,
  });
  y -= 14;
  page.drawText(toWinAnsiSafe(`${SGITO_INSTITUTION.nursingCollegeName} | RGUHS & INC Examination Cell`), {
    x: 48,
    y,
    size: 8.5,
    font: fontBold,
    color: teal,
  });
  y -= 14;

  if (lang === 'bilingual') {
    const knBytes = renderKannadaStripPngBytes(
      [
        {
          text: `${BILINGUAL_LABELS.institutionHeader.kn} • ${BILINGUAL_LABELS.hallTicketHeader.kn}`,
          fontSize: 21,
          bold: true,
          color: '#0f2744',
        },
      ],
      1040,
      70,
    );
    if (knBytes) {
      const knImg = await doc.embedPng(knBytes);
      page.drawImage(knImg, { x: 48, y: y - 34, width: width - 96, height: 34 });
      y -= 44;
    }
  }

  page.drawRectangle({
    x: 48,
    y: y - 26,
    width: width - 96,
    height: 26,
    color: navy,
  });
  page.drawText('EXAMINATION HALL TICKET — RGUHS / INSTITUTIONAL ASSESSMENT', {
    x: 58,
    y: y - 17,
    size: 9.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  y -= 42;

  // Candidate Box + Photo Slot
  page.drawRectangle({
    x: 48,
    y: y - 92,
    width: width - 196,
    height: 92,
    borderColor: border,
    borderWidth: 0.9,
  });

  page.drawText(toWinAnsiSafe(`Candidate Name: ${student.name}`), {
    x: 58,
    y: y - 18,
    size: 9.5,
    font: fontBold,
    color: navy,
  });
  page.drawText(toWinAnsiSafe(`RGUHS Register No.: ${student.registerNo}`), {
    x: 58,
    y: y - 35,
    size: 9,
    font: fontBold,
    color: teal,
  });
  page.drawText(toWinAnsiSafe(`Program & Year: ${student.program} — ${student.academicYear}`), {
    x: 58,
    y: y - 52,
    size: 8.8,
    font: fontRegular,
    color: slate,
  });
  page.drawText(toWinAnsiSafe(`Admission No.: ${student.admissionNo} | ABC ID: ${student.abcId}`), {
    x: 58,
    y: y - 68,
    size: 8.2,
    font: fontRegular,
    color: slate,
  });
  page.drawText(toWinAnsiSafe(`Center: SGITO Examination Center, Jayanagar East, Bengaluru`), {
    x: 58,
    y: y - 83,
    size: 8,
    font: fontRegular,
    color: slate,
  });

  // Photo Box
  page.drawRectangle({
    x: width - 136,
    y: y - 92,
    width: 88,
    height: 92,
    borderColor: border,
    borderWidth: 1,
    color: rgb(0.97, 0.98, 0.99),
  });
  page.drawText('CANDIDATE', { x: width - 116, y: y - 42, size: 7.5, font: fontBold, color: slate });
  page.drawText('PHOTO', { x: width - 107, y: y - 54, size: 7.5, font: fontBold, color: slate });

  y -= 108;

  // Eligibility & Clearance Gate Box
  page.drawRectangle({
    x: 48,
    y: y - 58,
    width: width - 96,
    height: 58,
    color: rgb(0.96, 0.98, 0.99),
    borderColor: eligibility.status === 'Principal Override' ? amber : green,
    borderWidth: 1,
  });

  page.drawText(toWinAnsiSafe(`Hall Ticket Status: ${eligibility.status.toUpperCase()}`), {
    x: 58,
    y: y - 18,
    size: 9.2,
    font: fontBold,
    color: eligibility.status === 'Principal Override' ? amber : green,
  });
  page.drawText(
    toWinAnsiSafe(
      `Theory Attendance: ${eligibility.theoryPercent}% (Min 75%) | Clinical Hours: ${eligibility.clinicalPercent}% (Min 100%)`,
    ),
    { x: 58, y: y - 35, size: 8.3, font: fontRegular, color: navy },
  );
  page.drawText(
    toWinAnsiSafe(
      `Fee No-Dues Clearance: ${eligibility.feeCleared ? 'CLEARED' : `HOLD (${formatPdfINR(eligibility.balanceDue)})`}`,
    ),
    { x: 58, y: y - 49, size: 8.3, font: fontBold, color: teal },
  );

  y -= 76;

  // Subjects / Internal Marks Table
  page.drawRectangle({ x: 48, y: y - 22, width: width - 96, height: 22, color: navy });
  page.drawText('Code', { x: 56, y: y - 15, size: 8.3, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText('Subject / Practical Paper', {
    x: 118,
    y: y - 15,
    size: 8.3,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText('Theory IA', { x: 378, y: y - 15, size: 8.3, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText('Practical IA', { x: 458, y: y - 15, size: 8.3, font: fontBold, color: rgb(1, 1, 1) });

  y -= 22;
  const rows =
    marks.length > 0
      ? marks
      : [
          {
            id: 'default',
            studentId: student.id,
            subjectCode: 'SG-CORE-01',
            subjectName: `${student.program} Theory & Clinical Practical Paper`,
            theoryMax: 25,
            theoryScored: 20,
            practicalMax: 50,
            practicalScored: 42,
          },
        ];

  rows.forEach((mk) => {
    page.drawRectangle({
      x: 48,
      y: y - 22,
      width: width - 96,
      height: 22,
      borderColor: border,
      borderWidth: 0.6,
    });
    page.drawText(toWinAnsiSafe(mk.subjectCode), { x: 56, y: y - 15, size: 8.2, font: fontBold, color: navy });
    page.drawText(toWinAnsiSafe(mk.subjectName.slice(0, 44)), {
      x: 118,
      y: y - 15,
      size: 8.2,
      font: fontRegular,
      color: navy,
    });
    page.drawText(`${mk.theoryScored}/${mk.theoryMax}`, {
      x: 386,
      y: y - 15,
      size: 8.2,
      font: fontRegular,
      color: slate,
    });
    page.drawText(`${mk.practicalScored}/${mk.practicalMax}`, {
      x: 468,
      y: y - 15,
      size: 8.2,
      font: fontRegular,
      color: slate,
    });
    y -= 22;
  });

  // QR Verification Block at bottom
  const hash = computeVerificationHash(`${student.registerNo}|${eligibility.status}|${student.academicYear}`);
  const qrBytes = await generateQrPngBytes(
    JSON.stringify({
      type: 'HALL_TICKET',
      reg: student.registerNo,
      program: student.program,
      status: eligibility.status,
      hash,
    }),
  );
  const qrImg = await doc.embedPng(qrBytes);
  page.drawImage(qrImg, { x: 48, y: 74, width: 76, height: 76 });
  page.drawText(toWinAnsiSafe(`Verification Hash: ${hash}`), {
    x: 136,
    y: 120,
    size: 8.5,
    font: fontBold,
    color: teal,
  });
  page.drawText('Valid only with institutional photo ID at exam hall.', {
    x: 136,
    y: 104,
    size: 8,
    font: fontRegular,
    color: slate,
  });

  page.drawText('Controller / Principal (SGITO)', {
    x: 382,
    y: 88,
    size: 9,
    font: fontBold,
    color: navy,
  });

  return doc.save();
}
