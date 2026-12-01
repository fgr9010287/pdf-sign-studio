// Interactive Swiss Specimen Comparator for the Landing Hero:
// Uses the real ink-engine.js (Archival Blue ballpoint) + real scan-effect.js (Office/Flatbed/B&W optics)
// composited onto a single 2D canvas so strict `style-src 'self'` CSP stays 100% spotless with zero inline styles.

import { computeStyledStrokes, drawShapedStrokes, INK_COLORS } from './ink-engine.js';
import { applyScanOpticsToCanvas } from './scan-effect.js';

// Authentic handwritten cursive signature strokes ("Claire Vance") in local specimen coordinates
const DEMO_SIG_STROKES = [
  [
    [132, 232], [116, 224], [100, 234], [92, 254], [97, 274], [114, 281], [134, 273],
    [148, 250], [160, 218], [164, 214], [156, 248], [154, 275], [163, 279], [174, 266],
    [183, 256], [190, 269], [182, 278], [175, 272], [186, 259], [196, 276], [204, 260],
    [208, 277], [218, 262], [228, 256], [225, 276], [238, 267], [248, 261], [244, 275],
    [258, 276], [272, 265],
  ],
  [
    [206, 244], [209, 245],
  ],
  [
    [282, 232], [295, 279], [316, 228], [326, 222],
  ],
  [
    [321, 263], [312, 274], [320, 279], [330, 266], [334, 278], [344, 263], [352, 277],
    [364, 262], [372, 276], [385, 262], [394, 261], [386, 274], [398, 276], [412, 264],
    [422, 262], [414, 274], [430, 275], [448, 268], [462, 264],
  ],
].map(pts =>
  pts.map(([x, y], i) => {
    const prev = pts[Math.max(0, i - 1)];
    const d = Math.hypot(x - prev[0], y - prev[1]);
    return { x, y, base: 3.1, speed: Math.min(2.2, d / 16), pressure: 0.56 };
  }),
);

// Handwritten date ("12 / 01 / 2026")
const DEMO_DATE_STROKES = [
  [[498, 254], [496, 275]],
  [[507, 257], [515, 254], [516, 262], [506, 274], [519, 274]],
  [[529, 251], [523, 277]],
  [[539, 256], [534, 268], [540, 275], [548, 267], [545, 256], [539, 256]],
  [[556, 254], [555, 275]],
  [[568, 251], [562, 277]],
  [[576, 257], [583, 254], [584, 261], [575, 274], [587, 274]],
  [[596, 256], [592, 267], [597, 274], [604, 267], [601, 256], [596, 256]],
  [[611, 257], [618, 254], [619, 262], [610, 274], [622, 274]],
  [[634, 254], [627, 264], [628, 274], [636, 274], [637, 266], [629, 265]],
].map(pts =>
  pts.map(([x, y], i) => {
    const prev = pts[Math.max(0, i - 1)];
    const d = Math.hypot(x - prev[0], y - prev[1]);
    return { x, y, base: 2.35, speed: Math.min(1.8, d / 14), pressure: 0.5 };
  }),
);

function renderBaseFormCanvas(width, height, withWetInk) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  // Crisp pure white digital document
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Subtle top document framing lines (W-9 / Wire Certification aesthetic)
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, 42);
  ctx.lineTo(width - 36, 42);
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.font = '700 13px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText('FORM W-9  ·  PART II — CERTIFICATION', 36, 66);

  ctx.fillStyle = '#525252';
  ctx.font = '400 10.5px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText('REQ. REV. 2026  ·  WET-INK SIGNATURE REQUIRED', width - 278, 66);

  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, 78);
  ctx.lineTo(width - 36, 78);
  ctx.stroke();

  // Body lines
  ctx.fillStyle = '#262626';
  ctx.font = '400 12px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText('Under penalties of perjury, I certify that:', 36, 104);
  ctx.fillText('1. The Taxpayer Identification Number shown on this form is my correct TIN;', 36, 126);
  ctx.fillText('2. I am not subject to backup withholding and am a U.S. citizen or U.S. person.', 36, 146);

  // TIN box row
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 166, 270, 32);
  ctx.strokeRect(322, 166, width - 358, 32);

  ctx.fillStyle = '#6b7280';
  ctx.font = '600 9.5px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText('TAXPAYER LEGAL NAME', 44, 178);
  ctx.fillText('SOCIAL SECURITY NUMBER (LOCAL ONLY)', 330, 178);

  ctx.fillStyle = '#111111';
  ctx.font = '500 13px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText('Claire M. Vance', 44, 193);
  ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('XXX - XX - 4829', 330, 193);

  // Signature & Date block
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(36, 214, width - 72, 92);

  ctx.fillStyle = '#111111';
  ctx.fillRect(36, 214, 48, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText('SIGN', 46, 254);
  ctx.fillText('HERE', 45, 270);

  // Horizontal signature & date rules
  ctx.strokeStyle = '#737373';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(96, 282);
  ctx.lineTo(474, 282);
  ctx.moveTo(492, 282);
  ctx.lineTo(width - 50, 282);
  ctx.stroke();

  ctx.fillStyle = '#525252';
  ctx.font = '600 9.5px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText('SIGNATURE OF U.S. PERSON', 96, 297);
  ctx.fillText('DATE (MM/DD/YYYY)', 492, 297);

  if (withWetInk) {
    drawShapedStrokes(ctx, computeStyledStrokes(DEMO_SIG_STROKES, 'ballpoint'), INK_COLORS.blue.rgb);
    drawShapedStrokes(ctx, computeStyledStrokes(DEMO_DATE_STROKES, 'ballpoint'), INK_COLORS.blue.rgb);
  } else {
    // Left side illustrates ugly typed digital font that compliance officers reject
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Claire Vance', 110, 272);
    ctx.font = '400 13px Helvetica, Arial, sans-serif';
    ctx.fillText('12/01/2026', 502, 274);
  }

  // Footer
  ctx.fillStyle = '#737373';
  ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('FILE SIZE: 142 KB   ·   SERVER UPLOAD: 0 BYTES   ·   CAT. NO. 10231X', 36, height - 22);

  return c;
}

