// PDF 文本层启发式版面识别：自动定位签名栏、拆分式「年月日」日期栏、常见证件/号码待填栏，并区分甲乙方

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
  if (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uff60]/.test(ch)) return 1.0;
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
    // 仅识别正方向水平排布的文字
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
          // 保留适度空白，便于识别「年   月   日」由坐标留空排出的间隙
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

const PARTY_RE = /([甲乙丙丁])\s*方|(出租|承租|买|卖|委托|受托|借款|出借|收款|付款|授权|被授权|申请|承诺)\s*(?:方|人)|\b(party\s*[a-d]|buyer|seller|landlord|tenant|lessor|lessee|employer|employee|client|contractor)\b/i;
const PARTY_GLOBAL_RE = new RegExp(PARTY_RE.source, 'gi');

export function normalizePartyName(str) {
  const m = PARTY_RE.exec(str || '');
  if (!m) return '';
  if (m[1]) return `${m[1]}方`;
  if (m[2]) return `${m[2]}${/人$/.test(m[0]) ? '人' : '方'}`;
  return m[3].replace(/\s+/g, ' ').replace(/^party ([a-d])$/i, (_, c) => `Party ${c.toUpperCase()}`);
}

function nearestPartyBefore(lineText, idx) {
  const slice = lineText.slice(Math.max(0, idx - 26), idx);
  const tabIdx = slice.lastIndexOf('\t');
  const cell = tabIdx < 0 ? slice : slice.slice(tabIdx + 1);
  const all = [...cell.matchAll(PARTY_GLOBAL_RE)];
  return all.length ? normalizePartyName(all[all.length - 1][0]) : '';
}

const SIG_WHO = '(?:[甲乙丙丁]方|本人|承诺人|申请人|收款人|授权人|负责人|法定代表人)?\\(?';
const SIG_KEY = '(?:signature|signed\\s+by|sign\\s+here|签名|签字|签章|签署)';
const SIG_NOT_DATE = '(?![^\\n\\t:_]{0,16}(?:日期|时间|date))';
const SIG_INLINE_RE = new RegExp(`${SIG_WHO}${SIG_KEY}${SIG_NOT_DATE}[^\\n\\t:_]{0,16}(?::[ \\t]*(_{2,})?|[ \\t]*(_{3,}))`, 'gi');
const SIG_UNDER_RE = /^(?:authori[sz]ed\s+)?signature$|^(?:签名|签字|签章)$/i;

export function detectSignatureZones(textItems, viewport) {
  const zones = [];
  const addZone = z => {
    if (!zones.some(o => Math.abs(o.x - z.x) < 6 && Math.abs(o.bottom - z.bottom) < 6)) zones.push(z);
  };

  for (const line of buildTextLines(textItems, viewport)) {
    for (const m of line.text.matchAll(SIG_INLINE_RE)) {
      const underline = m[1] || m[2];
      const endIdx = m.index + m[0].length - 1;
      const x = underline
        ? line.charBounds[endIdx - underline.length + 1][0] + 4
        : line.charBounds[endIdx][1] + 6;
      const label = m[0].replace(/_+/g, '').replace(/[:\s]+$/, '').trim();
      const party = normalizePartyName(label) || nearestPartyBefore(line.text, m.index);
      addZone({ x, bottom: line.y + 2, label, h: line.h, party });
    }

    // 处理「横线在上、Signature / 签名 标签在下」的版式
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
          party: normalizePartyName(trimmed),
        });
      }
      offset += seg.length + 1;
    }
  }
  return zones.sort((a, b) => a.bottom - b.bottom || a.x - b.x);
}

const DATE_LABEL_RE = /(?:签署|签字|落款|填表)?日期|\bdate\b(?!\s+of)/gi;
// 同时兼容「____年__月__日」与缩进排版的「年     月    日」
const ZH_YMD_RE = /([_ \t]*)年([_ \t]+)月([_ \t]+)日/g;

