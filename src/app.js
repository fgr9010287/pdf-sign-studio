// InkSign Global Studio Controller:
// 100% Client-Side Wet-Ink Handwriting, Photo Shadow Removal, AcroForm + US/EU Layout Detection,
// All-Page Initials, Realistic Print & Scan Optics, and Offline ECDSA License Verification.

import * as pdfjs from '../vendor/pdfjs/pdf.min.mjs';
import { COPY as L } from './i18n.js';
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
import {
  preparePhotoContrastField,
  buildMaskFromContrastField,
  tintSignatureMask,
} from './photo-matting.js';
import {
  loadSavedSignatures,
  saveSignatureToVault,
  removeSignatureFromVault,
  clearSignatureVault,
} from './sig-vault.js';
import {
  detectSignatureZones,
  detectInitialsZones,
  detectDateZones,
  detectTextPromptZones,
  detectAcroFormZones,
  matchNearestSigOwner,
} from './field-detector.js';
import { findHorizontalRuleNear } from './line-snap.js';
import {
  openPdfDocument,
  wrapImageBytesAsPdf,
  stampPdfDocument,
  buildRasterizedScanPdf,
  buildDemoPdfBytes,
  isAsciiPrintable,
  EncryptedPdfError,
} from './pdf-stamper.js';
import {
  applyScanOpticsToCanvas,
  renderDocumentAsScannedPages,
} from './scan-effect.js';
import { SITE_CONFIG, buildWaitlistMailto, captureFirstTouchAttribution, decorateCheckoutUrl } from './site-config.js';
import {
  loadActiveLicense,
  activateLicenseToken,
  grantEarlyAccessPass,
  consumeUrlLicenseParam,
  clearSavedLicense,
} from './license.js';
import {
  detectInAppBrowser,
  detectDefaultDateOrder,
  formatTodayParts,
  formatTodayString,
  classifySupportedFile,
} from './env-utils.js';

const $ = id => document.getElementById(id);
const VENDOR_PDFJS_URL = new URL('../vendor/pdfjs/', import.meta.url).href;
const IN_APP_ENV = detectInAppBrowser();

let dateOrder = detectDefaultDateOrder();
let licenseState = { active: false };
let exportMode = 'clean'; // 'clean' | 'scan'
let scanPreset = 'office';
let pendingExportAfterUnlock = null;

// Spawn pdf.worker via same-origin Blob URL so strict CSP is inherited cleanly
let workerInitPromise = null;
function ensurePdfWorker() {
  return (workerInitPromise ??= (async () => {
    const res = await fetch(`${VENDOR_PDFJS_URL}pdf.worker.min.mjs`);
    const blob = await res.blob();
    const url = URL.createObjectURL(new Blob([blob], { type: 'text/javascript' }));
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(url, { type: 'module' });
  })());
}

// Document session state
let docState = null;
let currentPage = 0;
let overlayItems = [];
let itemSeq = 1;
let hasUnsavedChanges = false;
let loadSeq = 0;
let pendingFocusItem = null;
let lastExportedFile = null;
let renderTask = null;

function makeBlankInkRecord(extra = {}) {
  return {
    rawStrokes: [],
    photoField: null,
    photoBoost: 0,
    photoMask: null,
    prevPhotoMask: null,
    brush: 'ballpoint',
    color: 'blue',
    panX: 0,
    compiled: null,
    ...extra,
  };
}

// Reusable signature sets + dedicated initials set
let sigSets = [makeBlankInkRecord({ id: 1 })];
let activeSigId = 1;
let nextSigId = 2;
let initialsSet = makeBlankInkRecord({ id: 'initials' });

// Active pad target: { mode: 'sig', sid: number } | { mode: 'initials' } | { mode: 'item', itemId: string }
let editTarget = { mode: 'sig', sid: 1 };