export function initHeroSpecimenComparator() {
  const canvas = document.getElementById('heroCompareCanvas');
  if (!canvas) return;

  const W = 680;
  const H = 356;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const rawLeft = renderBaseFormCanvas(W, H, false);
  const signedClean = renderBaseFormCanvas(W, H, true);
  const scanCache = new Map();

  let activePreset = 'flatbed';
  let splitRatio = 0.34; // Start showing crisp contrast between raw typed left & warm scanned wet-ink right
  let dragging = false;

  const getScanned = preset => {
    if (!scanCache.has(preset)) {
      scanCache.set(preset, applyScanOpticsToCanvas(signedClean, preset, 1));
    }
    return scanCache.get(preset);
  };

  function draw() {
    const splitX = Math.round(W * splitRatio);
    const scanned = getScanned(activePreset);

    ctx.clearRect(0, 0, W, H);

    // Draw right half: Real Wet-Ink + Scanned Optics
    ctx.drawImage(scanned, 0, 0, W, H);

    // Draw left half clipped: Rejected Typed Digital Form
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, H);
    ctx.clip();
    ctx.drawImage(rawLeft, 0, 0, W, H);
    ctx.restore();

    // Crisp Swiss corner labels
    const drawTag = (text, x, alignRight, bg, fg) => {
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = ctx.measureText(text).width + 14;
      const bx = alignRight ? x - tw : x;
      ctx.fillStyle = bg;
      ctx.fillRect(bx, 10, tw, 20);
      ctx.fillStyle = fg;
      ctx.fillText(text, bx + 7, 23.5);
    };

    if (splitX > 150) {
      drawTag('TYPED DIGITAL', 10, false, '#111111', '#ffffff');
    }
    if (W - splitX > 180) {
      const presetLabel =
        activePreset === 'bw'
          ? 'INKSIGN · B&W COPIER'
          : activePreset === 'flatbed'
            ? 'INKSIGN · FLATBED SCAN'
            : 'INKSIGN · 240 DPI WET-INK';
      drawTag(presetLabel, W - 10, true, '#0b44c2', '#ffffff');
    }

    // Swiss architectural divider hairline + precision drag thumb
    ctx.strokeStyle = '#0b44c2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, H);
    ctx.stroke();

    const midY = H / 2;
    ctx.fillStyle = '#0b44c2';
    ctx.fillRect(splitX - 14, midY - 14, 28, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 12px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⇄', splitX, midY + 4.5);
    ctx.textAlign = 'left';
  }

  function updateFromClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    splitRatio = Math.max(0.08, Math.min(0.92, (clientX - rect.left) / rect.width));
    draw();
  }

  canvas.addEventListener('pointerdown', e => {
    dragging = true;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    updateFromClientX(e.clientX);
  });
  canvas.addEventListener('pointermove', e => {
    if (dragging) updateFromClientX(e.clientX);
  });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });

  document.querySelectorAll('[data-specimen-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      activePreset = btn.dataset.specimenPreset;
      document.querySelectorAll('[data-specimen-preset]').forEach(b =>
        b.setAttribute('aria-pressed', String(b === btn)),
      );
      draw();
    });
  });

  draw();
}
