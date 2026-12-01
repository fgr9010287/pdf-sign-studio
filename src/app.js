// 墨签 InkSign 主控制器（全字段手写版）：签名、日期、拆分年月日、长串证件号/文字均支持多笔锋亲手手写与无损矢量导出

import * as pdfjs from '../vendor/pdfjs/pdf.min.mjs';
import { I18N } from './i18n.js';
import {
  BRUSH_LIST,
  INK_COLORS,
  colorToCss,
  colorToRgbUnit,
  computeStyledStrokes,
  measureBounds,
  normalizeStrokes,
  drawShapedStrokes,
} from './ink-engine.js';
import { extractSignatureMask, tintSignatureMask } from './photo-matting.js';
import {
  loadSavedSignatures,
  saveSignatureToVault,
  removeSignatureFromVault,
  clearSignatureVault,
} from './sig-vault.js';
import {
  detectSignatureZones,
  detectDateZones,
  detectTextPromptZones,
  matchNearestSigOwner,
} from './field-detector.js';
import { findHorizontalRuleNear } from './line-snap.js';
import {
  openPdfDocument,
  wrapImageBytesAsPdf,
  stampPdfDocument,
  buildDemoPdfBytes,
  isAsciiPrintable,
  EncryptedPdfError,
} from './pdf-stamper.js';
import { detectInAppBrowser, formatTodayString, classifySupportedFile } from './env-utils.js';

const $ = id => document.getElementById(id);
const VENDOR_PDFJS_URL = new URL('../vendor/pdfjs/', import.meta.url).href;
const IN_APP_ENV = detectInAppBrowser();

let lang = navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
let L = I18N[lang];

// 以 Blob URL 启动 pdf.worker，使其严格继承页面 CSP
let workerInitPromise = null;
function ensurePdfWorker() {
  return (workerInitPromise ??= (async () => {
    const res = await fetch(`${VENDOR_PDFJS_URL}pdf.worker.min.mjs`);
    const blob = await res.blob();
    const url = URL.createObjectURL(new Blob([blob], { type: 'text/javascript' }));
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(url, { type: 'module' });
  })());
}

// 文档会话状态
let docState = null;
let currentPage = 0;
let overlayItems = [];
let itemSeq = 1;
let hasUnsavedChanges = false;
let loadSeq = 0;
let pendingFocusItem = null;
let lastExportedFile = null;
let renderTask = null;

// 多套可复用签名集（用于签名栏多处复用及甲/乙方区分）
let sigSets = [{ id: 1, rawStrokes: [], photoMask: null, prevPhotoMask: null, brush: 'gel', color: 'black', panX: 0, compiled: null }];
let activeSigId = 1;
let nextSigId = 2;

// 当前画板正在编辑的目标：{ mode: 'sig', sid: number } | { mode: 'item', itemId: string }
let editTarget = { mode: 'sig', sid: 1 };

// 当前画板活跃工作区状态
let rawStrokes = [];
let currentStroke = null;
let lastMoveTs = 0;
let padRectSize = null;
let padPanX = 0;
let brush = 'gel';
let inkColor = 'black';
let photoMask = null;
let prevPhotoMask = null;
let tintedPhotoCache = null;

const inkCanvas = $('inkCanvas');
const inkCtx = inkCanvas.getContext('2d');
const measureCtx = document.createElement('canvas').getContext('2d');

function newItemId() {
  return `it_${itemSeq++}`;
}

function getSigSet(sid = activeSigId) {
  return sigSets.find(s => s.id === sid) || sigSets[0];
}

function getEditingItem() {
  if (editTarget.mode !== 'item') return null;
  return overlayItems.find(it => it.id === editTarget.itemId) || null;
}

function getTargetRecord() {
  if (editTarget.mode === 'item') {
    const it = getEditingItem();
    if (it) return it;
    editTarget = { mode: 'sig', sid: activeSigId };
  }
  return getSigSet(editTarget.sid);
}

function stashPadStateToRecord() {
  const rec = getTargetRecord();
  if (!rec) return;
  rec.rawStrokes = rawStrokes;
  rec.photoMask = photoMask;
  rec.prevPhotoMask = prevPhotoMask;
  rec.brush = brush;
  rec.color = inkColor;
  rec.panX = padPanX;
}

function loadPadStateFromRecord(rec, inheritPenIfBlank = false) {
  const nextStrokes = rec.rawStrokes || [];
  const nextMask = rec.photoMask || null;
  const nextBlank = !nextStrokes.length && !nextMask;

  rawStrokes = nextStrokes;
  photoMask = nextMask;
  prevPhotoMask = rec.prevPhotoMask || null;
  padPanX = rec.panX || 0;

  if (!inheritPenIfBlank || !nextBlank) {
    brush = rec.brush || brush || 'gel';
    inkColor = rec.color || inkColor || 'black';
  } else {
    rec.brush = brush;
    rec.color = inkColor;
  }
}

function selectEditTarget(nextTarget) {
  finishPadStroke();
  stashPadStateToRecord();

  if (nextTarget.mode === 'sig') {
    activeSigId = nextTarget.sid;
    editTarget = { mode: 'sig', sid: activeSigId };
    loadPadStateFromRecord(getSigSet(activeSigId), false);
  } else {
    const it = overlayItems.find(x => x.id === nextTarget.itemId);
    if (!it) return;
    editTarget = { mode: 'item', itemId: it.id };
    if (it.kind === 'hand') {
      loadPadStateFromRecord(it, true);
    } else {
      rawStrokes = [];
      photoMask = null;
      prevPhotoMask = null;
      padPanX = 0;
    }
  }

  refreshPadHeaderAndControls();
  refreshBrushControls();
  redrawSignaturePad();
  renderVaultList();
  if (docState) {
    renderOverlayBoxes();
    updateNavAndHints();
  }
}

function compiledForOverlayItem(item) {
  if (item.kind === 'sig') {
    return getSigSet(item.sid)?.compiled || null;
  }
  if (item.kind === 'hand') {
    return item.compiled || null;
  }
  return null;
}

function isItemFilled(item) {
  if (item.kind === 'check') return true;
  if (item.kind === 'sig' || item.kind === 'hand') return !!compiledForOverlayItem(item);
  if (item.kind === 'text') return !!item.value?.trim();
  return false;
}

function isPadBlank() {
  return !rawStrokes.length && !photoMask;
}

function countSigSetUsages(sid) {
  return overlayItems.filter(it => it.kind === 'sig' && it.sid === sid).length;
}

function dataUrlToBytes(dataUrl) {
  const bin = atob(dataUrl.split(',')[1]);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

// ---------------- 多语言与画板标题栏刷新 ----------------
function itemDisplayLabel(item) {
  if (item.customLabel) return item.customLabel;
  if (item.role === 'date') return L.roleDate;
  if (item.role === 'year') return L.roleYear;
  if (item.role === 'month') return L.roleMonth;
  if (item.role === 'day') return L.roleDay;
  return L.roleText;
}

function refreshPadHeaderAndControls() {
  const editingItem = getEditingItem();
  const isSigMode = !editingItem;
  const isTypedItem = editingItem?.kind === 'text';

  if (isSigMode) {
    $('padHeading').textContent = L.padTitleSig;
    $('padGuide').textContent = L.padGuideSig;
    $('toggleInputModeBtn').hidden = true;
  } else {
    const lbl = itemDisplayLabel(editingItem);
    $('padHeading').textContent = L.padTitleItem(lbl);
    $('padGuide').textContent = L.padGuideLong;
    $('toggleInputModeBtn').hidden = false;
    $('toggleInputModeBtn').textContent = isTypedItem ? L.switchToHand : L.switchToTyped;
  }

  $('inkPaperWrap').hidden = isTypedItem;
  document.querySelector('.pan-bar').hidden = isTypedItem;
  document.querySelector('.pad-actions').hidden = isTypedItem;
  $('photoImportBtn').hidden = isTypedItem;

  // 仅在编辑「签名」时显示存入常用签名按钮与多签名标签
  $('saveVaultBtn').hidden = !isSigMode;
  $('saveVaultBtn').disabled = isPadBlank();
  $('panLeftBtn').disabled = padPanX <= 0;
  $('panResetBtn').hidden = padPanX <= 0;

  // 检查是否还有待手写/待填写的框
  const nextUnfilled = findNextUnfilledTarget();
  $('nextFieldBtn').hidden = !nextUnfilled;

  renderTargetPills();
}

function renderTargetPills() {
  const wrap = $('targetSwitcher');
  wrap.replaceChildren();

  sigSets.forEach((s, idx) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    const active = editTarget.mode === 'sig' && editTarget.sid === s.id;
    pill.className = 'target-pill' + (s.compiled ? ' is-done' : '');
    pill.setAttribute('aria-pressed', String(active));
    pill.textContent = L.targetSigName(sigSets.length > 1 ? idx + 1 : 1);
    pill.onclick = () => selectEditTarget({ mode: 'sig', sid: s.id });
    wrap.append(pill);
  });

  for (const it of overlayItems) {
    if (it.kind !== 'hand' && it.kind !== 'text') continue;
    const pill = document.createElement('button');
    pill.type = 'button';
    const active = editTarget.mode === 'item' && editTarget.itemId === it.id;
    pill.className = 'target-pill' + (isItemFilled(it) ? ' is-done' : '');
    pill.setAttribute('aria-pressed', String(active));
    pill.textContent = L.targetItemPrefix(itemDisplayLabel(it));
    pill.onclick = () => {
      if (it.page !== currentPage) navigateToPage(it.page);
      selectEditTarget({ mode: 'item', itemId: it.id });
      if (it.kind === 'text') {
        pendingFocusItem = it;
        renderOverlayBoxes();
      }
    };
    wrap.append(pill);
  }
}

