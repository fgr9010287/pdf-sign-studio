// Lossless PDF vector stamper + AcroForm flattening + Built-in US NDA & W-9 Tax Demo Generators

import {
  PDFDocument,
  StandardFonts,
  rgb,
  pushGraphicsState,
  popGraphicsState,
  setLineCap,
  setLineJoin,
  setLineWidth,
  setStrokingRgbColor,
  setFillingRgbColor,
  moveTo,
  lineTo,
  appendBezierCurve,
  stroke,
  LineCapStyle,
  LineJoinStyle,
  concatTransformationMatrix,
  drawObject,
  beginText,
  endText,
  setFontAndSize,
  showText,
} from '../vendor/pdf-lib/pdf-lib.esm.min.mjs';
import { toQuadraticSegments, INK_COLORS } from './ink-engine.js';

export class EncryptedPdfError extends Error {}

export function isAsciiPrintable(str) {
  return /^[\x20-\x7e]*$/.test(str);
}

function invertAffine([a, b, c, d, e, f]) {
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

function applyAffine(m, x, y) {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function composeAffine(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export async function openPdfDocument(bytes) {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (err) {
    if (/encrypt|password/i.test(`${err?.name} ${err?.message}`)) {
      throw new EncryptedPdfError('PDF is password protected');
    }
    throw err;
  }
}

export async function wrapImageBytesAsPdf(imgBytes, mimeType, width, height) {
  const doc = await PDFDocument.create();
  const embedded = mimeType === 'image/png'
    ? await doc.embedPng(imgBytes)
    : await doc.embedJpg(imgBytes);
  const scale = Math.min(1, 842 / Math.max(width, height));
  const page = doc.addPage([width * scale, height * scale]);
  page.drawImage(embedded, { x: 0, y: 0, width: width * scale, height: height * scale });
  return doc.save();
}

/**
 * Stamps vector Bezier handwriting, initials, text, and checkmarks onto the PDF.
 * Optionally flattens interactive AcroForm fields first to lock against tampering.
 */
export async function stampPdfDocument(pdfBytes, overlayItems, pageViewportTransforms, options = {}) {
  if (!overlayItems.length) throw new Error('EMPTY_ITEMS');
  const doc = await openPdfDocument(pdfBytes);

  if (options.flattenForms) {
    try {
      doc.getForm().flatten();
    } catch {
      // Safe fallback when PDF contains non-standard or empty form dictionaries
    }
  }

  const segCache = new Map();
  const pngCache = new Map();
  let helveticaFont = null;

  const getSegs = sig => {
    if (!segCache.has(sig)) segCache.set(sig, toQuadraticSegments(sig.strokes));
    return segCache.get(sig);
  };
  const getEmbeddedPng = async (keyObj, bytes) => {
    if (!pngCache.has(keyObj)) pngCache.set(keyObj, await doc.embedPng(bytes));
    return pngCache.get(keyObj);
  };

  for (const item of overlayItems) {
    const page = doc.getPage(item.page);
    const inv = invertAffine(pageViewportTransforms[item.page]);
    const pdfUnit = Math.hypot(inv[0], inv[1]);
    const color = item.rgbUnit || INK_COLORS.blue.rgb;
    const ops = [pushGraphicsState()];

    const drawXImage = (embeddedImg, x, top, w, h) => {
      const mat = composeAffine(inv, [w, 0, 0, -h, x, top + h]);
      ops.push(concatTransformationMatrix(...mat), drawObject(page.node.newXObject('ImSig', embeddedImg.ref)));
    };

    if (item.kind === 'sig' || item.kind === 'initials' || item.kind === 'hand') {
      const sig = item.sig;
      if (!sig) throw new Error('MISSING_SIGNATURE');
      const scale = item.w / sig.width;
      const top = item.bottom - sig.height * scale;

      if (sig.pngBytes) {
        const img = await getEmbeddedPng(sig, sig.pngBytes);
        drawXImage(img, item.x, top, item.w, sig.height * scale);
      } else {
        const toPdfPt = ([px, py]) => applyAffine(inv, item.x + px * scale, top + py * scale);
        const sigColor = sig.rgbUnit || color;
        ops.push(
          setLineCap(LineCapStyle.Round),
          setLineJoin(LineJoinStyle.Round),
          setStrokingRgbColor(sigColor[0], sigColor[1], sigColor[2]),
        );
        for (const seg of getSegs(sig)) {
          const a = toPdfPt(seg.p0);
          const q = toPdfPt(seg.ctrl);
          const b = toPdfPt(seg.p1);
          const c1x = a[0] + (2 / 3) * (q[0] - a[0]);
          const c1y = a[1] + (2 / 3) * (q[1] - a[1]);
          const c2x = b[0] + (2 / 3) * (q[0] - b[0]);
          const c2y = b[1] + (2 / 3) * (q[1] - b[1]);
          ops.push(
            setLineWidth(Math.max(0.5, seg.w * scale) * pdfUnit),
            moveTo(a[0], a[1]),
            appendBezierCurve(c1x, c1y, c2x, c2y, b[0], b[1]),
            stroke(),
          );
        }
      }
    } else if (item.kind === 'text') {
      if (!item.value?.trim()) continue;
      if (item.rasterPng) {
        const img = await doc.embedPng(item.rasterPng.bytes);
        drawXImage(img, item.x, item.bottom - item.rasterPng.h, item.rasterPng.w, item.rasterPng.h);
      } else {
        helveticaFont ??= await doc.embedFont(StandardFonts.Helvetica);
        const baseline = item.bottom - item.size * 0.28;
        const mat = composeAffine(inv, [1, 0, 0, -1, item.x, baseline]);
        ops.push(
          concatTransformationMatrix(...mat),
          setFillingRgbColor(color[0], color[1], color[2]),
          beginText(),
          setFontAndSize(page.node.newFontDictionary('Fhv', helveticaFont.ref), item.size),
          showText(helveticaFont.encodeText(item.value)),
          endText(),
        );
      }
    } else if (item.kind === 'check') {
      const s = item.size;
      const top = item.bottom - s;
      const pt = (u, v) => applyAffine(inv, item.x + u * s, top + v * s);
      ops.push(
        setLineCap(LineCapStyle.Round),
        setLineJoin(LineJoinStyle.Round),
        setStrokingRgbColor(color[0], color[1], color[2]),
        setLineWidth(s * 0.13 * pdfUnit),
        moveTo(...pt(0.14, 0.55)),
        lineTo(...pt(0.41, 0.81)),
        lineTo(...pt(0.88, 0.18)),
        stroke(),
      );
    }

    ops.push(popGraphicsState());
    page.pushOperators(...ops);
  }

  return doc.save({ updateFieldAppearances: false });
}

/**
 * Assembles rasterized JPEG page buffers into a clean scanned-look PDFDocument
 */
export async function buildRasterizedScanPdf(scannedPages) {
  const doc = await PDFDocument.create();
  for (const sp of scannedPages) {
    const img = await doc.embedJpg(sp.jpgBytes);
    const page = doc.addPage([sp.ptWidth, sp.ptHeight]);
    page.drawImage(img, { x: 0, y: 0, width: sp.ptWidth, height: sp.ptHeight });
  }
  return doc.save();
}

/**
 * Generates authentic US/EU demo PDFs locally:
 * - 'nda': 2-Page Mutual NDA (tests multi-party roles, per-page Initials, Signature, split MM/DD/YYYY)
 * - 'w9' : 1-Page Tax & Wire Verification Form (tests interactive AcroForm fields, SSN/EIN, checkboxes, wet-ink signature)
 */
export async function buildDemoPdfBytes(kind = 'nda') {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const dark = rgb(0.11, 0.14, 0.2);
  const muted = rgb(0.42, 0.47, 0.55);
  const lineCol = rgb(0.78, 0.82, 0.88);

  if (kind === 'w9') {
    const page = doc.addPage([612, 792]); // US Letter
    const form = doc.getForm();
    const draw = (txt, x, y, size = 10.5, font = regular, color = dark) => page.drawText(txt, { x, y, size, font, color });

    draw('FORM W-9 / VENDOR TAX & WIRE VERIFICATION (SAMPLE)', 48, 738, 15, bold);
    draw('Sample interactive form generated locally in your browser. Do not enter real SSNs when testing.', 48, 720, 9.5, regular, muted);
    page.drawLine({ start: { x: 48, y: 708 }, end: { x: 564, y: 708 }, thickness: 1, color: dark });

    draw('1. Legal Name (as shown on your income tax return):', 48, 684, 9.5, bold);
    const nameField = form.createTextField('Legal_Name');
    nameField.addToPage(page, { x: 48, y: 658, width: 516, height: 20, borderWidth: 0.8 });

    draw('2. Business Name / Disregarded Entity Name (if different from above):', 48, 636, 9.5, bold);
    const bizField = form.createTextField('Business_Name');
    bizField.addToPage(page, { x: 48, y: 610, width: 516, height: 20, borderWidth: 0.8 });

    draw('3. Federal Tax Classification (check appropriate box):', 48, 586, 9.5, bold);
    const cb1 = form.createCheckBox('Individual_or_Sole_Proprietor');
    cb1.addToPage(page, { x: 48, y: 564, width: 13, height: 13, borderWidth: 0.9 });
    draw('Individual / Sole Proprietor', 67, 567, 10);

    const cb2 = form.createCheckBox('LLC');
    cb2.addToPage(page, { x: 226, y: 564, width: 13, height: 13, borderWidth: 0.9 });
    draw('Limited Liability Company (LLC)', 245, 567, 10);

    const cb3 = form.createCheckBox('Corporation');
    cb3.addToPage(page, { x: 422, y: 564, width: 13, height: 13, borderWidth: 0.9 });
    draw('C / S Corporation', 441, 567, 10);

    page.drawLine({ start: { x: 48, y: 546 }, end: { x: 564, y: 546 }, thickness: 0.7, color: lineCol });

    draw('Part I — Taxpayer Identification Number (TIN)', 48, 524, 11, bold);
    draw('SSN: __________________________', 48, 496, 11);
    draw('or   EIN: __________________________', 290, 496, 11);

    page.drawLine({ start: { x: 48, y: 472 }, end: { x: 564, y: 472 }, thickness: 0.7, color: lineCol });

    draw('Part II — Certification (Wet-Ink Signature Required by Compliance)', 48, 448, 11, bold);
    draw('Under penalties of perjury, I certify that the number shown on this form is my correct taxpayer', 48, 426, 10);
    draw('identification number and I am not subject to backup withholding.', 48, 411, 10);

    draw('Sign Here — Signature: ____________________________________', 48, 352, 11.5, bold);
    draw('Date: ____/____/________', 418, 352, 11.5);
    draw('Printed Name: ___________________________', 48, 312, 11);

    return doc.save();
  }

  // Default: 2-Page Mutual Non-Disclosure Agreement (US Letter)
  const p1 = doc.addPage([612, 792]);
  const p2 = doc.addPage([612, 792]);
  const d1 = (txt, x, y, size = 10.5, font = regular, color = dark) => p1.drawText(txt, { x, y, size, font, color });
  const d2 = (txt, x, y, size = 10.5, font = regular, color = dark) => p2.drawText(txt, { x, y, size, font, color });

  d1('MUTUAL NON-DISCLOSURE AGREEMENT (SAMPLE)', 54, 734, 16, bold);
  d1('2-page demo agreement generated locally in browser memory — tests Initials, Party matching & Scanned Export.', 54, 715, 9.2, regular, muted);
  p1.drawLine({ start: { x: 54, y: 702 }, end: { x: 558, y: 702 }, thickness: 0.9, color: lineCol });

  d1('1. Purpose. Disclosing Party and Receiving Party wish to explore a potential business engagement', 54, 672, 10.5);
  d1('   and may disclose confidential technical, financial, and product roadmap materials.', 54, 655, 10.5);
  d1('2. Confidentiality Obligations. Each party agrees to hold all Confidential Information in strict', 54, 624, 10.5);
  d1('   confidence and not disclose it to any third party without prior written consent.', 54, 607, 10.5);
  d1('3. Local-First Notice. Try adding your Initials below and clicking "Stamp on All Pages" to initial', 54, 576, 10.5);
  d1('   every page at once, or switch Export to "Realistic Print & Scan" for a physical scanner look.', 54, 559, 10.5);

  p1.drawLine({ start: { x: 54, y: 92 }, end: { x: 558, y: 92 }, thickness: 0.6, color: lineCol });
  d1('Page 1 of 2', 54, 72, 9.5, regular, muted);
  d1('Initials: __________', 438, 72, 10.5);

  d2('4. Term & Return of Materials. Obligations under this Agreement remain in effect for three (3) years', 54, 724, 10.5);
  d2('   from the Effective Date. Upon request, all copies of Confidential Information shall be destroyed.', 54, 707, 10.5);
  d2('5. Governing Law. This Agreement shall be governed by the laws of the State of Delaware.', 54, 676, 10.5);
  p2.drawLine({ start: { x: 54, y: 650 }, end: { x: 558, y: 650 }, thickness: 0.8, color: lineCol });

  d2('IN WITNESS WHEREOF, the parties have executed this Mutual NDA as of the dates handwritten below:', 54, 624, 10.5, bold);

  d2('Disclosing Party', 54, 580, 11.5, bold);
  d2('Disclosing Party Signature: __________________________', 54, 544, 11);
  d2('Printed Name: ___________________________', 54, 510, 11);
  d2('Date: ____/____/________', 54, 476, 11);

  d2('Receiving Party', 54, 412, 11.5, bold);
  d2('Receiving Party Signature: __________________________', 54, 376, 11);
  d2('Printed Name: ___________________________', 54, 342, 11);
  d2('Date: ____/____/________', 54, 308, 11);

  p2.drawLine({ start: { x: 54, y: 92 }, end: { x: 558, y: 92 }, thickness: 0.6, color: lineCol });
  d2('Page 2 of 2', 54, 72, 9.5, regular, muted);
  d2('Initials: __________', 438, 72, 10.5);

  return doc.save();
}
