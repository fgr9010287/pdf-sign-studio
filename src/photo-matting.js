// Handwritten paper signature photo extractor:
// Uses a 2D Summed-Area Table (integral image) to remove uneven lighting & phone shadows locally,
// with real-time ink contrast / weight adjustment.

export function preparePhotoContrastField(rgba, width, height) {
  const total = width * height;
  const lum = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    lum[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  }

  const stride = width + 1;
  const sat = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += lum[y * width + x];
      sat[(y + 1) * stride + (x + 1)] = sat[y * stride + (x + 1)] + rowSum;
    }
  }

  const radius = Math.max(8, Math.round(Math.max(width, height) / 24));
  const delta = new Float32Array(total);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius), y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius), x1 = Math.min(width, x + radius + 1);
      const area = (x1 - x0) * (y1 - y0);
      const localSum = sat[y1 * stride + x1] - sat[y0 * stride + x1] - sat[y1 * stride + x0] + sat[y0 * stride + x0];
      delta[y * width + x] = localSum / area - lum[y * width + x];
    }
  }

  return { delta, width, height };
}

/**
 * Extracts cropped alpha mask from precomputed contrast field.
 * @param {object} field - result from preparePhotoContrastField
 * @param {number} boost - ink contrast boost (-15 to +20, default 0)
 */
export function buildMaskFromContrastField(field, boost = 0) {
  const { delta, width, height } = field;
  const total = width * height;
  const floor = Math.max(3, 11 - boost * 0.42);
  const span = Math.max(18, 44 - boost * 1.15);

  const rawAlpha = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const diff = delta[i] - floor;
    rawAlpha[i] = diff <= 0 ? 0 : Math.min(255, Math.round((diff / span) * 255));
  }

  const marginX = Math.floor(width * 0.03);
  const marginY = Math.floor(height * 0.03);
  const colHits = new Uint32Array(width);
  const rowHits = new Uint32Array(height);

  for (let y = marginY; y < height - marginY; y++) {
    for (let x = marginX; x < width - marginX; x++) {
      if (rawAlpha[y * width + x] > 82) {
        colHits[x]++;
        rowHits[y]++;
      }
    }
  }

  const minCol = Math.max(1, height * 0.002);
  const minRow = Math.max(1, width * 0.002);
  let left = -1, right = -1, top = -1, bottom = -1;

  for (let x = 0; x < width; x++) {
    if (colHits[x] >= minCol) { if (left < 0) left = x; right = x; }
  }
  for (let y = 0; y < height; y++) {
    if (rowHits[y] >= minRow) { if (top < 0) top = y; bottom = y; }
  }
  if (left < 0 || top < 0) return null;

  let strongPixels = 0;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (rawAlpha[y * width + x] > 82) strongPixels++;
    }
  }
  const boxArea = (right - left + 1) * (bottom - top + 1);
  if (strongPixels < 26 || strongPixels > boxArea * 0.68) return null;

  const pad = Math.round(Math.max(right - left, bottom - top) * 0.04) + 2;
  left = Math.max(0, left - pad);
  top = Math.max(0, top - pad);
  right = Math.min(width - 1, right + pad);
  bottom = Math.min(height - 1, bottom + pad);

  const cropW = right - left + 1;
  const cropH = bottom - top + 1;
  const alpha = new Uint8Array(cropW * cropH);

  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      const gx = left + x, gy = top + y;
      const inBorder = gx < marginX || gy < marginY || gx >= width - marginX || gy >= height - marginY;
      alpha[y * cropW + x] = inBorder ? 0 : rawAlpha[gy * width + gx];
    }
  }

  return { alpha, width: cropW, height: cropH, isPhoto: true };
}

export function extractSignatureMask(rgba, width, height, boost = 0) {
  const field = preparePhotoContrastField(rgba, width, height);
  return buildMaskFromContrastField(field, boost);
}

export function tintSignatureMask(alpha, width, height, rgbUnit) {
  const out = new Uint8ClampedArray(width * height * 4);
  const r = Math.round(rgbUnit[0] * 255);
  const g = Math.round(rgbUnit[1] * 255);
  const b = Math.round(rgbUnit[2] * 255);
  for (let i = 0; i < width * height; i++) {
    out[i * 4] = r;
    out[i * 4 + 1] = g;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = alpha[i];
  }
  return out;
}