function findNextUnfilledTarget() {
  // 优先检查签名是否还没写（且页面上有签名框）
  for (const s of sigSets) {
    const usedOnDoc = overlayItems.some(it => it.kind === 'sig' && it.sid === s.id);
    const isCurrent = editTarget.mode === 'sig' && editTarget.sid === s.id;
    if (usedOnDoc && !s.compiled && !isCurrent) {
      return { mode: 'sig', sid: s.id };
    }
  }
  for (const it of overlayItems) {
    if (it.kind !== 'hand' && it.kind !== 'text') continue;
    const isCurrent = editTarget.mode === 'item' && editTarget.itemId === it.id;
    if (!isItemFilled(it) && !isCurrent) {
      return { mode: 'item', itemId: it.id, page: it.page };
    }
  }
  return null;
}

$('nextFieldBtn').onclick = () => {
  const next = findNextUnfilledTarget();
  if (!next) return;
  if (typeof next.page === 'number' && next.page !== currentPage) {
    navigateToPage(next.page);
  }
  selectEditTarget(next);
  scrollToActiveBox();
};

$('toggleInputModeBtn').onclick = () => {
  const it = getEditingItem();
  if (!it) return;
  finishPadStroke();
  stashPadStateToRecord();

  if (it.kind === 'hand') {
    it.kind = 'text';
    it.size = it.size || defaultPageFontSize(it.page);
    it.color = inkColor;
    if (!it.value) it.value = it.guideHint || '';
    pendingFocusItem = it;
  } else if (it.kind === 'text') {
    it.kind = 'hand';
    it.targetHeight = it.targetHeight || Math.max(16, (it.size || 12) * 1.45);
    loadPadStateFromRecord(it, true);
  }

  markDocumentDirty();
  refreshPadHeaderAndControls();
  redrawSignaturePad();
  renderOverlayBoxes();
  updateNavAndHints();
};

function applyTranslations() {
  L = I18N[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = L.title;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (typeof L[key] === 'string') el.textContent = L[key];
  });

  if (matchMedia('(pointer:coarse)').matches) {
    $('dropSubText').textContent = L.dropSubTouch;
  }
  $('expandPadBtn').textContent = $('padPanel').classList.contains('pad-fullscreen') ? L.shrinkPad : L.expandPad;

  $('inAppBanner').hidden = !IN_APP_ENV;
  if (IN_APP_ENV) {
    $('inAppBanner').textContent = IN_APP_ENV === 'wechat' ? L.inAppWechatTip : L.inAppOtherTip;
  }

  refreshPadHeaderAndControls();
  refreshBrushControls();
  renderVaultList();
  redrawSignaturePad();
  if (docState) {
    updatePrimaryExportLabel();
    updateNavAndHints();
    renderOverlayBoxes();
  }
}

$('langBtn').onclick = () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  applyTranslations();
};

function updatePrimaryExportLabel() {
  if (!docState) return;
  $('exportPrimaryBtn').textContent = docState.origImg ? L.saveBtnImg : L.saveBtnPdf;
  $('exportPdfAltBtn').hidden = !docState.origImg;
}

// ---------------- 打开与校验 PDF / 图片 ----------------
async function convertImageBytesToPdfBundle(bytes, mimeType) {
  const blob = new Blob([bytes], { type: mimeType || 'image/jpeg' });
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 4000 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);

  const outMime = mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
  const encodedBlob = await new Promise(resolve => c.toBlob(resolve, outMime, 0.92));
  const imgBytes = new Uint8Array(await encodedBlob.arrayBuffer());
  const pdfBytes = await wrapImageBytesAsPdf(imgBytes, outMime, w, h);

  return {
    pdfBytes,
    origImg: { mimeType: outMime, width: w, height: h },
    grayImg: buildDownscaledGray(c),
  };
}

function buildDownscaledGray(sourceCanvas) {
  const scale = Math.min(1, 2000 / Math.max(sourceCanvas.width, sourceCanvas.height));
  const width = Math.max(1, Math.round(sourceCanvas.width * scale));
  const height = Math.max(1, Math.round(sourceCanvas.height * scale));
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceCanvas, 0, 0, width, height);
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) {
    gray[i] = (rgba[i * 4] * 299 + rgba[i * 4 + 1] * 587 + rgba[i * 4 + 2] * 114) / 1000;
  }
  return { gray, width, height };
}

async function openDocumentBytes(rawBytes, fileName, mimeType = '') {
  const ticket = ++loadSeq;
  $('landingErr').textContent = '';
  $('exportStatus').textContent = '';
  let loadingTask = null;

  try {
    if (rawBytes.byteLength > 100 * 1024 * 1024) throw new Error('ERR_TOO_LARGE');

    const kind = classifySupportedFile(rawBytes, fileName, mimeType);
    let pdfBytes = rawBytes;
    let origImg = null;
    let grayImg = null;

    if (kind === 'image') {
      const conv = await convertImageBytesToPdfBundle(rawBytes, mimeType).catch(() => {
        throw new Error('ERR_CORRUPT');
      });
      pdfBytes = conv.pdfBytes;
      origImg = conv.origImg;
      grayImg = conv.grayImg;
    }

    await ensurePdfWorker();
    loadingTask = pdfjs.getDocument({
      data: pdfBytes.slice(),
      cMapUrl: `${VENDOR_PDFJS_URL}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${VENDOR_PDFJS_URL}standard_fonts/`,
      wasmUrl: `${VENDOR_PDFJS_URL}wasm/`,
      iccUrl: `${VENDOR_PDFJS_URL}iccs/`,
      isEvalSupported: false,
      enableXfa: false,
    });
    loadingTask.onPassword = () => loadingTask.destroy();

    const [pdfDoc] = await Promise.all([
      loadingTask.promise.catch(err => {
        if (/password|destroyed/i.test(`${err?.name} ${err?.message}`)) throw new Error('ERR_PASSWORD');
        throw new Error('ERR_CORRUPT');
      }),
      openPdfDocument(pdfBytes).catch(err => {
        if (err instanceof EncryptedPdfError) throw new Error('ERR_PASSWORD');
        throw new Error('ERR_CORRUPT');
      }),
    ]);

    const perms = await pdfDoc.getPermissions();
    if (perms) throw new Error('ERR_PASSWORD');

    const views = [];
    const sigZones = [];
    const dateZones = [];
    const promptZones = [];

    for (let pIdx = 0; pIdx < pdfDoc.numPages; pIdx++) {
      const page = await pdfDoc.getPage(pIdx + 1);
      const vp = page.getViewport({ scale: 1 });
      const textItems = (await page.getTextContent()).items;
      views.push({ w: vp.width, h: vp.height, transform: vp.transform });

      for (const z of detectSignatureZones(textItems, vp)) sigZones.push({ page: pIdx, ...z });
      for (const z of detectDateZones(textItems, vp)) dateZones.push({ page: pIdx, ...z });
      for (const z of detectTextPromptZones(textItems, vp)) promptZones.push({ page: pIdx, ...z });
    }

    const fieldObjs = await pdfDoc.getFieldObjects().catch(() => null);
    if (ticket !== loadSeq) return;

    docState?.pdfDoc?.loadingTask?.destroy();
    docState = {
      bytes: pdfBytes,
      name: fileName,
      pdfDoc,
      views,
      sigZones,
      dateZones,
      promptZones,
      origImg,
      grayImg,
      chosenParty: null,
      askParties: null,
      autoStats: null,
      tappedItem: null,
      usedVault: false,
    };

    overlayItems = [];
    hasUnsavedChanges = false;
    lastExportedFile = null;
    $('inAppResult').hidden = true;
    $('shareFileBtn').hidden = true;
    $('pageStage').classList.toggle('tap-line-mode', !!grayImg && !sigZones.length);

    const hasCryptoSig = Object.values(fieldObjs || {}).flat().some(f => f.type === 'signature');
    $('digitalSigWarn').hidden = !hasCryptoSig;

    $('landingView').hidden = true;
    $('studioView').hidden = false;
    $('reopenBtn').hidden = false;
    $('docName').textContent = fileName;
    updatePrimaryExportLabel();

    // 默认切回第 1 套签名
    selectEditTarget({ mode: 'sig', sid: sigSets[0].id });
    resizeSignaturePad();

    const firstSaved = isPadBlank() ? loadSavedSignatures()[0] : null;
    if (firstSaved) {
      await applyVaultEntry(firstSaved);
      docState.usedVault = true;
    }

    const distinctParties = [...new Set(sigZones.map(z => z.party).filter(Boolean))];
    if (distinctParties.length > 1) {
      docState.askParties = distinctParties;
    } else {
      autoPopulateFieldsForParty(null);
    }

    compileActiveTarget();
    // 若常用签名已自动载入，自动把画板切到下一处待手写框（例如手写日期框），开箱即写
    if (docState.usedVault) {
      const next = findNextUnfilledTarget();
      if (next) selectEditTarget(next);
    } else {
      refreshPadHeaderAndControls();
    }

    const targetPage = overlayItems.length ? overlayItems[0].page : sigZones.length ? sigZones[0].page : 0;
    navigateToPage(targetPage);
    window.scrollTo(0, 0);
  } catch (err) {
    loadingTask?.destroy?.();
    if (ticket !== loadSeq) return;
    console.error(err);
    const errMap = {
      ERR_TOO_LARGE: L.errTooLarge,
      ERR_OFFICE_NOT_SUPPORTED: L.errOfficeNotSupported,
      ERR_ONLY_PDF_OR_IMAGE: L.errOnlyPdfOrImage,
      ERR_PASSWORD: L.errPasswordPdf,
      ERR_CORRUPT: L.errCorruptOpen,
    };
    const msg = errMap[err?.message] || L.errCorruptOpen;
    if (docState) {
      $('exportStatus').textContent = msg;
    } else {
      $('landingErr').textContent = msg;
    }
  }
}