// Active pad working state
let rawStrokes = [];
let currentStroke = null;
let lastMoveTs = 0;
let padRectSize = null;
let padPanX = 0;
let brush = 'ballpoint';
let inkColor = 'blue';
let photoField = null;
let photoBoost = 0;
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
  if (editTarget.mode === 'initials') return initialsSet;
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
  rec.photoField = photoField;
  rec.photoBoost = photoBoost;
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
  photoField = rec.photoField || null;
  photoBoost = rec.photoBoost || 0;
  photoMask = nextMask;
  prevPhotoMask = rec.prevPhotoMask || null;
  padPanX = rec.panX || 0;

  if (!inheritPenIfBlank || !nextBlank) {
    brush = rec.brush || brush || 'ballpoint';
    inkColor = rec.color || inkColor || 'blue';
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
  } else if (nextTarget.mode === 'initials') {
    editTarget = { mode: 'initials' };
    loadPadStateFromRecord(initialsSet, false);
  } else {
    const it = overlayItems.find(x => x.id === nextTarget.itemId);
    if (!it) return;
    editTarget = { mode: 'item', itemId: it.id };
    if (it.kind === 'hand') {
      loadPadStateFromRecord(it, true);
    } else {
      rawStrokes = [];
      photoField = null;
      photoBoost = 0;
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
  if (item.kind === 'sig') return getSigSet(item.sid)?.compiled || null;
  if (item.kind === 'initials') return initialsSet.compiled || null;
  if (item.kind === 'hand') return item.compiled || null;
  return null;
}

function isItemFilled(item) {
  if (item.kind === 'check') return true;
  if (item.kind === 'sig' || item.kind === 'initials' || item.kind === 'hand') return !!compiledForOverlayItem(item);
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

function itemDisplayLabel(item) {
  if (item.customLabel) return item.customLabel;
  if (item.role === 'date') return L.roleDate;
  if (item.role === 'year') return L.roleYear;
  if (item.role === 'month') return L.roleMonth;
  if (item.role === 'day') return L.roleDay;
  return L.roleText;
}

function isDateRole(role) {
  return role === 'date' || role === 'year' || role === 'month' || role === 'day';
}

function refreshPadHeaderAndControls() {
  const editingItem = getEditingItem();
  const isSig = editTarget.mode === 'sig';
  const isInit = editTarget.mode === 'initials';
  const isTypedItem = editingItem?.kind === 'text';

  if (isSig) {
    $('padHeading').textContent = L.padTitleSig;
    $('padGuide').textContent = L.padGuideSig;
    $('toggleInputModeBtn').hidden = true;
    $('dateOrderBtn').hidden = true;
  } else if (isInit) {
    $('padHeading').textContent = L.padTitleInitials;
    $('padGuide').textContent = L.padGuideInitials;
    $('toggleInputModeBtn').hidden = true;
    $('dateOrderBtn').hidden = true;
  } else {
    const lbl = itemDisplayLabel(editingItem);
    $('padHeading').textContent = L.padTitleItem(lbl);
    $('padGuide').textContent = L.padGuideLong;
    $('toggleInputModeBtn').hidden = false;
    $('toggleInputModeBtn').textContent = isTypedItem ? L.switchToHand : L.switchToTyped;
    $('dateOrderBtn').hidden = !isDateRole(editingItem.role);
    $('dateOrderBtn').textContent = L.flipDateOrder(dateOrder);
  }

  $('inkPaperWrap').hidden = isTypedItem;
  document.querySelector('.pan-bar').hidden = isTypedItem;
  document.querySelector('.pad-actions').hidden = isTypedItem;
  $('photoImportBtn').hidden = isTypedItem;

  $('photoTuneBar').hidden = isTypedItem || !photoField;
  if (photoField) {
    $('photoBoostSlider').value = String(photoBoost);
    $('photoBoostVal').textContent = photoBoost > 0 ? `+${photoBoost}` : String(photoBoost);
  }

  const totalPages = docState?.pdfDoc?.numPages || 1;
  const showBatchInit = isInit && totalPages > 1;
  $('stampAllInitialsBar').hidden = !showBatchInit;
  if (showBatchInit) {
    $('stampAllInitialsBtn').textContent = L.stampAllPagesBtn(totalPages);
  }

  $('saveVaultBtn').hidden = !(isSig || isInit);
  $('saveVaultBtn').disabled = isPadBlank();
  $('panLeftBtn').disabled = padPanX <= 0;
  $('panResetBtn').hidden = padPanX <= 0;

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

  if (overlayItems.some(it => it.kind === 'initials') || editTarget.mode === 'initials') {
    const initPill = document.createElement('button');
    initPill.type = 'button';
    const active = editTarget.mode === 'initials';
    initPill.className = 'target-pill' + (initialsSet.compiled ? ' is-done' : '');
    initPill.setAttribute('aria-pressed', String(active));
    initPill.textContent = L.targetInitialsName;
    initPill.onclick = () => selectEditTarget({ mode: 'initials' });
    wrap.append(initPill);
  }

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
  for (const s of sigSets) {
    const usedOnDoc = overlayItems.some(it => it.kind === 'sig' && it.sid === s.id);
    const isCurrent = editTarget.mode === 'sig' && editTarget.sid === s.id;
    if (usedOnDoc && !s.compiled && !isCurrent) {
      const box = overlayItems.find(it => it.kind === 'sig' && it.sid === s.id);
      return { mode: 'sig', sid: s.id, page: box?.page };
    }
  }
  if (overlayItems.some(it => it.kind === 'initials') && !initialsSet.compiled && editTarget.mode !== 'initials') {
    const box = overlayItems.find(it => it.kind === 'initials');
    return { mode: 'initials', page: box?.page };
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

$('dateOrderBtn').onclick = () => {
  dateOrder = dateOrder === 'MDY' ? 'DMY' : 'MDY';
  const parts = formatTodayParts(dateOrder);
  const ed = getEditingItem();
  if (ed && ed.role === 'date') ed.guideHint = parts.joined;
  refreshPadHeaderAndControls();
  redrawSignaturePad();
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

function initStaticCopy() {
  const isSeoPage = document.body.dataset.seoPage === '1';
  if (!isSeoPage) {
    document.title = L.title;
  }
  document.querySelectorAll('[data-i18n]').forEach(el => {
    if (isSeoPage && el.hasAttribute('data-seo-keep')) return;
    const key = el.dataset.i18n;
    if (typeof L[key] === 'string') el.textContent = L[key];
  });

  if (matchMedia('(pointer:coarse)').matches) {
    $('dropSubText').textContent = L.dropSubTouch;
  }
  $('expandPadBtn').textContent = $('padPanel').classList.contains('pad-fullscreen') ? L.shrinkPad : L.expandPad;

  $('inAppBanner').hidden = !IN_APP_ENV;
  if (IN_APP_ENV) {
    $('inAppBanner').textContent = L.inAppOtherTip;
  }

  refreshPadHeaderAndControls();
  refreshBrushControls();
  renderVaultList();
  redrawSignaturePad();
}

// ---------------- Pro Gate & License UI ----------------
function detectRequiredProReason() {
  if (licenseState.active || !docState) return null;
  if (exportMode === 'scan') {
    return { code: 'scan', msg: L.proReasonScan };
  }
  const active = overlayItems.filter(isItemFilled);
  if (active.some(it => compiledForOverlayItem(it)?.isPhoto)) {
    return { code: 'photo', msg: L.proReasonPhoto };
  }
  if (active.some(it => it.kind === 'initials' && it.batchStamped)) {
    return { code: 'batch_initials', msg: L.proReasonBatchInitials };
  }
  return null;
}

function refreshLicenseUi() {
  captureFirstTouchAttribution();
  const badge = $('proBadgeBtn');
  const isEarlyMode = SITE_CONFIG.billingMode === 'early_access';
  const eaBox = $('proEarlyAccessBox');
  if ($('joinWaitlistBtn')) $('joinWaitlistBtn').href = buildWaitlistMailto();
  if ($('buy7dLink') && !isEarlyMode) $('buy7dLink').href = decorateCheckoutUrl(SITE_CONFIG.creem.pass7dUrl, '7d');
  if ($('buyLifeLink') && !isEarlyMode) $('buyLifeLink').href = decorateCheckoutUrl(SITE_CONFIG.creem.lifetimeUrl, 'life');

  if (licenseState.active) {
    badge.textContent = L.proActiveBtn(licenseState.tier);
    badge.classList.add('is-active');
    if (eaBox) eaBox.hidden = true;
    $('proPlansGrid').hidden = true;
    $('proActiveInfo').hidden = false;
    const expStr =
      licenseState.tier === 'ea' && licenseState.exp
        ? `Early Access free until ${new Date(licenseState.exp * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
        : licenseState.exp
          ? `Valid until ${new Date(licenseState.exp * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
          : 'Lifetime browser license active';
    $('proActiveText').textContent = `✦ Pro Unlocked (${expStr})`;
  } else {
    badge.textContent = isEarlyMode ? 'Early Access' : L.unlockProBtn;
    badge.classList.remove('is-active');
    if (eaBox) eaBox.hidden = !isEarlyMode;
    $('proPlansGrid').hidden = isEarlyMode;
    $('proActiveInfo').hidden = true;
  }
  updatePrimaryExportLabel();
}

function updatePrimaryExportLabel() {
  if (!docState) return;
  const needPro = detectRequiredProReason();
  const btn = $('exportPrimaryBtn');
  if (needPro) {
    btn.textContent = L.saveBtnPdfPro;
    btn.classList.add('is-pro-cta');
  } else {
    btn.textContent = docState.origImg && exportMode === 'clean' ? L.saveBtnImg : L.saveBtnPdf;
    btn.classList.remove('is-pro-cta');
  }
  $('exportPdfAltBtn').hidden = !(docState.origImg && exportMode === 'clean');
}

async function renderModalScanPreview() {
  const wrap = $('scanPreviewWrap');
  if (!docState || isExportDisabled()) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  const presetId = $('modalPresetSelect').value || scanPreset;
  try {
    const activeItems = buildStampPayloadItems();
    const stampedBytes = await stampPdfDocument(
      docState.bytes,
      activeItems,
      docState.views.map(v => v.transform),
      { flattenForms: $('flattenFormsToggle').checked },
    );
    const previewDoc = await pdfjs.getDocument({ data: stampedBytes, isEvalSupported: false }).promise;
    const page = await previewDoc.getPage(currentPage + 1);
    const vp1 = page.getViewport({ scale: 1 });
    const scale = Math.min(1.45, 960 / Math.max(vp1.width, vp1.height));
    const vp = page.getViewport({ scale });

    const raw = document.createElement('canvas');
    raw.width = Math.ceil(vp.width);
    raw.height = Math.ceil(vp.height);
    await page.render({ canvasContext: raw.getContext('2d'), canvas: raw, viewport: vp, intent: 'print' }).promise;
    previewDoc.loadingTask.destroy();

    const scanned = applyScanOpticsToCanvas(raw, presetId, currentPage);
    const target = $('scanPreviewCanvas');
    target.width = scanned.width;
    target.height = scanned.height;
    target.getContext('2d').drawImage(scanned, 0, 0);
  } catch (err) {
    console.error(err);
    wrap.hidden = true;
  }
}

async function openProModal(reasonMsg = '', showScanPreview = false) {
  const banner = $('proTriggerReason');
  banner.hidden = !reasonMsg;
  banner.textContent = reasonMsg;
  $('licenseStatusMsg').textContent = '';
  $('licenseStatusMsg').classList.remove('is-err');
  $('modalPresetSelect').value = scanPreset;
  $('proModal').hidden = false;

  if (showScanPreview && docState && !isExportDisabled()) {
    await renderModalScanPreview();
  } else {
    $('scanPreviewWrap').hidden = true;
  }
}

$('zeroUploadBtn').onclick = () => {
  $('zeroUploadModal').hidden = false;
};

$('proBadgeBtn').onclick = () => {
  pendingExportAfterUnlock = null;
  openProModal('', exportMode === 'scan');
};

document.querySelectorAll('[data-close-modal]').forEach(btn => {
  btn.onclick = () => {
    const id = btn.dataset.closeModal;
    $(id).hidden = true;
    if (id === 'proModal') pendingExportAfterUnlock = null;
  };
});

[$('zeroUploadModal'), $('proModal')].forEach(backdrop => {
  backdrop.onclick = e => {
    if (e.target === backdrop) {
      backdrop.hidden = true;
      if (backdrop.id === 'proModal') pendingExportAfterUnlock = null;
    }
  };
});

$('modalPresetSelect').onchange = () => {
  scanPreset = $('modalPresetSelect').value;
  $('scanPresetSelect').value = scanPreset;
  renderModalScanPreview();
};

if ($('unlockEarlyAccessBtn')) {
  $('unlockEarlyAccessBtn').onclick = async () => {
    grantEarlyAccessPass(SITE_CONFIG.earlyAccessDays || 14);
    licenseState = await loadActiveLicense();
    refreshLicenseUi();
    $('licenseStatusMsg').classList.remove('is-err');
    $('licenseStatusMsg').textContent = L.licenseSuccess('ea');

    if (pendingExportAfterUnlock) {
      const { forcePdf } = pendingExportAfterUnlock;
      pendingExportAfterUnlock = null;
      $('proModal').hidden = true;
      await exportSignedDocument(forcePdf);
    }
  };
}

$('activateKeyBtn').onclick = async () => {
  const keyStr = $('licenseInput').value.trim();
  const msgEl = $('licenseStatusMsg');
  msgEl.classList.remove('is-err');
  const res = await activateLicenseToken(keyStr);
  if (!res.valid) {
    msgEl.classList.add('is-err');
    msgEl.textContent =
      res.reason === 'EXPIRED'
        ? L.licenseExpired
        : res.reason === 'BAD_SIGNATURE'
          ? L.licenseBadSig
          : L.licenseInvalidFormat;
    return;
  }
  licenseState = await loadActiveLicense();
  refreshLicenseUi();
  msgEl.textContent = L.licenseSuccess(res.tier);
  $('licenseInput').value = '';

  if (pendingExportAfterUnlock) {
    const { forcePdf } = pendingExportAfterUnlock;
    pendingExportAfterUnlock = null;
    $('proModal').hidden = true;
    await exportSignedDocument(forcePdf);
  }
};

$('deactivateKeyBtn').onclick = async () => {
  clearSavedLicense();
  licenseState = { active: false };
  refreshLicenseUi();
};

// Export Mode Radio & Scan Options
document.querySelectorAll('input[name="exportMode"]').forEach(radio => {
  radio.onchange = () => {
    exportMode = radio.value;
    $('modeCleanCard').classList.toggle('is-selected', exportMode === 'clean');
    $('modeScanCard').classList.toggle('is-selected', exportMode === 'scan');
    $('scanOptionsBox').hidden = exportMode !== 'scan';
    updatePrimaryExportLabel();
  };
});

$('scanPresetSelect').onchange = () => {
  scanPreset = $('scanPresetSelect').value;
};

$('previewScanBtn').onclick = () => {
  pendingExportAfterUnlock = null;
  openProModal('', true);
};

// ---------------- Open & Validate PDF / Image ----------------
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

function mergeNonOverlappingZones(primaryList, extraList) {
  const out = [...primaryList];
  for (const z of extraList) {
    if (!out.some(o => o.page === z.page && Math.abs(o.x - z.x) < 64 && Math.abs(o.bottom - z.bottom) < 22)) {
      out.push(z);
    }
  }
  return out;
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
    let sigZones = [];
    let initialsZones = [];
    let dateZones = [];
    let promptZones = [];
    let checkZones = [];
    let hasAcroWidgets = false;

    for (let pIdx = 0; pIdx < pdfDoc.numPages; pIdx++) {
      const page = await pdfDoc.getPage(pIdx + 1);
      const vp = page.getViewport({ scale: 1 });
      const [textContent, annotations] = await Promise.all([
        page.getTextContent(),
        page.getAnnotations().catch(() => []),
      ]);
      views.push({ w: vp.width, h: vp.height, transform: vp.transform });

      const acro = detectAcroFormZones(annotations, vp);
      if (acro.sigZones.length || acro.initialsZones.length || acro.dateZones.length || acro.promptZones.length || acro.checkZones.length) {
        hasAcroWidgets = true;
      }

      const withPage = list => list.map(z => ({ page: pIdx, ...z }));
      sigZones = mergeNonOverlappingZones(
        sigZones.concat(withPage(acro.sigZones)),
        withPage(detectSignatureZones(textContent.items, vp)),
      );
      initialsZones = mergeNonOverlappingZones(
        initialsZones.concat(withPage(acro.initialsZones)),
        withPage(detectInitialsZones(textContent.items, vp)),
      );
      dateZones = mergeNonOverlappingZones(
        dateZones.concat(withPage(acro.dateZones)),
        withPage(detectDateZones(textContent.items, vp)),
      );
      promptZones = mergeNonOverlappingZones(
        promptZones.concat(withPage(acro.promptZones)),
        withPage(detectTextPromptZones(textContent.items, vp)),
      );
      checkZones = checkZones.concat(withPage(acro.checkZones));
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
      initialsZones,
      dateZones,
      promptZones,
      checkZones,
      hasAcroWidgets,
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
    $('flattenRow').hidden = !hasAcroWidgets;
    $('flattenFormsToggle').checked = hasAcroWidgets;
    $('pageStage').classList.toggle('tap-line-mode', !!grayImg && !sigZones.length);

    const hasCryptoSig = Object.values(fieldObjs || {}).flat().some(f => f.type === 'signature');
    $('digitalSigWarn').hidden = !hasCryptoSig;

    $('landingView').hidden = true;
    $('studioView').hidden = false;
    $('reopenBtn').hidden = false;
    $('docName').textContent = fileName;

    selectEditTarget({ mode: 'sig', sid: sigSets[0].id });
    resizeSignaturePad();

    const firstSavedSig = isPadBlank() ? loadSavedSignatures('sig')[0] : null;
    if (firstSavedSig) {
      await applyVaultEntry(firstSavedSig);
      docState.usedVault = true;
    }

    const firstSavedInit = !initialsSet.compiled ? loadSavedSignatures('initials')[0] : null;
    if (firstSavedInit) {
      await preloadInitialsFromVault(firstSavedInit);
    }

    const distinctParties = [...new Set(sigZones.map(z => z.party).filter(Boolean))];
    if (distinctParties.length > 1) {
      docState.askParties = distinctParties;
    } else {
      autoPopulateFieldsForParty(null);
    }

    compileActiveTarget();
    if (docState.usedVault) {
      const next = findNextUnfilledTarget();
      if (next) selectEditTarget(next);
    } else {
      refreshPadHeaderAndControls();
    }

    updatePrimaryExportLabel();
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

$('sampleNdaBtn').onclick = async () => {
  const bytes = await buildDemoPdfBytes('nda');
  await openDocumentBytes(bytes, 'mutual-nda-sample.pdf', 'application/pdf');
};

$('sampleW9Btn').onclick = async () => {
  const bytes = await buildDemoPdfBytes('w9');
  await openDocumentBytes(bytes, 'w9-tax-verification-sample.pdf', 'application/pdf');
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

// ---------------- Handwriting Pad, Guides & Pan-to-Continue ----------------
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

  const baseY = Math.round(ph * 0.74);
  inkCtx.strokeStyle = '#e2e8f0';
  inkCtx.lineWidth = 1;
  inkCtx.setLineDash([5, 4]);
  inkCtx.beginPath();
  inkCtx.moveTo(14, baseY);
  inkCtx.lineTo(pw - 14, baseY);
  inkCtx.stroke();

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
  inkCtx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  let watermark = L.canvasWatermarkSig;
  if (editTarget.mode === 'initials') {
    watermark = L.canvasWatermarkInitials;
  } else if (editingItem) {
    if (isDateRole(editingItem.role)) {
      watermark = L.canvasWatermarkDate(editingItem.guideHint || formatTodayString(dateOrder));
    } else {
      watermark = L.canvasWatermarkText(itemDisplayLabel(editingItem));
    }
  }
  inkCtx.fillText(watermark, 12, 20);
  inkCtx.restore();
}

function redrawSignaturePad() {
  const pw = padRectSize?.w || 340;
  const ph = padRectSize?.h || 160;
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
  return editTarget.mode === 'item' ? base * 0.86 : base;
}

function pointerPressure(e) {
  return e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
}

function startPadStroke(e) {
  if (photoMask) {
    prevPhotoMask = photoMask;
    photoMask = null;
    photoField = null;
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
    x: 6 + i * 1.3,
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
    const w = 56, h = 22;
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
      isPhoto: true,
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
      isPhoto: false,
    };
  }

  const rec = getTargetRecord();
  if (rec) {
    rec.compiled = compiled;
    if (compiled && rec.slotX != null && !rec.userMoved && rec.w == null && docState) {
      const dims = itemDimensions(rec);
      rec.x = Math.max(0, rec.slotX + Math.max(0, (rec.slotW - dims.w) / 2));
    }
  }
  stashPadStateToRecord();
  refreshPadHeaderAndControls();

  if (docState) {
    markDocumentDirty();
    updatePrimaryExportLabel();
    renderOverlayBoxes();
    updateNavAndHints();
  }
}

function undoPadAction() {
  currentStroke = null;
  if (photoMask) {
    photoMask = null;
    photoField = null;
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
  photoField = null;
  photoBoost = 0;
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
  if (e.key === 'Escape') {
    if (!$('proModal').hidden) {
      $('proModal').hidden = true;
      pendingExportAfterUnlock = null;
      return;
    }
    if (!$('zeroUploadModal').hidden) {
      $('zeroUploadModal').hidden = true;
      return;
    }
    if ($('padPanel').classList.contains('pad-fullscreen')) {
      toggleFullscreenPad(false);
    }
  }
  if (
    (e.metaKey || e.ctrlKey) &&
    !e.shiftKey &&
    e.key.toLowerCase() === 'z' &&
    docState &&
    !isPadBlank() &&
    !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')
  ) {
    e.preventDefault();
    undoPadAction();
  }
});

// ---------------- Multi-Signature Set Management ----------------
function createNewSignatureSet() {
  stashPadStateToRecord();
  const id = nextSigId++;
  sigSets.push(makeBlankInkRecord({ id, brush, color: inkColor }));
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

// ---------------- Paper Photo Extraction + Contrast Slider + Vault ----------------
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

    const field = preparePhotoContrastField(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    const mask = buildMaskFromContrastField(field, 0);
    if (!mask) throw new Error('NO_INK');

    finishPadStroke();
    rawStrokes = [];
    padPanX = 0;
    prevPhotoMask = null;
    photoField = field;
    photoBoost = 0;
    photoMask = mask;
    redrawSignaturePad();
    compileActiveTarget();
    $('padStatus').textContent = L.photoPreviewTip;
  } catch (err) {
    console.error(err);
    $('padStatus').textContent = L.photoErrMsg;
  }
};

$('photoBoostSlider').oninput = () => {
  if (!photoField) return;
  const nextBoost = Number($('photoBoostSlider').value) || 0;
  const mask = buildMaskFromContrastField(photoField, nextBoost);
  if (!mask) return;
  photoBoost = nextBoost;
  $('photoBoostVal').textContent = photoBoost > 0 ? `+${photoBoost}` : String(photoBoost);
  photoMask = mask;
  redrawSignaturePad();
  compileActiveTarget();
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
  if (editTarget.mode !== 'sig' && editTarget.mode !== 'initials') return;
  finishPadStroke();
  if (isPadBlank()) return;
  const rec = getTargetRecord();
  if (!rec?.compiled) compileActiveTarget();
  const comp = rec.compiled;
  const vaultKind = editTarget.mode === 'initials' ? 'initials' : 'sig';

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
        ? { kind: vaultKind, maskPng: serializePhotoMaskPng(), color: inkColor, thumb }
        : { kind: vaultKind, rawStrokes, brush, color: inkColor, thumb },
      licenseState.active,
    );
    $('padStatus').textContent = L.vaultSavedMsg;
    renderVaultList();
  } catch (err) {
    if (err?.message === 'VAULT_PRO_LIMIT') {
      pendingExportAfterUnlock = null;
      openProModal(L.proReasonVault, false);
      return;
    }
    console.error(err);
    $('padStatus').textContent = L.vaultErrMsg;
  }
};

function renderVaultList() {
  const isSigOrInit = editTarget.mode === 'sig' || editTarget.mode === 'initials';
  const kindFilter = editTarget.mode === 'initials' ? 'initials' : 'sig';
  const entries = isSigOrInit ? loadSavedSignatures(kindFilter) : [];
  const sec = $('vaultSection');
  const listEl = $('vaultList');
  sec.hidden = !entries.length || !isSigOrInit;
  $('vaultLabelEl').textContent = kindFilter === 'initials' ? L.vaultLabelInit : L.vaultLabelSig;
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
  photoField = null;
  photoBoost = 0;
  padPanX = 0;
  inkColor = INK_COLORS[entry.color] ? entry.color : 'blue';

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
    photoMask = { alpha, width: c.width, height: c.height, isPhoto: true };
  } else if (Array.isArray(entry.rawStrokes)) {
    brush = BRUSH_LIST.some(b => b.id === entry.brush) ? entry.brush : 'ballpoint';
    photoMask = null;
    const b = measureBounds(entry.rawStrokes);
    const pw = padRectSize?.w || 340;
    const ph = padRectSize?.h || 160;
    const sc = Math.min(1, (pw * 0.88) / b.width, (ph * 0.78) / b.height);
    const ox = (pw - b.width * sc) / 2;
    const oy = (ph - b.height * sc) / 2;
    rawStrokes = entry.rawStrokes.map(s =>
      s.map(pt => ({ ...pt, x: (pt.x - b.x) * sc + ox, y: (pt.y - b.y) * sc + oy, base: (pt.base || 4.4) * sc })),
    );
  }

  refreshBrushControls();
  redrawSignaturePad();
  compileActiveTarget();
}

async function preloadInitialsFromVault(entry) {
  const prevTarget = { ...editTarget };
  selectEditTarget({ mode: 'initials' });
  await applyVaultEntry(entry);
  selectEditTarget(prevTarget);
}

// ---------------- All-Page Initials Batch Action ----------------
$('stampAllInitialsBtn').onclick = () => {
  if (!docState) return;
  const totalPages = docState.pdfDoc.numPages;
  const refOnPage =
    overlayItems.find(it => it.kind === 'initials' && it.page === currentPage) ||
    overlayItems.find(it => it.kind === 'initials');

  const refView = docState.views[refOnPage ? refOnPage.page : currentPage];
  const rx = refOnPage ? refOnPage.x / refView.w : 0.8;
  const rBottom = refOnPage ? refOnPage.bottom / refView.h : 0.92;
  const rw = refOnPage?.w ? refOnPage.w / refView.w : null;

  for (let p = 0; p < totalPages; p++) {
    if (overlayItems.some(it => it.kind === 'initials' && it.page === p)) continue;
    const pv = docState.views[p];
    const detectedZone = docState.initialsZones.find(
      z => z.page === p && (!docState.chosenParty || !z.party || z.party === docState.chosenParty),
    );
    overlayItems.push({
      id: newItemId(),
      kind: 'initials',
      page: p,
      x: detectedZone ? detectedZone.x : Math.max(8, Math.min(pv.w - 64, rx * pv.w)),
      bottom: detectedZone ? detectedZone.bottom : Math.max(26, Math.min(pv.h - 8, rBottom * pv.h)),
      w: rw ? rw * pv.w : null,
      batchStamped: true,
    });
  }

  markDocumentDirty();
  updatePrimaryExportLabel();
  renderOverlayBoxes();
  updateNavAndHints();
  $('padStatus').textContent = L.stampedAllPagesMsg(totalPages);
};

// ---------------- Page Geometry & Overlay Boxes ----------------
function markDocumentDirty() {
  hasUnsavedChanges = overlayItems.some(isItemFilled) || !isPadBlank();
  lastExportedFile = null;
  $('exportStatus').textContent = '';
  $('shareFileBtn').hidden = true;
  $('inAppResult').hidden = true;
}

function sigAspectRatio(item) {
  const c = compiledForOverlayItem(item);
  if (c) return c.height / c.width;
  return item.kind === 'initials' ? 0.52 : 0.34;
}

function sigWidth(item) {
  if (item.w != null) return item.w;
  const maxDefault = item.kind === 'initials' ? 54 : 116;
  const targetH = item.kind === 'initials' ? 24 : 38;
  return Math.min(maxDefault, targetH / sigAspectRatio(item), docState.views[item.page].w * 0.58);
}

function handBoxDimensions(item) {
  const pageW = docState.views[item.page].w;
  const baseH = item.targetHeight || 18;
  const comp = item.compiled;
  if (!comp) {
    const emptyW = item.w ?? (item.slotW ? Math.max(20, Math.min(120, item.slotW * 0.92)) : 92);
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
    : 'system-ui, -apple-system, "Segoe UI", sans-serif';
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
  return Math.max(15, Math.min(25, Math.round(base)));
}

function isNearZone(item, zone) {
  return item.page === zone.page && Math.abs(item.x - zone.x) < 58 && Math.abs(item.bottom - zone.bottom) < 26;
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
    photoField: null,
    photoBoost: 0,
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
  const today = formatTodayParts(dateOrder);
  const created = [];

  if (zone.parts) {
    zone.parts.forEach((slot, idx) => {
      const it = createHandItem({
        page: zone.page,
        x: slot.x + 2,
        bottom: zone.bottom + 1,
        role: today.roles[idx],
        guideHint: today.hints[idx],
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
      guideHint: today.joined,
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
      overlayItems.push({ id: newItemId(), kind: 'sig', sid: activeSigId, page: z.page, x: z.x, bottom: z.bottom, w: z.w || null });
    }
  }

  const myInitials = docState.initialsZones.filter(z => !party || !z.party || z.party === party);
  for (const iz of myInitials) {
    if (!overlayItems.some(it => it.kind === 'initials' && isNearZone(it, iz))) {
      overlayItems.push({ id: newItemId(), kind: 'initials', page: iz.page, x: iz.x, bottom: iz.bottom, w: iz.w || null, batchStamped: false });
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
  docState.autoStats = { sigs: mySigs.length, initials: myInitials.length, dates: placedDates };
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
        const firstPage = overlayItems.length ? overlayItems[0].page : currentPage;
        if (firstPage !== currentPage) navigateToPage(firstPage);
        scrollToActiveBox();
      };
      picker.append(btn);
    }
  } else if (docState.grayImg && !docState.sigZones.length) {
    const tappedActive = overlayItems.includes(docState.tappedItem);
    hint.textContent = (tappedActive ? L.hintTappedLine : L.hintTapLine) + (docState.usedVault ? L.usedVaultHint : '');
  } else if (!docState.sigZones.length && !docState.autoStats?.dates && !docState.autoStats?.initials) {
    hint.textContent = L.hintManual + (docState.usedVault ? L.usedVaultHint : '');
  } else {
    hint.textContent =
      L.hintAutoPlaced(
        docState.autoStats?.sigs || 0,
        docState.autoStats?.dates || 0,
        docState.autoStats?.initials || 0,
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

function findFreeCenterSpot(boxW, boxH = 18, preferBottomRight = false) {
  const v = docState.views[currentPage];
  const stageW = $('pageStage').clientWidth || v.w;
  const gap = 36 / (stageW / v.w);

  const collides = (cx, cBottom) =>
    overlayItems.some(it => {
      if (it.page !== currentPage) return false;
      const d = itemDimensions(it);
      return cx < it.x + d.w + gap && it.x < cx + boxW + gap && cBottom - boxH < it.bottom + gap && it.bottom - d.h < cBottom + gap;
    });

  if (preferBottomRight) {
    const fx = Math.max(12, v.w - boxW - 44);
    const fy = Math.min(v.h - 18, v.h * 0.92);
    if (!collides(fx, fy)) return { page: currentPage, x: fx, bottom: fy };
  }

  const x = Math.max(8, (v.w - boxW) / 2);
  for (let step = 0; step < 50; step++) {
    const dir = step % 2 ? -1 : 1;
    const candidateBottom = v.h * 0.5 + dir * Math.ceil(step / 2) * ((boxH + gap) / 2);
    if (candidateBottom > boxH + 6 && candidateBottom < v.h - 6 && !collides(x, candidateBottom)) {
      return { page: currentPage, x, bottom: candidateBottom };
    }
  }
  return { page: currentPage, x, bottom: v.h * 0.5 };
}

$('addSigBtn').onclick = () => {
  const w = Math.min(116, docState.views[currentPage].w * 0.58);
  const pos = findFreeCenterSpot(w, w * 0.34);
  const item = { id: newItemId(), kind: 'sig', sid: activeSigId, page: pos.page, x: pos.x, bottom: pos.bottom, w: null };
  overlayItems.push(item);
  markDocumentDirty();
  selectEditTarget({ mode: 'sig', sid: activeSigId });
  scrollToActiveBox();
};

$('addInitialsBtn').onclick = () => {
  const unfilledInit = docState.initialsZones.find(
    z => z.page === currentPage && !overlayItems.some(it => it.kind === 'initials' && isNearZone(it, z)),
  );
  const pos = unfilledInit
    ? { page: currentPage, x: unfilledInit.x, bottom: unfilledInit.bottom }
    : findFreeCenterSpot(52, 26, true);

  overlayItems.push({
    id: newItemId(),
    kind: 'initials',
    page: pos.page,
    x: pos.x,
    bottom: pos.bottom,
    w: null,
    batchStamped: false,
  });
  markDocumentDirty();
  selectEditTarget({ mode: 'initials' });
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
    const pos = findFreeCenterSpot(96, 20);
    targetItem = createHandItem({
      page: pos.page,
      x: pos.x,
      bottom: pos.bottom,
      role: 'date',
      guideHint: formatTodayString(dateOrder),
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
  updatePrimaryExportLabel();
  renderOverlayBoxes();
  updateNavAndHints();
};

// Tap-to-snap horizontal signature line on scanned images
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
  updatePrimaryExportLabel();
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
    btn.style.top = `${Math.max(4, zone.bottom * k - 26)}px`;
    btn.onclick = onClick;
    stage.append(btn);
  };

  for (const sz of docState.sigZones) {
    if (sz.page === currentPage && !overlayItems.some(it => it.kind === 'sig' && isNearZone(it, sz))) {
      appendQuickFlag(sz, L.flagSignHere, '', () => {
        overlayItems.push({ id: newItemId(), kind: 'sig', sid: activeSigId, page: sz.page, x: sz.x, bottom: sz.bottom, w: sz.w || null });
        markDocumentDirty();
        selectEditTarget({ mode: 'sig', sid: activeSigId });
      });
    }
  }

  for (const iz of docState.initialsZones) {
    if (iz.page === currentPage && !overlayItems.some(it => it.kind === 'initials' && isNearZone(it, iz))) {
      appendQuickFlag(iz, L.flagInitialHere, 'flag-initials', () => {
        overlayItems.push({ id: newItemId(), kind: 'initials', page: iz.page, x: iz.x, bottom: iz.bottom, w: iz.w || null, batchStamped: false });
        markDocumentDirty();
        selectEditTarget({ mode: 'initials' });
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
          slotX: pz.slotX ?? null,
          slotW: pz.slotW ?? null,
        });
        overlayItems.push(it);
        markDocumentDirty();
        selectEditTarget({ mode: 'item', itemId: it.id });
      });
    }
  }

  for (const cz of docState.checkZones) {
    if (
      cz.page === currentPage &&
      !overlayItems.some(it => it.kind === 'check' && it.page === cz.page && Math.hypot(it.x - cz.x, it.bottom - cz.bottom) < 16)
    ) {
      appendQuickFlag(cz, L.flagCheckHere, 'flag-date', () => {
        overlayItems.push({
          id: newItemId(),
          kind: 'check',
          page: cz.page,
          x: cz.x,
          bottom: cz.bottom,
          size: cz.size || 13,
          color: inkColor,
        });
        markDocumentDirty();
        renderOverlayBoxes();
      });
    }
  }

  for (const item of overlayItems.filter(it => it.page === currentPage)) {
    const compiled = compiledForOverlayItem(item);
    const cssInk = colorToCss(item.color || 'blue');
    const isEditingThis =
      (item.kind === 'sig' && editTarget.mode === 'sig' && item.sid === editTarget.sid) ||
      (item.kind === 'initials' && editTarget.mode === 'initials') ||
      ((item.kind === 'hand' || item.kind === 'text') && editTarget.mode === 'item' && item.id === editTarget.itemId);

    const isInkBox = item.kind === 'sig' || item.kind === 'initials' || item.kind === 'hand';
    const isEmptyVisual = isInkBox && !compiled;

    const box = document.createElement('div');
    box.className =
      `overlay-box kind-${item.kind}` +
      (isEmptyVisual ? ' box-empty' : '') +
      (isEditingThis ? ' is-editing' : '');
    box.tabIndex = 0;
    box.setAttribute('role', 'group');

    let textInput = null;
    if (isInkBox) {
      if (compiled) {
        const im = new Image();
        im.src = compiled.previewUrl;
        im.alt = '';
        im.draggable = false;
        box.append(im);
      } else {
        const tip = document.createElement('span');
        tip.textContent =
          item.kind === 'sig'
            ? L.emptySigBox
            : item.kind === 'initials'
              ? L.emptyInitialsBox
              : item.slotW && item.role === 'month'
                ? 'MM'
                : item.slotW && item.role === 'day'
                  ? 'DD'
                  : item.slotW && item.role === 'year'
                    ? 'YYYY'
                    : L.emptyHandBox(itemDisplayLabel(item));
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
        updatePrimaryExportLabel();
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
    if (!isInkBox || compiled) box.append(resizeHandle);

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
        if (resizing && isInkBox) {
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
        } else if (item.kind === 'initials') {
          selectEditTarget({ mode: 'initials' });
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

// ---------------- Vector & Scanned-Look Export ----------------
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
  ctx.fillStyle = colorToCss(item.color || 'blue');
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(item.value, item.size * 0.15, h - item.size * 0.28);
  return { bytes: dataUrlToBytes(c.toDataURL('image/png')), w, h };
}

function buildStampPayloadItems() {
  return overlayItems
    .filter(isItemFilled)
    .map(it => {
      if (it.kind === 'sig' || it.kind === 'initials' || it.kind === 'hand') {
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
        rgbUnit: colorToRgbUnit(it.color || 'blue'),
        rasterPng: it.kind === 'text' && !isAsciiPrintable(it.value) ? rasterizeUnicodeText(it) : null,
      };
    });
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

  // Check Pro gate before exporting (users can always preview & try first)
  const needPro = detectRequiredProReason();
  if (needPro) {
    pendingExportAfterUnlock = { forcePdf };
    await openProModal(needPro.msg, true);
    return;
  }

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
  $('exportStatus').classList.remove('is-err');
  $('exportStatus').textContent = L.savingVectorMsg;

  try {
    const activeItems = buildStampPayloadItems();
    const stampedPdfBytes = await stampPdfDocument(
      docState.bytes,
      activeItems,
      docState.views.map(v => v.transform),
      { flattenForms: $('flattenFormsToggle').checked },
    );

    const verifyDoc = await pdfjs.getDocument({ data: stampedPdfBytes.slice(), isEvalSupported: false }).promise;
    const verifiedPages = verifyDoc.numPages;
    if (verifiedPages !== docState.pdfDoc.numPages) throw new Error('PAGE_MISMATCH');

    const isScanned = exportMode === 'scan';
    const suffix = isScanned ? L.fileSuffixScan : L.fileSuffixClean;
    const baseName = docState.name.replace(/\.[^.]+$/, '') + suffix;

    if (isScanned) {
      const scannedPages = await renderDocumentAsScannedPages(verifyDoc, scanPreset, (cur, total) => {
        $('exportStatus').textContent = L.savingScanMsg(cur, total);
      });
      const finalScanPdfBytes = await buildRasterizedScanPdf(scannedPages);
      const pdfFile = new File([finalScanPdfBytes], `${baseName}.pdf`, { type: 'application/pdf' });
      await triggerFileDelivery(pdfFile);
    } else if (docState.origImg && !forcePdf) {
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
    $('exportStatus').textContent = L.savedSuccess(lastExportedFile.name, verifiedPages, activeItems.length, isScanned);
    $('shareFileBtn').hidden = !(navigator.canShare?.({ files: [lastExportedFile] }));
  } catch (err) {
    console.error(err);
    $('exportStatus').classList.add('is-err');
    $('exportStatus').textContent = L.errExportFailed;
  } finally {
    $('exportPrimaryBtn').disabled = isExportDisabled();
    $('exportPdfAltBtn').disabled = isExportDisabled();
    updatePrimaryExportLabel();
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

// Boot Studio
initBrushAndColorDom();
initStaticCopy();
(async () => {
  await consumeUrlLicenseParam();
  licenseState = await loadActiveLicense();
  refreshLicenseUi();
})();
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url).href).catch(() => {});
}
