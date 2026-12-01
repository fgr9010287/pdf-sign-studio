// 无损 PDF 底层指令盖章导出：矢量贝塞尔曲线写入 + 中英混合渲染 + 原图片包装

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
 * 向原 PDF 指定页追加签名/文字/勾选底层操作符，不破坏原有表单、超链接与矢量文字
 */
export async function stampPdfDocument(pdfBytes, overlayItems, pageViewportTransforms) {
  if (!overlayItems.length) throw new Error('EMPTY_ITEMS');
  const doc = await openPdfDocument(pdfBytes);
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
    const color = item.rgbUnit || INK_COLORS.black.rgb;
    const ops = [pushGraphicsState()];

    const drawXImage = (embeddedImg, x, top, w, h) => {
      const mat = composeAffine(inv, [w, 0, 0, -h, x, top + h]);
      ops.push(concatTransformationMatrix(...mat), drawObject(page.node.newXObject('ImSig', embeddedImg.ref)));
    };

    if (item.kind === 'sig' || item.kind === 'hand') {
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
          // 二次贝塞尔曲线数学等价升阶为 PDF 原生三次贝塞尔曲线
          const c1x = a[0] + (2 / 3) * (q[0] - a[0]);
          const c1y = a[1] + (2 / 3) * (q[1] - a[1]);
          const c2x = b[0] + (2 / 3) * (q[0] - b[0]);
          const c2y = b[1] + (2 / 3) * (q[1] - b[1]);
          ops.push(
            setLineWidth(Math.max(0.52, seg.w * scale) * pdfUnit),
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
 * 生成内置演示单据 PDF（全部为虚构示例字段，方便一键体验自动识别签名栏、证件号栏与日期栏）
 */
export async function buildDemoPdfBytes() {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([595, 842]);
  const dark = rgb(0.12, 0.15, 0.22);
  const muted = rgb(0.45, 0.5, 0.57);
  const lineCol = rgb(0.82, 0.85, 0.9);

  const draw = (txt, x, y, size = 11, font = regular, color = dark) => page.drawText(txt, { x, y, size, font, color });

  draw('SERVICE AUTHORIZATION & CONFIRMATION', 58, 760, 18, bold);
  draw('Demo PDF generated locally in your browser (all details fictional).', 58, 738, 10, regular, muted);

  page.drawLine({ start: { x: 58, y: 720 }, end: { x: 537, y: 720 }, thickness: 0.8, color: lineCol });

  draw('Applicant Type:', 58, 690, 10, bold, muted);
  draw('Individual / Personal Filing', 160, 690, 11);
  draw('Document Scope:', 58, 666, 10, bold, muted);
  draw('Website & Mini-Program Compliance Undertaking', 160, 666, 11);

  draw('1. The undersigned confirms that all submitted materials are accurate and valid.', 58, 622, 11);
  draw('2. Any updates to contact details or service scope will be filed promptly.', 58, 598, 11);
  draw('3. This sample demonstrates automatic signature, ID number, and date detection.', 58, 574, 11);

  page.drawLine({ start: { x: 58, y: 540 }, end: { x: 537, y: 540 }, thickness: 0.8, color: lineCol });

  page.drawRectangle({ x: 58, y: 503, width: 11, height: 11, borderColor: dark, borderWidth: 0.9 });
  draw('I have read and agree to the terms above', 78, 504, 11);

  draw('Signature: ___________________________', 58, 436, 12);
  draw('ID Number: ___________________________', 58, 396, 12);
  draw('Date: __________________', 58, 356, 12);

  return doc.save();
}