async function handleSelectedFile(file) {
  if (!file) return;
  const buf = await file.arrayBuffer();
  await openDocumentBytes(new Uint8Array(buf), file.name, file.type);
}

$('fileInput').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  await handleSelectedFile(f);
};

$('dropZone').onkeydown = e => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    $('fileInput').click();
  }
};

$('sampleBtn').onclick = async () => {
  const bytes = await buildDemoPdfBytes();
  await openDocumentBytes(bytes, 'sample-authorization.pdf', 'application/pdf');
};

$('reopenBtn').onclick = () => {
  if (!hasUnsavedChanges || confirm(L.confirmLeave)) $('fileInput').click();
};

window.addEventListener('dragover', e => {
  e.preventDefault();
  $('dropZone')?.classList.add('drag-over');
});
window.addEventListener('dragleave', e => {
  if (!e.relatedTarget) $('dropZone')?.classList.remove('drag-over');
});
window.addEventListener('drop', e => {
  e.preventDefault();
  $('dropZone')?.classList.remove('drag-over');
  const f = e.dataTransfer?.files?.[0];
  if (f && (!hasUnsavedChanges || confirm(L.confirmLeave))) handleSelectedFile(f);
});
window.addEventListener('beforeunload', e => {
  if (hasUnsavedChanges) e.preventDefault();
});

// ---------------- 画板手写、辅助格线与横向平移续写 ----------------
function getTintedPhotoCanvas() {
  if (tintedPhotoCache?.mask === photoMask && tintedPhotoCache.color === inkColor) {
    return tintedPhotoCache.canvas;
  }
  const c = document.createElement('canvas');
  c.width = photoMask.width;
  c.height = photoMask.height;
  const imgData = new ImageData(
    tintSignatureMask(photoMask.alpha, photoMask.width, photoMask.height, colorToRgbUnit(inkColor)),
    photoMask.width,
    photoMask.height,
  );
  c.getContext('2d').putImageData(imgData, 0, 0);
  tintedPhotoCache = { mask: photoMask, color: inkColor, canvas: c };
  return c;
}

function drawPaperGuides(pw, ph) {
  const editingItem = getEditingItem();
  inkCtx.save();

  // 基线虚线
  const baseY = Math.round(ph * 0.74);
  inkCtx.strokeStyle = '#e2e8f0';
  inkCtx.lineWidth = 1;
  inkCtx.setLineDash([5, 4]);
  inkCtx.beginPath();
  inkCtx.moveTo(14, baseY);
  inkCtx.lineTo(pw - 14, baseY);
  inkCtx.stroke();

  // 手写日期或长号码时绘制竖向分格浅辅助线（随横向平移同步滚动，仅显示在画板上，绝不导出）
  if (editingItem && editingItem.kind === 'hand') {
    const cellW = 52;
    const offset = -(padPanX % cellW);
    inkCtx.strokeStyle = '#f1f5f9';
    inkCtx.setLineDash([3, 3]);
    for (let gx = offset; gx < pw; gx += cellW) {
      if (gx < 8) continue;
      inkCtx.beginPath();
      inkCtx.moveTo(gx, Math.round(ph * 0.2));
      inkCtx.lineTo(gx, baseY + 12);
      inkCtx.stroke();
    }
  }

  inkCtx.setLineDash([]);
  inkCtx.fillStyle = '#94a3b8';
  inkCtx.font = '12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  let watermark = L.canvasWatermarkSig;
  if (editingItem) {
    if (editingItem.role === 'date' || editingItem.role === 'year' || editingItem.role === 'month' || editingItem.role === 'day') {
      watermark = L.canvasWatermarkDate(editingItem.guideHint || formatTodayString(lang));
    } else {
      watermark = L.canvasWatermarkText(itemDisplayLabel(editingItem));
    }
  }
  inkCtx.fillText(watermark, 12, 20);
  inkCtx.restore();
}

function redrawSignaturePad() {
  const pw = padRectSize?.w || 340;
  const ph = padRectSize?.h || 162;
  inkCtx.clearRect(0, 0, pw, ph);
  drawPaperGuides(pw, ph);

  if (photoMask) {
    const sc = Math.min((pw * 0.88) / photoMask.width, (ph * 0.76) / photoMask.height);
    const dw = photoMask.width * sc;
    const dh = photoMask.height * sc;
    inkCtx.drawImage(getTintedPhotoCanvas(), (pw - dw) / 2, (ph - dh) / 2, dw, dh);
  }
  if (rawStrokes.length) {
    inkCtx.save();
    inkCtx.translate(-padPanX, 0);
    drawShapedStrokes(inkCtx, computeStyledStrokes(rawStrokes, brush), colorToRgbUnit(inkColor));
    inkCtx.restore();
  }
}

function resizeSignaturePad() {
  const rect = inkCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  if (padRectSize && rawStrokes.length && (padRectSize.w !== rect.width || padRectSize.h !== rect.height)) {
    const b = measureBounds(rawStrokes);
    const isPannedLongLine = padPanX > 0 || b.width > padRectSize.w * 1.05;
    if (isPannedLongLine) {
      // 长串续写模式仅按高度等比适配，不强行把整串长号码压扁进单屏宽度
      const ky = rect.height / padRectSize.h;
      rawStrokes = rawStrokes.map(s => s.map(pt => ({ ...pt, x: pt.x * ky, y: pt.y * ky, base: pt.base * ky })));
      padPanX = Math.max(0, Math.round(padPanX * ky));
    } else {
      const sc = Math.min(1, (rect.width * 0.92) / b.width, (rect.height * 0.88) / b.height);
      const mapCenter = (center, len, oldSpan, newSpan) =>
        Math.max(0, Math.min(newSpan - len * sc, (center / oldSpan) * newSpan - (len * sc) / 2));
      const ox = mapCenter(b.x + b.width / 2, b.width, padRectSize.w, rect.width);
      const oy = mapCenter(b.y + b.height / 2, b.height, padRectSize.h, rect.height);
      rawStrokes = rawStrokes.map(s =>
        s.map(pt => ({ ...pt, x: (pt.x - b.x) * sc + ox, y: (pt.y - b.y) * sc + oy, base: pt.base * sc })),
      );
    }
    currentStroke = null;
  }

  padRectSize = { w: rect.width, h: rect.height };
  const dpr = window.devicePixelRatio || 1;
  inkCanvas.width = Math.round(rect.width * dpr);
  inkCanvas.height = Math.round(rect.height * dpr);
  inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redrawSignaturePad();
}

// 横向平移续写按钮逻辑
$('panRightBtn').onclick = () => {
  finishPadStroke();
  const pw = padRectSize?.w || 340;
  if (rawStrokes.length) {
    let maxX = -Infinity;
    for (const s of rawStrokes) for (const pt of s) maxX = Math.max(maxX, pt.x);
    padPanX = Math.round(Math.max(padPanX + pw * 0.55, maxX - pw * 0.18));
  } else {
    padPanX = Math.round(padPanX + pw * 0.6);
  }
  stashPadStateToRecord();
  refreshPadHeaderAndControls();
  redrawSignaturePad();
};

$('panLeftBtn').onclick = () => {
  finishPadStroke();
  const pw = padRectSize?.w || 340;
  padPanX = Math.max(0, Math.round(padPanX - pw * 0.6));
  stashPadStateToRecord();
  refreshPadHeaderAndControls();
  redrawSignaturePad();
};

