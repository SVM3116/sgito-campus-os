import QRCode from 'qrcode';

/**
 * Strips characters unsupported by PDF WinAnsi standard fonts (e.g., replaces ₹ with Rs.)
 * so StandardFonts.Helvetica never throws an encoding error.
 */
export function toWinAnsiSafe(text: string): string {
  return text
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[•·]/g, '|')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function formatPdfINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString('en-IN')}/-`;
}

export function computeVerificationHash(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1a2b3c4d;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  const hex = ((h1 >>> 0).toString(16).padStart(4, '0') + (h2 >>> 0).toString(16).padStart(4, '0'))
    .slice(0, 6)
    .toUpperCase();
  return `SGITO-HSH-${hex}`;
}

function base64ToUint8Array(base64: string): Uint8Array {
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return Uint8Array.from(Buffer.from(base64, 'base64'));
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return base64ToUint8Array(base64);
}

/**
 * Generates a PNG QR code image as raw Uint8Array bytes suitable for `pdfDoc.embedPng`.
 */
export async function generateQrPngBytes(payload: string): Promise<Uint8Array> {
  const dataUrl = await QRCode.toDataURL(payload, {
    width: 220,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f2744',
      light: '#ffffff',
    },
  });
  return dataUrlToBytes(dataUrl);
}

/**
 * Renders Kannada bilingual text onto an offscreen high-DPI canvas using browser native HarfBuzz shaping
 * so Indic conjuncts/ottaksharas render cleanly without broken vowel ligatures or tofu.
 * Returns null gracefully when running in headless Node/jsdom without a 2D canvas context.
 */
export function renderKannadaStripPngBytes(
  lines: readonly { text: string; fontSize: number; bold?: boolean; color?: string }[],
  width = 1120,
  height = 128,
): Uint8Array | null {
  if (
    typeof document === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, width - 2, height - 2);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let yCursor = lines.length === 1 ? height / 2 : 34;
    const step = lines.length > 1 ? (height - 46) / (lines.length - 1) : 0;

    for (const line of lines) {
      ctx.font = `${line.bold ? '700' : '500'} ${line.fontSize}px "Noto Sans Kannada", "Nirmala UI", "Tunga", sans-serif`;
      ctx.fillStyle = line.color ?? '#0f2744';
      ctx.fillText(line.text, width / 2, yCursor);
      yCursor += step;
    }

    const dataUrl = canvas.toDataURL('image/png');
    if (!dataUrl || !dataUrl.startsWith('data:image/png')) return null;
    return dataUrlToBytes(dataUrl);
  } catch {
    return null;
  }
}

export function triggerPdfDownload(bytes: Uint8Array, filename: string): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
