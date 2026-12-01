// Hybrid PDF Layout & AcroForm Detector for US/EU Forms (W-9, NDA, Leases, Authorizations):
// 1. Native PDF AcroForm widget extraction (exact coordinates on official IRS/legal forms)
// 2. Heuristic text-layer detection for signatures, initials, split MM/DD/YYYY dates, SSN/EIN, and multi-party roles

function multiplyMatrix(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function estimateCharWeight(ch) {
  if (/[iljtfI.,:;'|!()\[\] ]/.test(ch)) return 0.28;
  if (/[mwMW]/.test(ch)) return 0.84;
  if (/[A-Z0-9]/.test(ch)) return 0.65;
  return 0.54;
}

export function buildTextLines(textItems, viewport) {
  const rows = [];
  const scaleUnit = Math.hypot(viewport.transform[0], viewport.transform[1]);

  for (const item of textItems) {
    if (!item.str || !item.transform) continue;
    const mat = multiplyMatrix(viewport.transform, item.transform);
    if (mat[0] <= 0 || Math.abs(mat[1]) > 0.12 * Math.abs(mat[0])) continue;
    const h = Math.hypot(mat[2], mat[3]) || 10;
    const frag = { x: mat[4], y: mat[5], w: item.width * scaleUnit, h, str: item.str };
    const row = rows.find(r => Math.abs(r.y - frag.y) < 0.42 * Math.max(r.h, h));
    if (row) {
      row.frags.push(frag);
      row.h = Math.max(row.h, h);
    } else {
      rows.push({ y: frag.y, h, frags: [frag] });
    }
  }

  return rows.map(row => {
    row.frags.sort((a, b) => a.x - b.x);
    let text = '';
    const charBounds = [];
    let prevEnd = null;

    for (const f of row.frags) {
      if (prevEnd !== null && f.x - prevEnd > 0.45 * row.h) {
        if (f.x - prevEnd > 2.4 * row.h) {
          text += '\t';
          charBounds.push([prevEnd, f.x]);
        } else {
          const spaces = Math.min(8, Math.max(1, Math.round((f.x - prevEnd) / (row.h * 0.5))));
          const step = (f.x - prevEnd) / spaces;
          for (let s = 0; s < spaces; s++) {
            text += ' ';
            charBounds.push([prevEnd + s * step, prevEnd + (s + 1) * step]);
          }
        }
      }
      const chars = [...f.str];
      const totalWeight = chars.reduce((acc, c) => acc + estimateCharWeight(c), 0) || 1;
      let cx = f.x;
      for (const ch of chars) {
        const cw = (f.w * estimateCharWeight(ch)) / totalWeight;
        const norm = ch.normalize('NFKC');
        for (let k = 0; k < norm.length; k++) {
          charBounds.push([cx, cx + cw]);
          text += norm[k];
        }
        cx += cw;
      }
      prevEnd = Math.max(prevEnd ?? -Infinity, cx);
    }
    return { text, charBounds, y: row.y, h: row.h };
  });
}

const PARTY_RE = /\b(disclosing\s+party|receiving\s+party|party\s*[a-d]|buyer|seller|landlord|tenant|lessor|lessee|employer|employee|client|contractor|borrower|lender)\b/i;
const PARTY_GLOBAL_RE = new RegExp(PARTY_RE.source, 'gi');

export function normalizePartyName(str) {
  const m = PARTY_RE.exec(str || '');
  if (!m) return '';
  return m[1]
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function nearestPartyBefore(lineText, idx) {
  const slice = lineText.slice(Math.max(0, idx - 38), idx);
  const tabIdx = slice.lastIndexOf('\t');
  const cell = tabIdx < 0 ? slice : slice.slice(tabIdx + 1);
  const all = [...cell.matchAll(PARTY_GLOBAL_RE)];
  return all.length ? normalizePartyName(all[all.length - 1][0]) : '';
}

const SIG_WHO = '(?:(?:disclosing|receiving)\\s+party|party\\s*[a-d]|buyer|seller|landlord|tenant|client|contractor|taxpayer|applicant|authori[sz]ed)?\\s*';
const SIG_KEY = '(?:signature\\s+of\\s+[a-z.\\s]{2,20}|authori[sz]ed\\s+signature|signature|signed\\s+by|sign\\s+here)';
const SIG_NOT_DATE = '(?![^\\n\\t:_]{0,16}\\bdate\\b)';
const SIG_INLINE_RE = new RegExp(`\\b${SIG_WHO}${SIG_KEY}${SIG_NOT_DATE}[^\\n\\t:_]{0,18}(?::[ \\t]*(_{2,})?|[ \\t]*(_{3,}))`, 'gi');
const SIG_UNDER_RE = /^(?:(?:authori[sz]ed|tenant|landlord|client|contractor|buyer|seller|applicant|taxpayer)\s+)?signature$/i;

export function detectSignatureZones(textItems, viewport) {
  const zones = [];
  const addZone = z => {
    if (!zones.some(o => Math.abs(o.x - z.x) < 12 && Math.abs(o.bottom - z.bottom) < 8)) zones.push(z);
  };

  const lines = buildTextLines(textItems, viewport);
  for (let lIdx = 0; lIdx < lines.length; lIdx++) {
    const line = lines[lIdx];
    const prevParty = lIdx > 0 ? normalizePartyName(lines[lIdx - 1].text) : '';

    for (const m of line.text.matchAll(SIG_INLINE_RE)) {
      const underline = m[1] || m[2];
      const endIdx = m.index + m[0].length - 1;
      const x = underline
        ? line.charBounds[endIdx - underline.length + 1][0] + 4
        : line.charBounds[endIdx][1] + 6;
      const label = m[0].replace(/_+/g, '').replace(/[:\s]+$/, '').trim();
      const party = normalizePartyName(label) || nearestPartyBefore(line.text, m.index) || prevParty;
      addZone({ x, bottom: line.y + 2, label, h: line.h, party });
    }

    let offset = 0;
    for (const seg of line.text.split('\t')) {
      const trimmed = seg.trim();
      if (SIG_UNDER_RE.test(trimmed)) {
        const idx = offset + seg.indexOf(trimmed);
        addZone({
          x: line.charBounds[idx][0],
          bottom: line.y - line.h * 1.15,
          label: trimmed,
          h: line.h,
          party: normalizePartyName(trimmed) || prevParty,
        });
      }
      offset += seg.length + 1;
    }
  }
  return zones.sort((a, b) => a.bottom - b.bottom || a.x - b.x);
}

const INIT_INLINE_RE = /\b(?:tenant|landlord|buyer|seller|client|contractor|party\s*[a-d])?\s*initials?\s*(?::[ \t]*(_{2,})?|[ \t]+(_{2,}))/gi;

export function detectInitialsZones(textItems, viewport) {
  const zones = [];
  for (const line of buildTextLines(textItems, viewport)) {
    for (const m of line.text.matchAll(INIT_INLINE_RE)) {
      const ul = m[1] || m[2];
      const endIdx = m.index + m[0].length - 1;
      const x = ul
        ? line.charBounds[endIdx - ul.length + 1][0] + 3
        : line.charBounds[endIdx][1] + 5;
      const party = normalizePartyName(m[0]) || nearestPartyBefore(line.text, m.index);
      if (!zones.some(z => Math.abs(z.x - x) < 16 && Math.abs(z.bottom - (line.y + 2)) < 8)) {
        zones.push({ x, bottom: line.y + 2, label: 'Initials', h: line.h, party });
      }
    }
  }
  return zones.sort((a, b) => a.bottom - b.bottom || a.x - b.x);
}

const DATE_LABEL_RE = /\b(?:date\s+signed|signature\s+date|effective\s+date|date)\b(?!\s+of\s+birth)/gi;
const SLASH_DATE_RE = /(_{2,}|[ \t]{2,})\/(_{2,}|[ \t]{2,})\/(_{2,4}|[ \t]{2,5})/g;

export function detectDateZones(textItems, viewport) {
  const zones = [];
  const addZone = z => {
    if (!zones.some(o => Math.abs(o.x - z.x) < 28 && Math.abs(o.bottom - z.bottom) < 8)) zones.push(z);
  };

  for (const line of buildTextLines(textItems, viewport)) {
    const slashAnchors = [];
    for (const sm of line.text.matchAll(SLASH_DATE_RE)) {
      // Only treat __/__/____ as a date blank when preceded nearby by "Date"
      const prefix = line.text.slice(Math.max(0, sm.index - 22), sm.index);
      if (!/\bdate\b/i.test(prefix)) continue;

      const s1Start = sm.index;
      const s1End = s1Start + sm[1].length - 1;
      const s2Start = s1End + 2;
      const s2End = s2Start + sm[2].length - 1;
      const s3Start = s2End + 2;
      const s3End = s3Start + sm[3].length - 1;

      slashAnchors.push(s1Start);
      const slot = (a, b) => ({ x: line.charBounds[a][0], w: Math.max(18, line.charBounds[b][1] - line.charBounds[a][0]) });
      addZone({
        x: line.charBounds[s1Start][0],
        bottom: line.y + 2,
        label: 'Date',
        h: line.h,
        parts: [slot(s1Start, s1End), slot(s2Start, s2End), slot(s3Start, s3End)],
      });
    }

    for (const m of line.text.matchAll(DATE_LABEL_RE)) {
      const end = m.index + m[0].length;
      if (slashAnchors.some(pos => pos >= end && pos - end < 12)) continue;
      const rest = line.text.slice(end);
      const gapMatch = /^[ \t]*:?[ \t]*(_{2,})?/.exec(rest);
      const after = rest.slice(gapMatch[0].length);
      const hasColon = gapMatch[0].includes(':');
      if (!hasColon && !gapMatch[1]) continue;
      if (after && !/^\t/.test(after) && !/^\(?mm/i.test(after.trim())) continue;

      const ulLen = gapMatch[1]?.length || 0;
      const anchorIdx = end + gapMatch[0].length - ulLen;
      const x = ulLen ? line.charBounds[anchorIdx][0] + 4 : line.charBounds[end + gapMatch[0].length - 1][1] + 6;
      addZone({ x, bottom: line.y + 2, label: 'Date', h: line.h, parts: null });
    }
  }
  return zones.sort((a, b) => a.bottom - b.bottom || a.x - b.x);
}

const PROMPT_FIELD_RE = /\b(print(?:ed)?\s+name|full\s+name|social\s+security\s+number|ssn|employer\s+identification\s+number|ein|tax\s+id|title|company(?:\s+name)?|routing\s+number|account\s+number|phone(?:\s+number)?|email|address)\s*:[ \t]*(_{2,})?/gi;

export function detectTextPromptZones(textItems, viewport) {
  const zones = [];
  for (const line of buildTextLines(textItems, viewport)) {
    for (const m of line.text.matchAll(PROMPT_FIELD_RE)) {
      const end = m.index + m[0].length;
      const after = line.text.slice(end).trim();
      if (after && !/^[_ \t]/.test(line.text.slice(end)) && /^[0-9A-Za-z]/.test(after) && !/^_{2,}/.test(after)) continue;
      const ul = m[2];
      const x = ul
        ? line.charBounds[end - ul.length][0] + 4
        : line.charBounds[end - 1][1] + 6;
      const rawLabel = m[1].replace(/\s+/g, ' ').trim();
      if (!zones.some(z => Math.abs(z.x - x) < 20 && Math.abs(z.bottom - (line.y + 2)) < 8)) {
        zones.push({ x, bottom: line.y + 2, label: rawLabel, h: line.h });
      }
    }
  }
  return zones.sort((a, b) => a.bottom - b.bottom || a.x - b.x);
}

function cleanAcroLabel(raw = '') {
  const cleaned = raw
    .replace(/^topmostSubform\[\d+\]\.Page\d+\[\d+\]\./i, '')
    .replace(/\[\d+\]/g, ' ')
    .replace(/[._-]+/g, ' ')
    .replace(/\b(f\d+|p\d+|txt|fld|field)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Text';
  return cleaned.length > 26 ? cleaned.slice(0, 26).trim() : cleaned;
}

/**
 * Extracts interactive AcroForm widget fields (Tx / Btn / Sig) from pdf.js annotations
 */
export function detectAcroFormZones(annotations, viewport) {
  const sigZones = [];
  const initialsZones = [];
  const dateZones = [];
  const promptZones = [];
  const checkZones = [];

  for (const annot of annotations || []) {
    if (annot.subtype !== 'Widget' || annot.readOnly || !Array.isArray(annot.rect)) continue;
    const [vx1, vy1, vx2, vy2] = viewport.convertToViewportRectangle(annot.rect);
    const x = Math.min(vx1, vx2);
    const top = Math.min(vy1, vy2);
    const bottom = Math.max(vy1, vy2);
    const w = Math.abs(vx2 - vx1);
    const h = Math.abs(vy2 - vy1);
    if (w < 6 || h < 6) continue;

    const metaStr = `${annot.alternativeText || ''} ${annot.fieldName || ''}`.trim();
    const hasValue = annot.fieldValue != null && String(annot.fieldValue).trim() !== '' && annot.fieldValue !== 'Off';
    if (hasValue) continue;

    if (annot.fieldType === 'Sig' || /\bsign(?:ature)?\b/i.test(metaStr)) {
      sigZones.push({ x: x + 2, bottom: bottom - 2, w: Math.min(165, Math.max(64, w * 0.9)), h: Math.min(26, h), label: 'Signature', party: normalizePartyName(metaStr), fromAcro: true });
    } else if (/\binitial/i.test(metaStr)) {
      initialsZones.push({ x: x + 2, bottom: bottom - 2, w: Math.min(72, Math.max(34, w * 0.9)), h: Math.min(22, h), label: 'Initials', party: normalizePartyName(metaStr), fromAcro: true });
    } else if (annot.fieldType === 'Btn' && !annot.pushButton) {
      checkZones.push({ x, bottom, size: Math.max(10, Math.min(18, Math.min(w, h))), label: cleanAcroLabel(metaStr) });
    } else if (annot.fieldType === 'Tx') {
      if (/\bdate\b/i.test(metaStr) && !/birth/i.test(metaStr)) {
        dateZones.push({ x: x + 2, bottom: bottom - 2, label: 'Date', h: Math.min(16, h * 0.72), parts: null, fromAcro: true });
      } else {
        promptZones.push({
          x: x + 2,
          bottom: bottom - 2,
          slotX: x,
          slotW: w,
          h: Math.min(15, h * 0.72),
          label: cleanAcroLabel(annot.alternativeText || annot.fieldName || 'Field'),
          fromAcro: true,
        });
      }
    }
  }

  return { sigZones, initialsZones, dateZones, promptZones, checkZones };
}

export function matchNearestSigOwner(field, sigZones) {
  const dist = s => Math.abs(s.x - field.x) + 4 * Math.abs(s.bottom - field.bottom);
  return sigZones.filter(s => s.page === field.page).sort((a, b) => dist(a) - dist(b))[0] || null;
}