$('panResetBtn').onclick = () => {
  finishPadStroke();
  padPanX = 0;
  stashPadStateToRecord();
  refreshPadHeaderAndControls();
  redrawSignaturePad();
};

function padWorldPoint(e) {
  const r = inkCanvas.getBoundingClientRect();
  return { x: e.clientX - r.left + padPanX, y: e.clientY - r.top };
}

function defaultBaseWidth() {
  const base = Math.max(4, Math.min(8.2, (padRectSize?.w || 360) / 84));
  // 写日期或号码时笔锋略精炼一点，方便写多位数字不粘连
  return editTarget.mode === 'item' ? base * 0.86 : base;
}

function pointerPressure(e) {
  return e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
}

function startPadStroke(e) {
  if (photoMask) {
    prevPhotoMask = photoMask;
    photoMask = null;
  }
  const p = padWorldPoint(e);
  currentStroke = [{ x: p.x, y: p.y, base: defaultBaseWidth(), speed: 0, pressure: pointerPressure(e) }];
  lastMoveTs = e.timeStamp;
  rawStrokes.push(currentStroke);
  redrawSignaturePad();
}

function extendPadStroke(e) {
  const events = e.getCoalescedEvents?.() || [];
  const list = events.length ? events : [e];
  const base = defaultBaseWidth();
  for (const ev of list) {
    const p = padWorldPoint(ev);
    const prev = currentStroke[currentStroke.length - 1];
    const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
    if (dist < 1.3) continue;
    const speed = dist / Math.max(1, ev.timeStamp - lastMoveTs);
    lastMoveTs = ev.timeStamp;
    currentStroke.push({ x: p.x, y: p.y, base, speed, pressure: pointerPressure(ev) });
  }
  redrawSignaturePad();
}

function finishPadStroke() {
  if (currentStroke) {
    currentStroke = null;
    compileActiveTarget();
  }
}

let activePointerId = null;
inkCanvas.onpointerdown = e => {
  if (e.button || (activePointerId !== null && e.pointerId !== activePointerId)) return;
  e.preventDefault();
  if ($('clickDrawToggle').checked) {
    currentStroke ? finishPadStroke() : startPadStroke(e);
  } else {
    activePointerId = e.pointerId;
    try { inkCanvas.setPointerCapture(activePointerId); } catch {}
    startPadStroke(e);
  }
};
inkCanvas.onpointermove = e => {
  if (currentStroke && (activePointerId === null || e.pointerId === activePointerId)) {
    extendPadStroke(e);
  }
};
inkCanvas.onpointerup = inkCanvas.onpointercancel = e => {
  if (!$('clickDrawToggle').checked && e.pointerId === activePointerId) {
    activePointerId = null;
    finishPadStroke();
  }
};
$('clickDrawToggle').onchange = finishPadStroke;

const SAMPLE_WAVE = Array.from({ length: 36 }, (_, i) => {
  const phase = (i / 35) * Math.PI * 2.1;
  return {
    x: 6 + i * 1.35,
    y: 11 - 5.5 * Math.sin(phase),
    base: 2.9,
    speed: 0.22 + 1.05 * Math.sin(phase / 2) ** 2,
    pressure: 0.5,
  };
});

function initBrushAndColorDom() {
  const bGroup = $('brushGroup');
  const cGroup = $('colorGroup');
  bGroup.replaceChildren();
  cGroup.replaceChildren();

  for (const b of BRUSH_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'brush-btn';
    btn.dataset.brush = b.id;
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    const lbl = document.createElement('span');
    lbl.dataset.i18n = `pen_${b.id}`;
    btn.append(cv, lbl);
    btn.onclick = () => {
      brush = b.id;
      finishPadStroke();
      refreshBrushControls();
      redrawSignaturePad();
      if (rawStrokes.length) compileActiveTarget();
    };
    bGroup.append(btn);
  }

  for (const [cid, meta] of Object.entries(INK_COLORS)) {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'color-swatch';
    sw.dataset.color = cid;
    sw.style.backgroundColor = meta.hex;
    sw.onclick = () => {
      inkColor = cid;
      finishPadStroke();
      const ed = getEditingItem();
      if (ed && ed.kind === 'text') {
        ed.color = cid;
        markDocumentDirty();
        renderOverlayBoxes();
      }
      refreshBrushControls();
      redrawSignaturePad();
      if (!isPadBlank()) compileActiveTarget();
    };
    cGroup.append(sw);
  }
}

function refreshBrushControls() {
  const dpr = window.devicePixelRatio || 1;
  for (const btn of $('brushGroup').children) {
    const bid = btn.dataset.brush;
    btn.setAttribute('aria-pressed', String(bid === brush));
    const span = btn.querySelector('span');
    if (span) span.textContent = L[`pen_${bid}`] || bid;
    const cv = btn.querySelector('canvas');
    const w = 58, h = 22;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawShapedStrokes(ctx, computeStyledStrokes([SAMPLE_WAVE], bid), colorToRgbUnit(inkColor));
  }
  for (const sw of $('colorGroup').children) {
    const cid = sw.dataset.color;
    sw.setAttribute('aria-pressed', String(cid === inkColor));
    sw.title = L[`c_${cid}`] || cid;
    sw.setAttribute('aria-label', L[`c_${cid}`] || cid);
  }
}

function compileActiveTarget() {
  $('padStatus').textContent = '';

  let compiled = null;
  if (photoMask) {
    const dataUrl = getTintedPhotoCanvas().toDataURL('image/png');
    compiled = {
      pngBytes: dataUrlToBytes(dataUrl),
      width: photoMask.width,
      height: photoMask.height,
      previewUrl: dataUrl,
      rgbUnit: colorToRgbUnit(inkColor),
    };
  } else if (rawStrokes.length) {
    const norm = normalizeStrokes(computeStyledStrokes(rawStrokes, brush));
    const scale = Math.min(3, 3200 / norm.width);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(norm.width * scale));
    c.height = Math.max(1, Math.ceil(norm.height * scale));
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    const rgbUnit = colorToRgbUnit(inkColor);
    drawShapedStrokes(ctx, norm.strokes, rgbUnit);
    compiled = {
      ...norm,
      rgbUnit,
      previewUrl: c.toDataURL('image/png'),
    };
  }

  const rec = getTargetRecord();
  if (rec) {
    rec.compiled = compiled;
    // 若为拆分式「年/月/日」空位且用户尚未手动拖移，手写后自动在槽位内水平居中
    if (compiled && rec.slotX != null && !rec.userMoved && rec.w == null && docState) {
      const dims = itemDimensions(rec);
      rec.x = Math.max(0, rec.slotX + Math.max(0, (rec.slotW - dims.w) / 2));
    }
  }
  stashPadStateToRecord();
  refreshPadHeaderAndControls();

  if (docState) {
    markDocumentDirty();
    renderOverlayBoxes();
    updateNavAndHints();
  }
}

function undoPadAction() {
  currentStroke = null;
  if (photoMask) {
    photoMask = null;
  } else {
    rawStrokes.pop();
    if (!rawStrokes.length && prevPhotoMask) {
      photoMask = prevPhotoMask;
      prevPhotoMask = null;
    }
  }
  redrawSignaturePad();
  compileActiveTarget();
}

$('undoBtn').onclick = undoPadAction;
$('clearBtn').onclick = () => {
  currentStroke = null;
  rawStrokes = [];
  photoMask = null;
  prevPhotoMask = null;
  padPanX = 0;
  redrawSignaturePad();
  compileActiveTarget();
};

function toggleFullscreenPad(forceOn) {
  const panel = $('padPanel');
  const next = forceOn ?? !panel.classList.contains('pad-fullscreen');
  panel.classList.toggle('pad-fullscreen', next);
  document.body.style.overflow = next ? 'hidden' : '';
  $('expandPadBtn').textContent = next ? L.shrinkPad : L.expandPad;
  finishPadStroke();
  resizeSignaturePad();
  refreshBrushControls();
  compileActiveTarget();
  if (!next) scrollToActiveBox();
}

$('expandPadBtn').onclick = () => toggleFullscreenPad();
$('locateBtn').onclick = () => scrollToActiveBox();

window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('padPanel').classList.contains('pad-fullscreen')) {
    toggleFullscreenPad(false);
  }
  if (
    (e.metaKey || e.ctrlKey) &&
    !e.shiftKey &&
    e.key.toLowerCase() === 'z' &&
    docState &&
    !isPadBlank() &&
    !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')
  ) {
    e.preventDefault();
    undoPadAction();
  }
});

// ---------------- 多套签名集管理 ----------------
function createNewSignatureSet() {
  stashPadStateToRecord();
  const id = nextSigId++;
  sigSets.push({ id, rawStrokes: [], photoMask: null, prevPhotoMask: null, brush, color: inkColor, panX: 0, compiled: null });
  selectEditTarget({ mode: 'sig', sid: id });
}

