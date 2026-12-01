// Scanned document / image signature-line snap detector (tolerates up to ±5° camera tilt)

function estimateInkThreshold(grayImg, x0, y0, x1, y1) {
  const { gray, width, height } = grayImg;
  const X0 = Math.max(0, x0 | 0), X1 = Math.min(width - 1, x1 | 0);
  const Y0 = Math.max(0, y0 | 0), Y1 = Math.min(height - 1, y1 | 0);
  if (X1 <= X0 || Y1 <= Y0) return null;

  const hist = new Uint32Array(256);
  let count = 0;
  for (let y = Y0; y <= Y1; y++) {
    for (let x = X0, idx = y * width + X0; x <= X1; x++, idx++) {
      hist[gray[idx]]++;
      count++;
    }
  }
  const quantile = q => {
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc > count * q) return v;
    }
    return 255;
  };
  const darkest = quantile(0.0005);
  const paper = quantile(0.85);
  return paper - darkest < 40 ? null : (darkest + paper) / 2;
}

export function findHorizontalRuleNear(grayImg, cx, cy, maxTiltDeg = 5) {
  const { gray, width: W, height: H } = grayImg;
  const unit = Math.max(W, H) / 1000;
  const threshold = estimateInkThreshold(grayImg, cx - 300 * unit, cy - 150 * unit, cx + 300 * unit, cy + 150 * unit);
  if (threshold === null) return null;

  const lumAt = (x, y) => (x >= 0 && x < W && y >= 0 && y < H ? gray[y * W + x] : 255);
  const isDark = (x, y) => lumAt(x, y) < threshold || lumAt(x, y - 1) < threshold || lumAt(x, y + 1) < threshold;

  const scanX0 = Math.max(0, Math.round(cx - 450 * unit));
  const scanX1 = Math.min(W - 1, Math.round(cx + 450 * unit));
  const hitRadiusX = 80 * unit;
  const maxGap = Math.max(2, Math.round(2 * unit));
  const minLineLen = Math.max(24, 50 * unit);
  const clearOffset = Math.max(3, Math.round(4 * unit));

  const maxSlope = Math.tan((maxTiltDeg * Math.PI) / 180);
  const slopes = [];
  for (let s = -maxSlope; s <= maxSlope + 1e-9; s += maxSlope / 10) slopes.push(s);

  const candidates = [];
  for (let yc = Math.round(cy - 40 * unit); yc <= Math.round(cy + 60 * unit); yc++) {
    for (const slope of slopes) {
      const yOnLine = x => Math.round(yc + slope * (x - cx));
      let nearClickHit = false;
      for (let x = Math.max(scanX0, Math.round(cx - hitRadiusX)); x <= Math.min(scanX1, Math.round(cx + hitRadiusX)); x += 2) {
        if (isDark(x, yOnLine(x))) { nearClickHit = true; break; }
      }
      if (!nearClickHit) continue;

      let segStart = -1, segLast = -1, bestSeg = null;
      const flushSeg = () => {
        if (
          segStart >= 0 &&
          segLast - segStart >= minLineLen &&
          segLast >= cx - hitRadiusX &&
          segStart <= cx + hitRadiusX &&
          (!bestSeg || segLast - segStart > bestSeg.xEnd - bestSeg.xStart)
        ) {
          bestSeg = { xStart: segStart, xEnd: segLast };
        }
      };

      for (let x = scanX0; x <= scanX1; x++) {
        if (!isDark(x, yOnLine(x))) continue;
        if (segStart < 0 || x - segLast > maxGap) {
          flushSeg();
          segStart = x;
        }
        segLast = x;
      }
      flushSeg();

      if (bestSeg) {
        const clampedX = Math.max(bestSeg.xStart, Math.min(bestSeg.xEnd, cx));
        candidates.push({ ...bestSeg, yc, slope, distY: Math.abs(yOnLine(clampedX) - cy) });
      }
    }
  }

  // Filter out thick text paragraphs or shadow bands: rows at ±clearOffset must remain mostly blank paper
  const isThinRule = cand => {
    const darkRatioAtOffset = dy => {
      let dark = 0, total = 0;
      for (let x = cand.xStart; x <= cand.xEnd; x += 2) {
        total++;
        if (lumAt(x, Math.round(cand.yc + cand.slope * (x - cx)) + dy) < threshold) dark++;
      }
      return dark / Math.max(1, total);
    };
    return darkRatioAtOffset(-clearOffset) <= 0.25 && darkRatioAtOffset(clearOffset) <= 0.25;
  };

  const valid = candidates.filter(isThinRule);
  if (!valid.length) return null;

  const closest = valid.reduce((a, b) => (a.distY < b.distY ? a : b));
  const midRef = (closest.xStart + closest.xEnd) / 2;
  const yAtMid = c => c.yc + c.slope * (midRef - cx);
  const chosen = valid
    .filter(c => c.xStart <= midRef && c.xEnd >= midRef && Math.abs(yAtMid(c) - yAtMid(closest)) <= 2 + unit)
    .sort((a, b) => (b.xEnd - b.xStart) - (a.xEnd - a.xStart))[0];

  let dySum = 0, dyCount = 0;
  for (let x = chosen.xStart; x <= chosen.xEnd; x += 3) {
    const baseY = Math.round(chosen.yc + chosen.slope * (x - cx));
    for (let dy = -2; dy <= 2; dy++) {
      if (lumAt(x, baseY + dy) < threshold) { dySum += dy; dyCount++; }
    }
  }
  const midX = (chosen.xStart + chosen.xEnd) / 2;
  return {
    xStart: chosen.xStart,
    xEnd: chosen.xEnd,
    yCenter: chosen.yc + chosen.slope * (midX - cx) + (dyCount ? dySum / dyCount : 0),
    slope: chosen.slope,
  };
}
