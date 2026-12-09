import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import type { FeeReceipt, LanguageMode } from '../types/campus';
import {
  BILINGUAL_LABELS,
  FEE_HEAD_CONFIG,
  ALL_PROGRAMS,
  SGITO_INSTITUTION,
} from '../data/sgitoConfig';
import {
  formatPdfINR,
  generateQrPngBytes,
  renderKannadaStripPngBytes,
  toWinAnsiSafe,
} from './pdfHelpers';

/**
 * Generates an A4 Vector PDF Digital Fee Receipt with embedded QR verification code,
 * all 6 SGITO fee heads, course indicator boxes, optional Kannada bilingual banner,
 * and automatic VOIDED diagonal stamp when voided.
 */
export async function generateReceiptPdf(
  receipt: FeeReceipt,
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
  const border = rgb(0.82, 0.86, 0.91);
  const bgTint = rgb(0.957, 0.969, 0.984);
  const red = rgb(0.725, 0.11, 0.11);
  const green = rgb(0.082, 0.502, 0.239);

  // Top Prototype Banner
  page.drawRectangle({
    x: 0,
    y: height - 26,
    width,
    height: 26,
    color: navy,
  });
  page.drawText(
    toWinAnsiSafe(
      'CONCEPTUAL ACADEMIC PROTOTYPE — Engineered by Manoj Kumar V (VTU) | Anonymized Sample Data Only',
    ),
    {
      x: 42,
      y: height - 17,
      size: 7.5,
      font: fontBold,
      color: rgb(0.94, 0.96, 0.98),
    },
  );

  // Outer Frame
  page.drawRectangle({
    x: 32,
    y: 34,
    width: width - 64,
    height: height - 74,
    borderColor: border,
    borderWidth: 1.2,
  });

  let cursorY = height - 60;

  // Institutional Header
  page.drawText(toWinAnsiSafe(SGITO_INSTITUTION.instituteName.toUpperCase()), {
    x: 46,
    y: cursorY,
    size: 11.5,
    font: fontBold,
    color: navy,
  });
  cursorY -= 15;

  page.drawText(toWinAnsiSafe(`${SGITO_INSTITUTION.nursingCollegeName} | ${SGITO_INSTITUTION.governanceType}`), {
    x: 46,
    y: cursorY,
    size: 8.5,
    font: fontBold,
    color: teal,
  });
  cursorY -= 13;

  page.drawText(toWinAnsiSafe(`${SGITO_INSTITUTION.address} | Tel: ${SGITO_INSTITUTION.helpline} | Web: ${SGITO_INSTITUTION.website}`), {
    x: 46,
    y: cursorY,
    size: 7.5,
    font: fontRegular,
    color: slate,
  });
  cursorY -= 12;

  // Optional Kannada Bilingual Strip
  if (lang === 'bilingual') {
    const knBytes = renderKannadaStripPngBytes(
      [
        {
          text: `${BILINGUAL_LABELS.institutionHeader.kn} • ${BILINGUAL_LABELS.nursingWingHeader.kn}`,
          fontSize: 22,
          bold: true,
          color: '#0f2744',
        },
        {
          text: `${BILINGUAL_LABELS.receiptHeader.kn} — ${BILINGUAL_LABELS.affiliationSubtitle.kn}`,
          fontSize: 17,
          bold: false,
          color: '#0d7377',
        },
      ],
      1040,
      92,
    );
    if (knBytes) {
      const knImage = await doc.embedPng(knBytes);
      const imgH = 42;
      const imgW = width - 92;
      page.drawImage(knImage, {
        x: 46,
        y: cursorY - imgH,
        width: imgW,
        height: imgH,
      });
      cursorY -= imgH + 10;
    } else {
      page.drawText('[Bilingual Kannada Header Enabled]', {
        x: 46,
        y: cursorY - 10,
        size: 8,
        font: fontBold,
        color: teal,
      });
      cursorY -= 18;
    }
  } else {
    cursorY -= 6;
  }

  // Receipt Title Bar
  page.drawRectangle({
    x: 46,
    y: cursorY - 26,
    width: width - 92,
    height: 26,
    color: bgTint,
    borderColor: border,
    borderWidth: 0.8,
  });

  page.drawText(
    lang === 'bilingual'
      ? 'OFFICIAL DIGITAL FEE RECEIPT (BILINGUAL)'
      : 'OFFICIAL DIGITAL FEE RECEIPT',
    {
      x: 56,
      y: cursorY - 17,
      size: 10,
      font: fontBold,
      color: navy,
    },
  );

  page.drawText(toWinAnsiSafe(`Receipt No: ${receipt.receiptNo}`), {
    x: 340,
    y: cursorY - 17,
    size: 9.5,
    font: fontBold,
    color: receipt.status === 'Voided' ? red : teal,
  });

  cursorY -= 42;

  // Date & FY row
  const dateDisplay = receipt.dateISO.slice(0, 10);
  page.drawText(toWinAnsiSafe(`Date: ${dateDisplay}`), {
    x: 46,
    y: cursorY,
    size: 9,
    font: fontRegular,
    color: slate,
  });
  page.drawText(toWinAnsiSafe(`Financial Year: ${SGITO_INSTITUTION.financialYear}`), {
    x: 230,
    y: cursorY,
    size: 9,
    font: fontRegular,
    color: slate,
  });
  page.drawText(
    toWinAnsiSafe(`Status: ${receipt.status.toUpperCase()} (${receipt.reconciliationStatus})`),
    {
      x: 380,
      y: cursorY,
      size: 8.5,
      font: fontBold,
      color: receipt.status === 'Voided' ? red : green,
    },
  );

  cursorY -= 18;

  // Student Details Box
  const stuBoxHeight = receipt.otherCollegeName ? 98 : 82;
  page.drawRectangle({
    x: 46,
    y: cursorY - stuBoxHeight,
    width: width - 92,
    height: stuBoxHeight,
    borderColor: border,
    borderWidth: 0.9,
  });

  page.drawText(toWinAnsiSafe(`Student / Candidate: ${receipt.studentName}`), {
    x: 56,
    y: cursorY - 18,
    size: 9.5,
    font: fontBold,
    color: navy,
  });
  page.drawText(toWinAnsiSafe(`Register / ID: ${receipt.registerNo}`), {
    x: 365,
    y: cursorY - 18,
    size: 9,
    font: fontBold,
    color: navy,
  });

  page.drawText(toWinAnsiSafe(`Academic Year / Term: ${receipt.academicYear}`), {
    x: 56,
    y: cursorY - 36,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // Program checkboxes matching SGITO bill book format
  const programChunks = ALL_PROGRAMS.map((p) =>
    p === receipt.program ? `[X] ${p}` : `[ ] ${p}`,
  );
  page.drawText(toWinAnsiSafe(`Program: ${programChunks.slice(0, 4).join('   ')}`), {
    x: 56,
    y: cursorY - 54,
    size: 7.8,
    font: fontRegular,
    color: navy,
  });
  page.drawText(toWinAnsiSafe(`         ${programChunks.slice(4).join('   ')}`), {
    x: 56,
    y: cursorY - 68,
    size: 7.8,
    font: fontRegular,
    color: navy,
  });

  if (receipt.otherCollegeName) {
    page.drawText(toWinAnsiSafe(`Other College (Clinical Posting): ${receipt.otherCollegeName}`), {
      x: 56,
      y: cursorY - 86,
      size: 8.3,
      font: fontBold,
      color: teal,
    });
  }

  cursorY -= stuBoxHeight + 18;

  // Fee Breakdown Table Header
  page.drawRectangle({
    x: 46,
    y: cursorY - 22,
    width: width - 92,
    height: 22,
    color: navy,
  });
  page.drawText('Sl.', { x: 56, y: cursorY - 15, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText('Particulars / Description of Fee', {
    x: 92,
    y: cursorY - 15,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText('Amount (INR)', {
    x: 446,
    y: cursorY - 15,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  cursorY -= 22;

  FEE_HEAD_CONFIG.forEach((head, idx) => {
    const rowH = 22;
    const val = receipt.fees[head.key];
    page.drawRectangle({
      x: 46,
      y: cursorY - rowH,
      width: width - 92,
      height: rowH,
      color: idx % 2 === 0 ? rgb(1, 1, 1) : bgTint,
      borderColor: border,
      borderWidth: 0.6,
    });
    page.drawText(`${idx + 1}`, {
      x: 58,
      y: cursorY - 15,
      size: 8.5,
      font: fontRegular,
      color: slate,
    });
    page.drawText(toWinAnsiSafe(head.label.en), {
      x: 92,
      y: cursorY - 15,
      size: 8.8,
      font: val > 0 ? fontBold : fontRegular,
      color: navy,
    });
    page.drawText(val > 0 ? formatPdfINR(val) : '---', {
      x: 446,
      y: cursorY - 15,
      size: 8.8,
      font: val > 0 ? fontBold : fontRegular,
      color: val > 0 ? navy : slate,
    });
    cursorY -= rowH;
  });

  // Total Row
  page.drawRectangle({
    x: 46,
    y: cursorY - 26,
    width: width - 92,
    height: 26,
    color: bgTint,
    borderColor: navy,
    borderWidth: 1,
  });
  page.drawText(toWinAnsiSafe(`Total (in words): ${receipt.amountInWords}`), {
    x: 56,
    y: cursorY - 17,
    size: 8.3,
    font: fontBold,
    color: navy,
  });
  page.drawText(toWinAnsiSafe(`TOTAL: ${formatPdfINR(receipt.totalAmount)}`), {
    x: 410,
    y: cursorY - 17,
    size: 9.5,
    font: fontBold,
    color: teal,
  });

  cursorY -= 42;

  // Payment, Verification & QR Code Box
  const qrPayload = JSON.stringify({
    inst: 'SGITO',
    receiptNo: receipt.receiptNo,
    reg: receipt.registerNo,
    amt: receipt.totalAmount,
    utr: receipt.utrNumber ?? 'CASH',
    hash: receipt.verificationHash,
    status: receipt.status,
  });
  const qrBytes = await generateQrPngBytes(qrPayload);
  const qrImg = await doc.embedPng(qrBytes);

  const payBoxH = 112;
  page.drawRectangle({
    x: 46,
    y: cursorY - payBoxH,
    width: width - 92,
    height: payBoxH,
    borderColor: border,
    borderWidth: 0.9,
  });

  page.drawText('PAYMENT & DIGITAL VERIFICATION DETAILS', {
    x: 56,
    y: cursorY - 16,
    size: 8.5,
    font: fontBold,
    color: navy,
  });
  page.drawText(toWinAnsiSafe(`Mode of Payment: ${receipt.paymentMode}`), {
    x: 56,
    y: cursorY - 34,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(toWinAnsiSafe(`UTR / Ref No.: ${receipt.utrNumber || 'N/A (Cash Counter)'}`), {
    x: 56,
    y: cursorY - 49,
    size: 8.5,
    font: fontBold,
    color: navy,
  });
  page.drawText(toWinAnsiSafe(`Bank / Terminal: ${receipt.bankName || SGITO_INSTITUTION.bankBranch}`), {
    x: 56,
    y: cursorY - 64,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(
    toWinAnsiSafe(`Received By: ${receipt.receivedByName} (${receipt.receivedByEmpId})`),
    {
      x: 56,
      y: cursorY - 79,
      size: 8.5,
      font: fontRegular,
      color: slate,
    },
  );
  page.drawText(toWinAnsiSafe(`Verification Hash: ${receipt.verificationHash}`), {
    x: 56,
    y: cursorY - 95,
    size: 8.5,
    font: fontBold,
    color: teal,
  });

  // Embedded QR Code on right
  page.drawImage(qrImg, {
    x: width - 144,
    y: cursorY - 96,
    width: 82,
    height: 82,
  });
  page.drawText('Scan QR to Verify', {
    x: width - 138,
    y: cursorY - 106,
    size: 7,
    font: fontBold,
    color: slate,
  });

  cursorY -= payBoxH + 18;

  if (receipt.status === 'Voided') {
    page.drawRectangle({
      x: 46,
      y: cursorY - 34,
      width: width - 92,
      height: 34,
      color: rgb(0.996, 0.949, 0.949),
      borderColor: red,
      borderWidth: 1,
    });
    page.drawText(
      toWinAnsiSafe(`VOIDED RECEIPT — Reason: ${receipt.voidReason || 'Administrative reversal'}`),
      {
        x: 56,
        y: cursorY - 21,
        size: 8.5,
        font: fontBold,
        color: red,
      },
    );
    cursorY -= 46;

    // Diagonal VOIDED watermark
    page.drawText('VOIDED', {
      x: 165,
      y: 360,
      size: 72,
      font: fontBold,
      color: rgb(0.85, 0.15, 0.15),
      opacity: 0.24,
      rotate: degrees(32),
    });
  }

  // Footer Notes
  page.drawText('Notes:', { x: 46, y: 92, size: 8, font: fontBold, color: navy });
  page.drawText('1. Fees once paid are non-refundable as per institutional rules.', {
    x: 46,
    y: 80,
    size: 7.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(
    '2. Digitally verified via QR code & immutable SGITO audit hash; physical ink seal is optional.',
    { x: 46, y: 68, size: 7.5, font: fontRegular, color: slate },
  );
  page.drawText(
    '3. Prototype receipt generated by SGITO Campus OS (Manoj Kumar V, VTU) — Anonymized Sample Data.',
    { x: 46, y: 56, size: 7.5, font: fontRegular, color: slate },
  );

  return doc.save();
}