function deleteSignatureSet(id) {
  if (sigSets.length < 2) return;
  const remaining = sigSets.filter(s => s.id !== id);
  if (editTarget.mode === 'sig' && editTarget.sid === id) {
    selectEditTarget({ mode: 'sig', sid: remaining[0].id });
  }
  sigSets = remaining;
  if (activeSigId === id) activeSigId = remaining[0].id;
  for (const it of overlayItems) {
    if (it.kind === 'sig' && it.sid === id) it.sid = remaining[0].id;
  }
  markDocumentDirty();
  refreshPadHeaderAndControls();
  renderOverlayBoxes();
}

function renderSignatureSetTabs() {
  const container = $('sigSetTabs');
  const multi = sigSets.length > 1;
  container.hidden = !multi;
  $('multiSigTip').hidden = !multi;
  $('newSigSetBtn').hidden = multi || editTarget.mode !== 'sig';
  container.replaceChildren();
  if (!multi) return;

  sigSets.forEach((s, idx) => {
    const wrap = document.createElement('span');
    wrap.className = 'sig-tab-wrap';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sig-tab-btn';
    btn.setAttribute('aria-pressed', String(editTarget.mode === 'sig' && s.id === editTarget.sid));
    btn.textContent = L.sigTabName(idx + 1, countSigSetUsages(s.id));
    btn.onclick = () => selectEditTarget({ mode: 'sig', sid: s.id });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'sig-tab-del';
    del.textContent = '×';
    del.title = L.delSigSet;
    del.onclick = () => deleteSignatureSet(s.id);

    wrap.append(btn, del);
    container.append(wrap);
  });

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn-link btn-xs';
  addBtn.textContent = L.addAnotherSig;
  addBtn.onclick = createNewSignatureSet;
  container.append(addBtn);
}

$('newSigSetBtn').onclick = createNewSignatureSet;

// ---------------- 纸面手写拍照抠图与本机签名库 ----------------
$('photoImportBtn').onclick = () => $('photoInput').click();
$('photoInput').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const bm = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const sc = Math.min(1, 1600 / Math.max(bm.width, bm.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bm.width * sc));
    c.height = Math.max(1, Math.round(bm.height * sc));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bm, 0, 0, c.width, c.height);
    const mask = extractSignatureMask(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (!mask) throw new Error('NO_INK');

    finishPadStroke();
    rawStrokes = [];
    padPanX = 0;
    prevPhotoMask = null;
    photoMask = mask;
    redrawSignaturePad();
    compileActiveTarget();
  } catch (err) {
    console.error(err);
    $('padStatus').textContent = L.photoErrMsg;
  }
};

function serializePhotoMaskPng() {
  const c = document.createElement('canvas');
  c.width = photoMask.width;
  c.height = photoMask.height;
  c.getContext('2d').putImageData(
    new ImageData(tintSignatureMask(photoMask.alpha, photoMask.width, photoMask.height, [0, 0, 0]), photoMask.width, photoMask.height),
    0,
    0,
  );
  return c.toDataURL('image/png');
}

$('saveVaultBtn').onclick = async () => {
  if (editTarget.mode !== 'sig') return;
  finishPadStroke();
  if (isPadBlank()) return;
  const sigRec = getSigSet(editTarget.sid);
  if (!sigRec?.compiled) compileActiveTarget();
  const comp = sigRec.compiled;
  try {
    const img = new Image();
    img.src = comp.previewUrl;
    await img.decode().catch(() => {});
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 160;
    thumbCanvas.height = 54;
    const tctx = thumbCanvas.getContext('2d');
    const k = Math.min(160 / comp.width, 54 / comp.height);
    tctx.drawImage(img, (160 - comp.width * k) / 2, (54 - comp.height * k) / 2, comp.width * k, comp.height * k);
    const thumb = thumbCanvas.toDataURL('image/png');

    saveSignatureToVault(
      photoMask
        ? { maskPng: serializePhotoMaskPng(), color: inkColor, thumb }
        : { rawStrokes, brush, color: inkColor, thumb },
    );
    $('padStatus').textContent = L.vaultSavedMsg;
    renderVaultList();
  } catch (err) {
    console.error(err);
    $('padStatus').textContent = L.vaultErrMsg;
  }
};

function renderVaultList() {
  const entries = loadSavedSignatures();
  const sec = $('vaultSection');
  const listEl = $('vaultList');
  sec.hidden = !entries.length || editTarget.mode !== 'sig';
  listEl.replaceChildren();
  if (sec.hidden) return;

  for (const entry of entries) {
    const wrap = document.createElement('span');
    wrap.className = 'vault-item';

    const useBtn = document.createElement('button');
    useBtn.type = 'button';
    useBtn.className = 'vault-thumb-btn';
    useBtn.title = L.useVaultItem;
    const im = new Image();
    im.src = entry.thumb || '';
    im.alt = '';
    useBtn.append(im);
    useBtn.onclick = () => applyVaultEntry(entry);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'vault-del-btn';
    delBtn.textContent = '×';
    delBtn.title = L.removeVaultItem;
    delBtn.onclick = () => {
      removeSignatureFromVault(entry.id);
      renderVaultList();
    };

    wrap.append(useBtn, delBtn);
    listEl.append(wrap);
  }
}

$('clearVaultBtn').onclick = () => {
  if (confirm(L.clearVaultConfirm)) {
    clearSignatureVault();
    renderVaultList();
  }
};