export function detectDateZones(textItems, viewport) {
  const zones = [];
  const addZone = z => {
    if (!zones.some(o => Math.abs(o.x - z.x) < 28 && Math.abs(o.bottom - z.bottom) < 6)) zones.push(z);
  };

  for (const line of buildTextLines(textItems, viewport)) {
    const ymdPositions = [];
    for (const m of line.text.matchAll(ZH_YMD_RE)) {
      const yearCharIdx = m.index + m[1].length;
      ymdPositions.push(yearCharIdx);
      // 如果「年」前面紧挨着已经有数字，说明已填过日期
      if (/\d/.test(line.text.slice(Math.max(0, yearCharIdx - 5), yearCharIdx))) continue;

      const yearX = line.charBounds[yearCharIdx][0];
      const ySlot = m[1].length >= 2
        ? { x: line.charBounds[m.index][0], w: line.charBounds[yearCharIdx - 1][1] - line.charBounds[m.index][0] }
        : { x: Math.max(8, yearX - line.h * 3.4), w: line.h * 3.2 };

      const mStart = yearCharIdx + 1;
      const mSlot = {
        x: line.charBounds[mStart][0],
        w: line.charBounds[mStart + m[2].length - 1][1] - line.charBounds[mStart][0],
      };

      const dStart = mStart + m[2].length + 1;
      const dSlot = {
        x: line.charBounds[dStart][0],
        w: line.charBounds[dStart + m[3].length - 1][1] - line.charBounds[dStart][0],
      };

      addZone({
        x: ySlot.x,
        bottom: line.y + 2,
        label: '年月日',
        h: line.h,
        zh: true,
        parts: [ySlot, mSlot, dSlot],
      });
    }

    for (const m of line.text.matchAll(DATE_LABEL_RE)) {
      const end = m.index + m[0].length;
      const rest = line.text.slice(end);
      const gapMatch = /^[ \t]*:?[ \t]*(_{2,})?/.exec(rest);
      const after = rest.slice(gapMatch[0].length);
      const hasColon = gapMatch[0].includes(':');
      if (!hasColon && !gapMatch[1]) continue;
      if (after && !/^\t/.test(after) && !/^[_ \t]*年/.test(after)) continue;
      if (ymdPositions.some(pos => pos >= end && pos - end < 22)) continue;

      const ulLen = gapMatch[1]?.length || 0;
      const anchorIdx = end + gapMatch[0].length - ulLen;
      const x = ulLen ? line.charBounds[anchorIdx][0] + 4 : line.charBounds[end + gapMatch[0].length - 1][1] + 6;
      addZone({ x, bottom: line.y + 2, label: m[0], h: line.h, zh: /日期/.test(m[0]), parts: null });
    }
  }
  return zones.sort((a, b) => a.bottom - b.bottom || a.x - b.x);
}

// 识别常见空白待填文字项（身份证号、证件号、电话、编号等），仅提供快捷「+ 填文字」锚点，绝不自动编造内容
const PROMPT_FIELD_RE = /(?:身份证号码|身份证号|证件号码|联系电话|手机号码|统一社会信用代码|id\s*(?:number|no\.?)|phone)\s*:[ \t]*(_{2,})?/gi;

export function detectTextPromptZones(textItems, viewport) {
  const zones = [];
  for (const line of buildTextLines(textItems, viewport)) {
    for (const m of line.text.matchAll(PROMPT_FIELD_RE)) {
      const end = m.index + m[0].length;
      const after = line.text.slice(end).trim();
      // 若冒号后已有数字或字母（非纯下划线/制表符），说明原文已填，跳过
      if (after && !/^[_ \t]/.test(line.text.slice(end)) && /^[0-9A-Za-z\u4e00-\u9fa5]/.test(after)) continue;
      const ul = m[1];
      const x = ul
        ? line.charBounds[end - ul.length][0] + 4
        : line.charBounds[end - 1][1] + 6;
      const rawLabel = m[0].replace(/_+/g, '').replace(/[:\s]+$/, '').trim();
      if (!zones.some(z => Math.abs(z.x - x) < 20 && Math.abs(z.bottom - (line.y + 2)) < 6)) {
        zones.push({ x, bottom: line.y + 2, label: rawLabel, h: line.h });
      }
    }
  }
  return zones.sort((a, b) => a.bottom - b.bottom || a.x - b.x);
}

export function matchNearestSigOwner(field, sigZones) {
  const dist = s => Math.abs(s.x - field.x) + 4 * Math.abs(s.bottom - field.bottom);
  return sigZones.filter(s => s.page === field.page).sort((a, b) => dist(a) - dist(b))[0] || null;
}
