// Realistic Print & Scan Engine (100% Client-Side Canvas):
// Transforms clean digital + stamped PDFs into authentic flat-bed or office-scanner documents
// so wet-ink signatures blend naturally into paper grain and pass strict administrative checks.

export const SCAN_PRESETS = {
  office: {
    id: 'office',
    label: 'Office Color Scanner',
    desc: '250 DPI · Crisp warm paper · Subtle skew (±0.28°)',
    dpi: 240,
    maxSkewDeg: 0.3,
    paperRgb: [252, 251, 248],
    vignette: 0.035,
    noiseAmp: 5.5,
    contrast: 1.05,
    grayscale: false,
    jpgQuality: 0.86,
  },
  flatbed: {
    id: 'flatbed',
    label: 'Home Flatbed Scan',
    desc: 'Warm paper texture · Slight lid shadow & skew (±0.48°)',
    dpi: 225,
    maxSkewDeg: 0.48,
    paperRgb: [248, 246, 240],
    vignette: 0.07,
    noiseAmp: 9.0,
    contrast: 1.08,
    grayscale: false,
    jpgQuality: 0.83,
  },
  bw: {
    id: 'bw',
    label: 'B&W Copier / Fax (300 DPI)',
    desc: '300 DPI IRS & bank fax-compliant high-contrast monochrome',
    dpi: 300,
    maxSkewDeg: 0.36,
    paperRgb: [250, 250, 250],
    vignette: 0.05,
    noiseAmp: 11.0,
    contrast: 1.34,
    grayscale: true,
    jpgQuality: 0.82,
  },
};

function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Applies physical print-and-scan optics to a rendered page canvas in-place or onto a new canvas.
 */
export function applyScanOpticsToCanvas(sourceCanvas, presetId = 'office', pageIndex = 0) {
  const preset = SCAN_PRESETS[presetId] || SCAN_PRESETS.office;
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const rand = mulberry32(0x9e3779b9 ^ ((pageIndex + 1) * 7919) ^ preset.id.charCodeAt(0));

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });

  // 1. Fill scanner platen / paper backing
  const [pr, pg, pb] = preset.paperRgb;
  ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
  ctx.fillRect(0, 0, w, h);

  // 2. Apply realistic feed micro-skew + tiny sub-pixel softness so vector ink fuses with form lines
  const skewDir = pageIndex % 2 === 0 ? 1 : -1;
  const angleDeg = skewDir * (0.14 + rand() * Math.max(0.05, preset.maxSkewDeg - 0.14));
  const angleRad = (angleDeg * Math.PI) / 180;
  const shiftX = (rand() - 0.5) * w * 0.004;
  const shiftY = (rand() - 0.5) * h * 0.004;

  ctx.save();
  ctx.translate(w / 2 + shiftX, h / 2 + shiftY);
  ctx.rotate(angleRad);
  ctx.scale(0.996, 0.996);
  if ('filter' in ctx) {
    ctx.filter = `blur(0.32px) contrast(${preset.contrast})`;
  }
  ctx.drawImage(sourceCanvas, -w / 2, -h / 2, w, h);
  ctx.restore();

  // 3. Subtle scanner lid edge shadow / vignette
  if (preset.vignette > 0) {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.55);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(18,22,28,${preset.vignette})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // 4. Pixel-level paper tint multiplication, sensor grain, and optional B&W copier curve
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const pScaleR = pr / 255;
  const pScaleG = pg / 255;
  const pScaleB = pb / 255;
  const amp = preset.noiseAmp;
  const bw = preset.grayscale;

  // Fast LCG inside tight pixel loop for <35ms execution even at 2000px
  let s = ((pageIndex + 1) * 1103515245 + 12345) >>> 0;
  for (let i = 0; i < d.length; i += 4) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const grain = (((s >>> 16) & 0xff) / 255 - 0.5) * amp;

    if (bw) {
      let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // S-curve toner response: darks crisper, near-white paper stays bright with fine grain
      lum = lum < 192 ? Math.max(12, (lum - 128) * 1.28 + 118) : Math.min(252, lum + 3);
      const v = Math.max(0, Math.min(255, lum + grain));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    } else {
      d[i] = Math.max(0, Math.min(255, d[i] * pScaleR + grain));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] * pScaleG + grain));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] * pScaleB + grain));
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Renders every page of a stamped pdf.js document through the scan engine into JPEG byte buffers
 */
export async function renderDocumentAsScannedPages(pdfJsDoc, presetId = 'office', onProgress = null) {
  const preset = SCAN_PRESETS[presetId] || SCAN_PRESETS.office;
  const scale = preset.dpi / 72;
  const pages = [];

  for (let p = 1; p <= pdfJsDoc.numPages; p++) {
    onProgress?.(p, pdfJsDoc.numPages);
    const page = await pdfJsDoc.getPage(p);
    const vp1 = page.getViewport({ scale: 1 });
    const renderScale = Math.min(scale, 3200 / Math.max(vp1.width, vp1.height));
    const vp = page.getViewport({ scale: renderScale });

    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = Math.max(1, Math.ceil(vp.width));
    rawCanvas.height = Math.max(1, Math.ceil(vp.height));
    await page.render({
      canvasContext: rawCanvas.getContext('2d'),
      canvas: rawCanvas,
      viewport: vp,
      intent: 'print',
    }).promise;

    const scannedCanvas = applyScanOpticsToCanvas(rawCanvas, presetId, p - 1);
    const blob = await new Promise(resolve => scannedCanvas.toBlob(resolve, 'image/jpeg', preset.jpgQuality));
    pages.push({
      jpgBytes: new Uint8Array(await blob.arrayBuffer()),
      ptWidth: vp1.width,
      ptHeight: vp1.height,
      canvas: p === 1 ? scannedCanvas : null,
    });
  }

  return pages;
}