async function applyVaultEntry(entry) {
  finishPadStroke();
  prevPhotoMask = null;
  padPanX = 0;
  inkColor = INK_COLORS[entry.color] ? entry.color : 'black';

  if (entry.maskPng) {
    const im = new Image();
    im.src = entry.maskPng;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(im, 0, 0);
    const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
    const alpha = new Uint8Array(c.width * c.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
    rawStrokes = [];
    photoMask = { alpha, width: c.width, height: c.height };
  } else if (Array.isArray(entry.rawStrokes)) {
    brush = BRUSH_LIST.some(b => b.id === entry.brush) ? entry.brush : 'gel';
    photoMask = null;
    const b = measureBounds(entry.rawStrokes);
    const pw = padRectSize?.w || 340;
    const ph = padRectSize?.h || 162;
    const sc = Math.min(1, (pw * 0.88) / b.width, (ph * 0.78) / b.height);
    const ox = (pw - b.width * sc) / 2;
    const oy = (ph - b.height * sc) / 2;
    rawStrokes = entry.rawStrokes.map(s =>
      s.map(pt => ({ ...pt, x: (pt.x - b.x) * sc + ox, y: (pt.y - b.y) * sc + oy, base: (pt.base || 4.5) * sc })),
    );
  }

  refreshBrushControls();
  redrawSignaturePad();
  compileActiveTarget();
}

// ---------------- 页面渲染、几何比例与全字段手写框 ----------------
function markDocumentDirty() {
  hasUnsavedChanges = overlayItems.some(isItemFilled) || !isPadBlank();
  lastExportedFile = null;
  $('exportStatus').textContent = '';
  $('shareFileBtn').hidden = true;
  $('inAppResult').hidden = true;
}

function sigAspectRatio(item) {
  const c = compiledForOverlayItem(item);
  return c ? c.height / c.width : 0.34;
}

function sigWidth(item) {
  return item.w ?? Math.min(112, 38 / sigAspectRatio(item), docState.views[item.page].w * 0.58);
}

function handBoxDimensions(item) {
  const pageW = docState.views[item.page].w;
  const baseH = item.targetHeight || 18;
  const comp = item.compiled;
  if (!comp) {
    const emptyW = item.w ?? Math.max(48, Math.min(118, item.slotW ? item.slotW * 0.92 : 92));
    return { w: emptyW, h: baseH };
  }
  const aspect = comp.height / comp.width;
  if (item.w != null) {
    return { w: item.w, h: item.w * aspect };
  }
  const naturalW = baseH / aspect;
  const maxAllowedW = Math.max(32, pageW - item.x - 6);
  const w = Math.min(naturalW, maxAllowedW);
  return { w, h: w * aspect };
}

function textFontFamily(str) {
  return isAsciiPrintable(str)
    ? 'Helvetica, Arial, sans-serif'
    : 'system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';
}

function measureTextBoxWidth(item) {
  measureCtx.font = `${item.size}px ${textFontFamily(item.value || '')}`;
  const content = item.value || L.textPlaceholder;
  return Math.max(item.size * 3.6, measureCtx.measureText(content).width + item.size * 2.4);
}

function itemDimensions(item) {
  if (item.kind === 'check') return { w: item.size, h: item.size };
  if (item.kind === 'text') return { w: measureTextBoxWidth(item), h: item.size * 1.35 };
  if (item.kind === 'hand') return handBoxDimensions(item);
  const w = sigWidth(item);
  return { w, h: w * sigAspectRatio(item) };
}

function defaultPageFontSize(pageIdx) {
  return Math.max(9, Math.round((docState.views[pageIdx].h / 842) * 11.5));
}

function defaultHandLineHeight(pageIdx, zoneH) {
  const base = zoneH ? zoneH * 1.55 : defaultPageFontSize(pageIdx) * 1.65;
  return Math.max(15, Math.min(26, Math.round(base)));
}

function isNearZone(item, zone) {
  return item.page === zone.page && Math.abs(item.x - zone.x) < 58 && Math.abs(item.bottom - zone.bottom) < 28;
}

function createHandItem({ page, x, bottom, role = 'text', customLabel = '', guideHint = '', zoneH = null, slotX = null, slotW = null }) {
  return {
    id: newItemId(),
    kind: 'hand',
    role,
    customLabel,
    guideHint,
    page,
    x,
    bottom,
    w: null,
    targetHeight: defaultHandLineHeight(page, zoneH),
    slotX,
    slotW,
    userMoved: false,
    rawStrokes: [],
    photoMask: null,
    prevPhotoMask: null,
    brush,
    color: inkColor,
    panX: 0,
    compiled: null,
    value: '',
  };
}

function insertDateZoneItems(zone) {
  const now = new Date();
  const created = [];

  if (zone.parts) {
    const roles = ['year', 'month', 'day'];
    const hints = [String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')];
    zone.parts.forEach((slot, idx) => {
      const it = createHandItem({
        page: zone.page,
        x: slot.x + 2,
        bottom: zone.bottom + 1,
        role: roles[idx],
        guideHint: hints[idx],
        zoneH: zone.h,
        slotX: slot.x,
        slotW: slot.w,
      });
      overlayItems.push(it);
      created.push(it);
    });
  } else {
    const it = createHandItem({
      page: zone.page,
      x: zone.x,
      bottom: zone.bottom + 1,
      role: 'date',
      guideHint: `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`,
      zoneH: zone.h,
    });
    overlayItems.push(it);
    created.push(it);
  }
  return created;
}

function autoPopulateFieldsForParty(party) {
  const mySigs = docState.sigZones.filter(z => !party || !z.party || z.party === party);
  for (const z of mySigs) {
    if (!overlayItems.some(it => it.kind === 'sig' && isNearZone(it, z))) {
      overlayItems.push({ id: newItemId(), kind: 'sig', sid: activeSigId, page: z.page, x: z.x, bottom: z.bottom, w: null });
    }
  }

  let placedDates = 0;
  for (const dz of docState.dateZones) {
    const owner = matchNearestSigOwner(dz, docState.sigZones);
    if (party && owner?.party && owner.party !== party) continue;
    if (overlayItems.some(it => (it.kind === 'hand' || it.kind === 'text') && isNearZone(it, dz))) continue;
    insertDateZoneItems(dz);
    placedDates++;
  }

  docState.chosenParty = party;
  docState.askParties = null;
  docState.autoStats = { sigs: mySigs.length, dates: placedDates };
}

function countRemainingUnfilled() {
  let n = 0;
  for (const it of overlayItems) {
    if (!isItemFilled(it)) n++;
  }
  return n;
}

function updateNavAndHints() {
  if (!docState) return;
  const total = docState.pdfDoc.numPages;
  $('pageIndicator').textContent = L.pageInfo(currentPage + 1, total);
  $('prevPageBtn').disabled = currentPage === 0;
  $('nextPageBtn').disabled = currentPage >= total - 1;

  const picker = $('partyPicker');
  const hint = $('placeHint');
  picker.replaceChildren();
  picker.hidden = !docState.askParties;

  if (docState.askParties) {
    hint.textContent = L.askPartyPrompt;
    for (const p of docState.askParties) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-tool btn-accent';
      btn.textContent = L.iAmParty(p);
      btn.onclick = () => {
        autoPopulateFieldsForParty(p);
        markDocumentDirty();
        refreshPadHeaderAndControls();
        updateNavAndHints();
        renderOverlayBoxes();
        scrollToActiveBox();
      };
      picker.append(btn);
    }
  } else if (docState.grayImg && !docState.sigZones.length) {
    const tappedActive = overlayItems.includes(docState.tappedItem);
    hint.textContent = (tappedActive ? L.hintTappedLine : L.hintTapLine) + (docState.usedVault ? L.usedVaultHint : '');
  } else if (!docState.sigZones.length && !docState.autoStats?.dates) {
    hint.textContent = L.hintManual + (docState.usedVault ? L.usedVaultHint : '');
  } else {
    hint.textContent =
      L.hintAutoPlaced(
        docState.autoStats?.sigs || 0,
        docState.autoStats?.dates || 0,
        docState.chosenParty,
        countRemainingUnfilled(),
      ) + (docState.usedVault ? L.usedVaultHint : '');
  }
}

async function renderCurrentPdfPage() {
  if (!docState) return;
  const pageIdx = currentPage;
  const page = await docState.pdfDoc.getPage(pageIdx + 1);
  if (pageIdx !== currentPage) return;

  const v0 = docState.views[pageIdx];
  const stageWidth = $('pageStage').clientWidth || 760;
  $('pdfCanvas').style.aspectRatio = `${v0.w} / ${v0.h}`;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.min((stageWidth * dpr) / v0.w, 4096 / Math.max(v0.w, v0.h));
  const viewport = page.getViewport({ scale });

  renderTask?.cancel();
  const off = document.createElement('canvas');
  off.width = Math.ceil(viewport.width);
  off.height = Math.ceil(viewport.height);
  renderTask = page.render({ canvasContext: off.getContext('2d'), canvas: off, viewport });

  try {
    await renderTask.promise;
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') console.error(err);
    return;
  }
  if (pageIdx !== currentPage) return;

  const target = $('pdfCanvas');
  target.width = off.width;
  target.height = off.height;
  target.getContext('2d').drawImage(off, 0, 0);
}

function navigateToPage(pIdx) {
  currentPage = Math.max(0, Math.min(docState.pdfDoc.numPages - 1, pIdx));
  const v = docState.views[currentPage];
  $('pdfCanvas').style.aspectRatio = `${v.w} / ${v.h}`;
  updateNavAndHints();
  renderOverlayBoxes();
  renderCurrentPdfPage();
}

$('prevPageBtn').onclick = () => navigateToPage(currentPage - 1);
$('nextPageBtn').onclick = () => navigateToPage(currentPage + 1);

function findFreeCenterSpot(boxW, boxH = 18) {
  const v = docState.views[currentPage];
  const stageW = $('pageStage').clientWidth || v.w;
  const x = Math.max(8, (v.w - boxW) / 2);
  const gap = 46 / (stageW / v.w);

  const collides = bottom =>
    overlayItems.some(it => {
      if (it.page !== currentPage) return false;
      const d = itemDimensions(it);
      return x < it.x + d.w + gap && it.x < x + boxW + gap && bottom - boxH < it.bottom + gap && it.bottom - d.h < bottom + gap;
    });

  for (let step = 0; step < 50; step++) {
    const dir = step % 2 ? -1 : 1;
    const candidateBottom = v.h * 0.5 + dir * Math.ceil(step / 2) * ((boxH + gap) / 2);
    if (candidateBottom > boxH + 6 && candidateBottom < v.h - 6 && !collides(candidateBottom)) {
      return { page: currentPage, x, bottom: candidateBottom };
    }
  }
  return { page: currentPage, x, bottom: v.h * 0.5 };
}

$('addSigBtn').onclick = () => {
  const w = Math.min(112, docState.views[currentPage].w * 0.58);
  const pos = findFreeCenterSpot(w, w * 0.34);
  const item = { id: newItemId(), kind: 'sig', sid: activeSigId, page: pos.page, x: pos.x, bottom: pos.bottom, w: null };
  overlayItems.push(item);
  markDocumentDirty();
  selectEditTarget({ mode: 'sig', sid: activeSigId });
  scrollToActiveBox();
};

$('addDateBtn').onclick = () => {
  const unfilled = docState.dateZones.find(
    z => z.page === currentPage && !overlayItems.some(it => (it.kind === 'hand' || it.kind === 'text') && isNearZone(it, z)),
  );
  let targetItem;
  if (unfilled) {
    const created = insertDateZoneItems(unfilled);
    targetItem = created[0];
  } else {
    const now = new Date();
    const pos = findFreeCenterSpot(96, 20);
    targetItem = createHandItem({
      page: pos.page,
      x: pos.x,
      bottom: pos.bottom,
      role: 'date',
      guideHint: `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`,
    });
    overlayItems.push(targetItem);
  }
  markDocumentDirty();
  selectEditTarget({ mode: 'item', itemId: targetItem.id });
  scrollToActiveBox();
};

$('addTextBtn').onclick = () => {
  const pos = findFreeCenterSpot(110, 20);
  const item = createHandItem({
    page: pos.page,
    x: pos.x,
    bottom: pos.bottom,
    role: 'text',
  });
  overlayItems.push(item);
  markDocumentDirty();
  selectEditTarget({ mode: 'item', itemId: item.id });
  scrollToActiveBox();
};

$('addCheckBtn').onclick = () => {
  const sz = defaultPageFontSize(currentPage) * 1.15;
  const pos = findFreeCenterSpot(sz, sz);
  overlayItems.push({
    id: newItemId(),
    kind: 'check',
    page: pos.page,
    x: pos.x,
    bottom: pos.bottom,
    size: sz,
    color: inkColor,
  });
  markDocumentDirty();
  renderOverlayBoxes();
  updateNavAndHints();
};

// 图片/扫描件点击自动贴横线
$('pdfCanvas').onclick = e => {
  if (!docState?.grayImg || docState.sigZones.length) return;
  const v = docState.views[currentPage];
  const rect = $('pdfCanvas').getBoundingClientRect();
  const cssScale = rect.width / v.w;
  const grayScale = docState.grayImg.width / v.w;

  const clickX = (e.clientX - rect.left) / cssScale;
  const clickY = (e.clientY - rect.top) / cssScale;
  const rule = findHorizontalRuleNear(docState.grayImg, clickX * grayScale, clickY * grayScale);

  let item = overlayItems.includes(docState.tappedItem) ? docState.tappedItem : null;
  if (!item) {
    item = { id: newItemId(), kind: 'sig', sid: activeSigId, page: currentPage, x: clickX, bottom: clickY, w: null };
    overlayItems.push(item);
    docState.tappedItem = item;
  }
  item.page = currentPage;

  if (rule) {
    const ruleLenPt = (rule.xEnd - rule.xStart) / grayScale;
    item.w = Math.max(52, Math.min(172, ruleLenPt * 0.8, v.w * 0.6));
    item.x = (rule.xStart + rule.xEnd) / 2 / grayScale - item.w / 2;
    item.bottom = rule.yCenter / grayScale + 1;
  } else {
    item.w = null;
    const w = sigWidth(item);
    item.x = clickX - w / 2;
    item.bottom = clickY + (w * sigAspectRatio(item)) / 2;
  }

  const finalW = sigWidth(item);
  item.x = Math.max(0, Math.min(v.w - finalW, item.x));
  item.bottom = Math.max(finalW * sigAspectRatio(item), Math.min(v.h, item.bottom));

  markDocumentDirty();
  selectEditTarget({ mode: 'sig', sid: item.sid });
  renderOverlayBoxes();
  updateNavAndHints();
};

function scrollToActiveBox() {
  if (!overlayItems.length) return;
  const activeEl = $('pageStage').querySelector('.overlay-box.is-editing') || $('pageStage').querySelector('.overlay-box:last-of-type');
  activeEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function isExportDisabled() {
  // 只要页面上至少有一处已完成的手写内容、有效文字或勾选即可导出（未填空白框导出时自动跳过）
  return !overlayItems.some(isItemFilled);
}

function renderOverlayBoxes() {
  if (!docState) return;
  const stage = $('pageStage');
  stage.querySelectorAll('.overlay-box, .field-flag').forEach(el => el.remove());

  const blank = isPadBlank();
  $('undoBtn').disabled = blank;
  $('clearBtn').disabled = blank;
  $('locateBtn').disabled = !overlayItems.length;
  $('exportPrimaryBtn').disabled = isExportDisabled();
  $('exportPdfAltBtn').disabled = isExportDisabled();
  renderSignatureSetTabs();
  renderTargetPills();

  const v = docState.views[currentPage];
  const stageWidth = stage.clientWidth || v.w;
  const k = stageWidth / v.w;
  const multiSig = sigSets.length > 1;

  const appendQuickFlag = (zone, text, extraCls, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `field-flag ${extraCls}`;
    btn.textContent = text;
    btn.style.left = `${Math.min(zone.x * k, Math.max(0, stageWidth - 118))}px`;
    btn.style.top = `${Math.max(4, zone.bottom * k - 28)}px`;
    btn.onclick = onClick;
    stage.append(btn);
  };

  for (const sz of docState.sigZones) {
    if (sz.page === currentPage && !overlayItems.some(it => it.kind === 'sig' && isNearZone(it, sz))) {
      appendQuickFlag(sz, L.flagSignHere, '', () => {
        const it = { id: newItemId(), kind: 'sig', sid: activeSigId, page: sz.page, x: sz.x, bottom: sz.bottom, w: null };
        overlayItems.push(it);
        markDocumentDirty();
        selectEditTarget({ mode: 'sig', sid: activeSigId });
      });
    }
  }

  for (const dz of docState.dateZones) {
    if (dz.page === currentPage && !overlayItems.some(it => (it.kind === 'hand' || it.kind === 'text') && isNearZone(it, dz))) {
      appendQuickFlag(dz, L.flagDateHere, 'flag-date', () => {
        const created = insertDateZoneItems(dz);
        markDocumentDirty();
        selectEditTarget({ mode: 'item', itemId: created[0].id });
      });
    }
  }

  for (const pz of docState.promptZones) {
    if (pz.page === currentPage && !overlayItems.some(it => (it.kind === 'hand' || it.kind === 'text') && isNearZone(it, pz))) {
      appendQuickFlag(pz, L.flagTextHere(pz.label), 'flag-prompt', () => {
        const it = createHandItem({
          page: pz.page,
          x: pz.x,
          bottom: pz.bottom + 1,
          role: 'text',
          customLabel: pz.label,
          zoneH: pz.h,
        });
        overlayItems.push(it);
        markDocumentDirty();
        selectEditTarget({ mode: 'item', itemId: it.id });
      });
    }
  }

  for (const item of overlayItems.filter(it => it.page === currentPage)) {
    const compiled = compiledForOverlayItem(item);
    const cssInk = colorToCss(item.color || 'black');
    const isEditingThis =
      (item.kind === 'sig' && editTarget.mode === 'sig' && item.sid === editTarget.sid) ||
      ((item.kind === 'hand' || item.kind === 'text') && editTarget.mode === 'item' && item.id === editTarget.itemId);

    const isEmptyVisual = (item.kind === 'sig' || item.kind === 'hand') && !compiled;

    const box = document.createElement('div');
    box.className =
      `overlay-box kind-${item.kind}` +
      (isEmptyVisual ? ' box-empty' : '') +
      (isEditingThis ? ' is-editing' : '');
    box.tabIndex = 0;
    box.setAttribute('role', 'group');

    let textInput = null;
    if (item.kind === 'sig' || item.kind === 'hand') {
      if (compiled) {
        const im = new Image();
        im.src = compiled.previewUrl;
        im.alt = '';
        im.draggable = false;
        box.append(im);
      } else {
        const tip = document.createElement('span');
        tip.textContent = item.kind === 'sig' ? L.emptySigBox : L.emptyHandBox(itemDisplayLabel(item));
        box.append(tip);
      }

      if (item.kind === 'sig' && multiSig) {
        const idx = sigSets.findIndex(s => s.id === item.sid);
        const badge = document.createElement('button');
        badge.type = 'button';
        badge.className = 'sig-badge';
        badge.textContent = String(idx + 1);
        badge.title = L.swapSigTag;
        badge.onpointerdown = ev => ev.stopPropagation();
        badge.onclick = () => {
          item.sid = sigSets[(idx + 1) % sigSets.length].id;
          markDocumentDirty();
          selectEditTarget({ mode: 'sig', sid: item.sid });
        };
        box.append(badge);
      }
    } else if (item.kind === 'text') {
      const grip = document.createElement('span');
      grip.className = 'drag-grip';
      grip.textContent = '⠿';
      grip.setAttribute('aria-hidden', 'true');

      textInput = document.createElement('input');
      textInput.type = 'text';
      textInput.value = item.value;
      textInput.placeholder = L.textPlaceholder;
      textInput.spellcheck = false;
      textInput.style.color = cssInk;
      textInput.onfocus = () => {
        if (editTarget.mode !== 'item' || editTarget.itemId !== item.id) {
          selectEditTarget({ mode: 'item', itemId: item.id });
        }
      };
      textInput.oninput = () => {
        item.value = textInput.value;
        markDocumentDirty();
        applyBoxGeometry();
        renderTargetPills();
        $('exportPrimaryBtn').disabled = isExportDisabled();
        $('exportPdfAltBtn').disabled = isExportDisabled();
      };
      textInput.onkeydown = ev => ev.stopPropagation();
      box.append(grip, textInput);
    } else if (item.kind === 'check') {
      box.style.color = cssInk;
      const svgNs = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNs, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(svgNs, 'path');
      path.setAttribute('d', 'M3.4 13.2 9.8 19.4 21 4.4');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '3.2');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.append(path);
      box.append(svg);
    }

    const resizeHandle = document.createElement('i');
    resizeHandle.className = 'resize-dot';
    if ((item.kind !== 'sig' && item.kind !== 'hand') || compiled) box.append(resizeHandle);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'box-del';
    delBtn.textContent = '×';
    delBtn.title = L.deleteItem;
    delBtn.onpointerdown = ev => ev.stopPropagation();
    const removeItem = () => {
      const wasEditing = editTarget.mode === 'item' && editTarget.itemId === item.id;
      overlayItems = overlayItems.filter(x => x !== item);
      markDocumentDirty();
      if (wasEditing) {
        selectEditTarget({ mode: 'sig', sid: activeSigId });
      } else {
        refreshPadHeaderAndControls();
        renderOverlayBoxes();
        updateNavAndHints();
      }
    };
    delBtn.onclick = removeItem;
    box.append(delBtn);

    const clampItem = () => {
      const d = itemDimensions(item);
      item.x = Math.max(0, Math.min(v.w - d.w, item.x));
      item.bottom = Math.max(d.h, Math.min(v.h, item.bottom));
    };

    const applyBoxGeometry = () => {
      const d = itemDimensions(item);
      box.style.left = `${item.x * k}px`;
      box.style.top = `${(item.bottom - d.h) * k}px`;
      box.style.width = `${d.w * k}px`;
      box.style.height = `${d.h * k}px`;
      if (textInput) {
        textInput.style.fontSize = `${item.size * k}px`;
        textInput.style.fontFamily = textFontFamily(item.value);
      }
    };
    applyBoxGeometry();

    box.onpointerdown = ev => {
      if (ev.button || ev.target === textInput) return;
      ev.preventDefault();
      box.focus({ preventScroll: true });
      try { box.setPointerCapture(ev.pointerId); } catch {}

      const resizing = ev.target === resizeHandle;
      const startDims = itemDimensions(item);
      const orig = { x: item.x, bottom: item.bottom, w: startDims.w, h: startDims.h, size: item.size };
      const startX = ev.clientX;
      const startY = ev.clientY;
      let dragged = false;

      box.onpointermove = mv => {
        const dx = (mv.clientX - startX) / k;
        const dy = (mv.clientY - startY) / k;
        if (!dragged && Math.hypot(dx, dy) * k < 3) return;
        if (!dragged) {
          dragged = true;
          item.userMoved = true;
          markDocumentDirty();
        }
        if (resizing && (item.kind === 'sig' || item.kind === 'hand')) {
          const aspect = orig.h / orig.w;
          item.w = Math.max(18, Math.min(v.w - item.x, orig.w + dx));
          item.bottom = orig.bottom + (item.w - orig.w) * aspect;
        } else if (resizing) {
          const prevH = itemDimensions(item).h;
          item.size = Math.max(7, Math.min(72, orig.size * ((orig.w + dx) / orig.w)));
          item.bottom += itemDimensions(item).h - prevH;
        } else {
          item.x = orig.x + dx;
          item.bottom = orig.bottom + dy;
        }
        clampItem();
        applyBoxGeometry();
      };

      box.onpointerup = box.onpointercancel = () => {
        box.onpointermove = null;
        if (dragged) {
          renderOverlayBoxes();
        } else if (item.kind === 'sig') {
          selectEditTarget({ mode: 'sig', sid: item.sid });
        } else if (item.kind === 'hand' || item.kind === 'text') {
          selectEditTarget({ mode: 'item', itemId: item.id });
        }
      };
    };

    box.onkeydown = ev => {
      if (ev.target !== box) return;
      const step = ev.shiftKey ? 5 : 1;
      const delta = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }[ev.key];
      if (delta) {
        ev.preventDefault();
        item.userMoved = true;
        item.x += delta[0];
        item.bottom += delta[1];
        clampItem();
        markDocumentDirty();
        applyBoxGeometry();
      } else if (ev.key === 'Backspace' || ev.key === 'Delete') {
        ev.preventDefault();
        removeItem();
      }
    };

    stage.append(box);
    if (pendingFocusItem === item && textInput) {
      pendingFocusItem = null;
      textInput.focus({ preventScroll: true });
      textInput.select();
    }
  }
}

