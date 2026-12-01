// 参数化手写笔迹引擎：原始物理采样与笔锋几何分离，写完仍可无损换笔、换墨色

export const BRUSH_LIST = [
  { id: 'gel', labelZh: '中性笔', labelEn: 'Gel Pen' },
  { id: 'fountain', labelZh: '钢笔', labelEn: 'Fountain' },
  { id: 'brush', labelZh: '毛笔', labelEn: 'Brush' },
  { id: 'marker', labelZh: '马克笔', labelEn: 'Marker' },
];

export const INK_COLORS = {
  black: { rgb: [0.07, 0.09, 0.15], hex: '#121726', labelZh: '碳黑', labelEn: 'Carbon Black' },
  blue: { rgb: [0.06, 0.22, 0.62], hex: '#0f389e', labelZh: '签字蓝', labelEn: 'Archival Blue' },
  red: { rgb: [0.76, 0.11, 0.13], hex: '#c21c21', labelZh: '印泥红', labelEn: 'Vermilion Red' },
};

const NIB_RAD = (26 * Math.PI) / 180; // 26° 斜切钢笔尖方向
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function colorToCss(colorId) {
  const c = INK_COLORS[colorId]?.rgb || INK_COLORS.black.rgb;
  return `rgb(${c.map(v => Math.round(v * 255)).join(',')})`;
}

export function colorToRgbUnit(colorId) {
  return INK_COLORS[colorId]?.rgb || INK_COLORS.black.rgb;
}

function targetWidth(brushId, points, idx, base, speed, pressure) {
  const pressScale = 0.74 + 0.52 * pressure; // 无压感设备默认 pressure=0.5 -> 系数 1.0
  switch (brushId) {
    case 'marker':
      return base * 1.42;
    case 'fountain': {
      const prev = points[Math.max(0, idx - 1)];
      const next = points[Math.min(points.length - 1, idx + 1)];
      const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
      const nibFactor = Math.abs(Math.sin(angle + NIB_RAD));
      const speedMod = clamp(1.08 - speed * 0.11, 0.78, 1.08);
      return base * (0.28 + 0.82 * nibFactor) * speedMod * pressScale;
    }
    case 'brush': {
      const speedMod = clamp(1.18 - speed * 0.42, 0.26, 1.18);
      return base * 1.92 * speedMod * pressScale;
    }
    case 'gel':
    default:
      return clamp(base * (1 - speed * 0.24), base * 0.5, base) * pressScale;
  }
}

/**
 * 将原始采样点 [[{x, y, base, speed, pressure}, ...], ...] 转换为带实时线宽的笔迹
 */
export function computeStyledStrokes(rawStrokes, brushId = 'gel') {
  return rawStrokes.map(stroke => {
    if (!stroke.length) return [];
    const arcLen = [0];
    for (let i = 1; i < stroke.length; i++) {
      arcLen.push(arcLen[i - 1] + Math.hypot(stroke[i].x - stroke[i - 1].x, stroke[i].y - stroke[i - 1].y));
    }
    const totalLen = arcLen[arcLen.length - 1];
    let smoothW = null;

    return stroke.map((pt, i) => {
      const base = pt.base || 4.5;
      const t = targetWidth(brushId, stroke, i, base, pt.speed || 0, pt.pressure ?? 0.5);
      if (smoothW === null) {
        smoothW = brushId === 'gel' ? base * 0.82 : t;
      } else if (brushId === 'marker') {
        smoothW = t;
      } else {
        smoothW = smoothW * 0.7 + t * 0.3;
      }

      let finalW = smoothW;
      if (brushId === 'brush' && totalLen > base * 3) {
        const entry = clamp(arcLen[i] / (base * 2.4), 0, 1);
        const exit = clamp((totalLen - arcLen[i]) / (base * 4.2), 0, 1);
        finalW *= (0.34 + 0.66 * Math.sqrt(entry)) * (0.24 + 0.76 * exit);
      }
      return { x: pt.x, y: pt.y, w: finalW };
    });
  });
}

export function measureBounds(strokes, minPad = 4) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, maxW = 0;
  for (const s of strokes) {
    for (const pt of s) {
      minX = Math.min(minX, pt.x);
      minY = Math.min(minY, pt.y);
      maxX = Math.max(maxX, pt.x);
      maxY = Math.max(maxY, pt.y);
      maxW = Math.max(maxW, pt.w || pt.base || 0);
    }
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 1, height: 1 };
  const pad = Math.max(minPad, maxW * 0.55 + 1.5);
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(1, maxX - minX + pad * 2),
    height: Math.max(1, maxY - minY + pad * 2),
  };
}

export function normalizeStrokes(shapedStrokes) {
  const b = measureBounds(shapedStrokes);
  return {
    width: b.width,
    height: b.height,
    strokes: shapedStrokes.map(s => s.map(pt => ({ x: pt.x - b.x, y: pt.y - b.y, w: pt.w }))),
  };
}

/**
 * 相邻采样点取中点构造连续二次贝塞尔曲线段，消除折线棱角
 */
export function toQuadraticSegments(shapedStrokes) {
  const segs = [];
  for (const s of shapedStrokes) {
    if (!s.length) continue;
    if (s.length === 1) {
      const p = s[0];
      segs.push({ p0: [p.x, p.y], ctrl: [p.x, p.y], p1: [p.x + 0.01, p.y], w: p.w });
      continue;
    }
    let prev = [s[0].x, s[0].y];
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i];
      const mid = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      segs.push({ p0: prev, ctrl: [a.x, a.y], p1: mid, w: b.w });
      prev = mid;
    }
    const last = s[s.length - 1];
    segs.push({ p0: prev, ctrl: prev, p1: [last.x, last.y], w: last.w });
  }
  return segs;
}

export function drawShapedStrokes(ctx, shapedStrokes, rgbUnit = INK_COLORS.black.rgb) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgb(${rgbUnit.map(v => Math.round(v * 255)).join(',')})`;
  for (const seg of toQuadraticSegments(shapedStrokes)) {
    ctx.lineWidth = seg.w;
    ctx.beginPath();
    ctx.moveTo(seg.p0[0], seg.p0[1]);
    ctx.quadraticCurveTo(seg.ctrl[0], seg.ctrl[1], seg.p1[0], seg.p1[1]);
    ctx.stroke();
  }
  ctx.restore();
}
