import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { LanguageMode, VisitingCollegeBatch } from '../types/campus';
import { BILINGUAL_LABELS, SGITO_INSTITUTION } from '../data/sgitoConfig';
import {
  computeVerificationHash,
  generateQrPngBytes,
  renderKannadaStripPngBytes,
  toWinAnsiSafe,
} from './pdfHelpers';

/**
 * Generates an A4 Clinical Posting Completion Certificate PDF with QR verification
 * for visiting college batches ('Other College Clinical Posting') or regular rotations.
 */
export async function generatePostingCertPdf(
  batch: VisitingCollegeBatch,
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
  const border = rgb(0.75, 0.82, 0.89);

  // Top Prototype Banner
  page.drawRectangle({ x: 0, y: height - 26, width, height: 26, color: navy });
  page.drawText(
    'CONCEPTUAL ACADEMIC PROTOTYPE — Engineered by Manoj Kumar V (VTU) | Anonymized Sample Data Only',
    { x: 42, y: height - 17, size: 7.5, font: fontBold, color: rgb(0.95, 0.97, 0.99) },
  );

  // Certificate Double Border
  page.drawRectangle({
    x: 30,
    y: 34,
    width: width - 60,
    height: height - 74,
    borderColor: navy,
    borderWidth: 1.8,
  });
  page.drawRectangle({
    x: 36,
    y: 40,
    width: width - 72,
    height: height - 86,
    borderColor: teal,
    borderWidth: 0.7,
  });

  let y = height - 74;

  page.drawText(toWinAnsiSafe(SGITO_INSTITUTION.instituteName.toUpperCase()), {
    x: 54,
    y,
    size: 11.5,
    font: fontBold,
    color: navy,
  });
  y -= 15;
  page.drawText(toWinAnsiSafe(`${SGITO_INSTITUTION.nursingCollegeName} | ${SGITO_INSTITUTION.address}`), {
    x: 54,
    y,
    size: 8.2,
    font: fontRegular,
    color: slate,
  });
  y -= 14;

  if (lang === 'bilingual') {
    const knBytes = renderKannadaStripPngBytes(
      [
        {
          text: `${BILINGUAL_LABELS.institutionHeader.kn}`,
          fontSize: 22,
          bold: true,
          color: '#0f2744',
        },
        {
          text: `${BILINGUAL_LABELS.postingCertHeader.kn}`,
          fontSize: 18,
          bold: true,
          color: '#0d7377',
        },
      ],
      1020,
      90,
    );
    if (knBytes) {
      const knImg = await doc.embedPng(knBytes);
      page.drawImage(knImg, { x: 54, y: y - 42, width: width - 108, height: 42 });
      y -= 56;
    } else {
      y -= 10;
    }
  } else {
    y -= 10;
  }

  // Title Band
  page.drawRectangle({
    x: 54,
    y: y - 34,
    width: width - 108,
    height: 34,
    color: rgb(0.94, 0.97, 0.98),
    borderColor: border,
    borderWidth: 1,
  });
  page.drawText('CLINICAL POSTING COMPLETION CERTIFICATE', {
    x: 118,
    y: y - 21,
    size: 12.5,
    font: fontBold,
    color: navy,
  });

  y -= 58;
  page.drawText(toWinAnsiSafe(`Certificate No: ${batch.certificateId}`), {
    x: 54,
    y,
    size: 9.5,
    font: fontBold,
    color: teal,
  });
  page.drawText(toWinAnsiSafe(`Posting Ward: ${batch.assignedWard}`), {
    x: 330,
    y,
    size: 9.5,
    font: fontBold,
    color: navy,
  });

  y -= 32;
  const bodyLines = [
    `This is to certify that the visiting clinical batch from ${batch.collegeName},`,
    `enrolled under ${batch.program} (Batch Size: ${batch.studentCount} students;`,
    `Lead Candidate: ${batch.leadStudentName}, Reg No: ${batch.leadRegisterNo}),`,
    `has successfully completed their scheduled clinical posting at ${SGITO_INSTITUTION.instituteName}`,
    `in the ${batch.assignedWard} unit from ${batch.startDate} to ${batch.endDate}`,
    `for a total verified duration of ${batch.totalHours} clinical hours.`,
  ];

  for (const line of bodyLines) {
    page.drawText(toWinAnsiSafe(line), {
      x: 54,
      y,
      size: 10,
      font: fontRegular,
      color: navy,
    });
    y -= 18;
  }

  y -= 16;

  // Compliance Matrix Box
  page.drawRectangle({
    x: 54,
    y: y - 94,
    width: width - 108,
    height: 94,
    borderColor: border,
    borderWidth: 1,
    color: rgb(0.975, 0.985, 0.995),
  });

  page.drawText('CLEARANCE & VERIFICATION CHECKLIST', {
    x: 68,
    y: y - 18,
    size: 8.8,
    font: fontBold,
    color: navy,
  });
  page.drawText(
    toWinAnsiSafe(`College NOC Verification: ${batch.nocVerified ? 'VERIFIED' : 'PENDING'}`),
    { x: 68, y: y - 38, size: 8.8, font: fontRegular, color: slate },
  );
  page.drawText(
    toWinAnsiSafe(`Hep-B & Immunization Clearance: ${batch.hepBVerified ? 'VERIFIED' : 'PENDING'}`),
    { x: 68, y: y - 54, size: 8.8, font: fontRegular, color: slate },
  );
  page.drawText(
    toWinAnsiSafe(`Coordinator: ${batch.coordinatorName}`),
    { x: 68, y: y - 70, size: 8.8, font: fontRegular, color: slate },
  );
  page.drawText(
    toWinAnsiSafe(`Linked Fee Receipt ID: ${batch.linkedReceiptId || 'Pending Counter Entry'}`),
    { x: 68, y: y - 84, size: 8.8, font: fontBold, color: teal },
  );

  // QR Code
  const hash = computeVerificationHash(`${batch.certificateId}|${batch.collegeName}|${batch.totalHours}`);
  const qrBytes = await generateQrPngBytes(
    JSON.stringify({
      type: 'CLINICAL_POSTING_CERT',
      certId: batch.certificateId,
      college: batch.collegeName,
      ward: batch.assignedWard,
      hours: batch.totalHours,
      hash,
    }),
  );
  const qrImg = await doc.embedPng(qrBytes);
  page.drawImage(qrImg, { x: width - 150, y: y - 88, width: 78, height: 78 });

  y -= 160;

  page.drawText('___________________________', { x: 54, y, size: 9, font: fontRegular, color: slate });
  page.drawText('___________________________', { x: 350, y, size: 9, font: fontRegular, color: slate });
  y -= 15;
  page.drawText('Clinical Supervisor (SGITO)', { x: 54, y, size: 9, font: fontBold, color: navy });
  page.drawText('Director / Principal (SGITO)', { x: 350, y, size: 9, font: fontBold, color: navy });

  page.drawText(toWinAnsiSafe(`Digital Fingerprint: ${hash} | Generated via SGITO Campus OS Prototype`), {
    x: 54,
    y: 56,
    size: 7.5,
    font: fontRegular,
    color: slate,
  });

  return doc.save();
}