// ---------------- 无损导出 PDF / 原尺寸图片 ----------------
function rasterizeUnicodeText(item) {
  const superScale = 4;
  measureCtx.font = `${item.size}px ${textFontFamily(item.value)}`;
  const w = Math.max(item.size, measureCtx.measureText(item.value).width + item.size * 0.4);
  const h = item.size * 1.32;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * superScale);
  c.height = Math.ceil(h * superScale);
  const ctx = c.getContext('2d');
  ctx.scale(superScale, superScale);
  ctx.font = `${item.size}px ${textFontFamily(item.value)}`;
  ctx.fillStyle = colorToCss(item.color || 'black');
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(item.value, item.size * 0.15, h - item.size * 0.28);
  return { bytes: dataUrlToBytes(c.toDataURL('image/png')), w, h };
}

async function triggerFileDelivery(fileObj, imagePreviewUrl = null) {
  lastExportedFile = fileObj;
  if (IN_APP_ENV && imagePreviewUrl) {
    $('inAppResultImg').src = imagePreviewUrl;
    $('inAppResult').hidden = false;
    $('inAppResult').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  if (!IN_APP_ENV && matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [fileObj] })) {
    try {
      await navigator.share({ files: [fileObj] });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  const a = document.createElement('a');
  const blobUrl = URL.createObjectURL(fileObj);
  a.href = blobUrl;
  a.download = fileObj.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

async function exportSignedDocument(forcePdf = false) {
  finishPadStroke();
  if (!docState || isExportDisabled()) return;

  const isMine = z => !docState.chosenParty || !z.party || z.party === docState.chosenParty;
  const unfilledSigs = docState.sigZones.filter(
    z => isMine(z) && !overlayItems.some(it => it.kind === 'sig' && isItemFilled(it) && isNearZone(it, z)),
  ).length;
  const unfilledDates = docState.dateZones.filter(z => {
    const owner = matchNearestSigOwner(z, docState.sigZones);
    return (!owner || isMine(owner)) && !overlayItems.some(it => (it.kind === 'hand' || it.kind === 'text') && isItemFilled(it) && isNearZone(it, z));
  }).length;

  if ((unfilledSigs || unfilledDates) && !confirm(L.confirmMissing(unfilledSigs, unfilledDates))) {
    const next = findNextUnfilledTarget();
    if (next) selectEditTarget(next);
    return;
  }

  $('exportPrimaryBtn').disabled = true;
  $('exportPdfAltBtn').disabled = true;
  $('exportStatus').textContent = L.savingMsg;

  try {
    const activeItems = overlayItems
      .filter(isItemFilled)
      .map(it => {
        if (it.kind === 'sig' || it.kind === 'hand') {
          const dims = itemDimensions(it);
          return {
            kind: it.kind,
            page: it.page,
            x: it.x,
            bottom: it.bottom,
            w: dims.w,
            sig: compiledForOverlayItem(it),
          };
        }
        return {
          ...it,
          rgbUnit: colorToRgbUnit(it.color || 'black'),
          rasterPng: it.kind === 'text' && !isAsciiPrintable(it.value) ? rasterizeUnicodeText(it) : null,
        };
      });

    const stampedPdfBytes = await stampPdfDocument(
      docState.bytes,
      activeItems,
      docState.views.map(v => v.transform),
    );

    const verifyDoc = await pdfjs.getDocument({ data: stampedPdfBytes.slice(), isEvalSupported: false }).promise;
    const verifiedPages = verifyDoc.numPages;
    if (verifiedPages !== docState.pdfDoc.numPages) throw new Error('PAGE_MISMATCH');

    const baseName = docState.name.replace(/\.[^.]+$/, '') + L.fileSuffix;

    if (docState.origImg && !forcePdf) {
      const page1 = await verifyDoc.getPage(1);
      const vp = page1.getViewport({ scale: docState.origImg.width / docState.views[0].w });
      const outCanvas = document.createElement('canvas');
      outCanvas.width = docState.origImg.width;
      outCanvas.height = docState.origImg.height;
      await page1.render({ canvasContext: outCanvas.getContext('2d'), canvas: outCanvas, viewport: vp, intent: 'print' }).promise;

      const mime = docState.origImg.mimeType;
      const ext = mime === 'image/png' ? '.png' : '.jpg';
      const imgBlob = await new Promise(resolve => outCanvas.toBlob(resolve, mime, 0.93));
      const imgFile = new File([imgBlob], baseName + ext, { type: mime });
      await triggerFileDelivery(imgFile, URL.createObjectURL(imgBlob));
    } else {
      const pdfFile = new File([stampedPdfBytes], `${baseName}.pdf`, { type: 'application/pdf' });
      await triggerFileDelivery(pdfFile);
    }

    verifyDoc.loadingTask.destroy();
    hasUnsavedChanges = false;
    $('exportStatus').textContent = L.savedSuccess(lastExportedFile.name, verifiedPages, activeItems.length);
    $('shareFileBtn').hidden = !(navigator.canShare?.({ files: [lastExportedFile] }));
  } catch (err) {
    console.error(err);
    $('exportStatus').textContent = L.errExportFailed;
  } finally {
    $('exportPrimaryBtn').disabled = isExportDisabled();
    $('exportPdfAltBtn').disabled = isExportDisabled();
  }
}

$('exportPrimaryBtn').onclick = () => exportSignedDocument(false);
$('exportPdfAltBtn').onclick = () => exportSignedDocument(true);
$('shareFileBtn').onclick = () => {
  if (lastExportedFile) navigator.share({ files: [lastExportedFile] }).catch(() => {});
};

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!docState) return;
    resizeSignaturePad();
    refreshBrushControls();
    renderOverlayBoxes();
    renderCurrentPdfPage();
  }, 120);
});

// 初始化启动
initBrushAndColorDom();
applyTranslations();
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
