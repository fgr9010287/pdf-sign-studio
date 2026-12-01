// Runtime environment detection, date formatting, and strict file-type validation (PDF & Images only)

export function detectInAppBrowser(ua = navigator.userAgent || '') {
  if (/\bInstagram|FBAN|FBAV|TikTok|BytedanceWebview|Reddit|LinkedInApp|Twitter|Line\/|Snapchat|MicroMessenger/i.test(ua)) {
    return 'inapp';
  }
  return null;
}

export function detectDefaultDateOrder() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (/^America\//i.test(tz)) return 'MDY';
    const loc = navigator.language || 'en-US';
    if (/-US|-CA|-PH/i.test(loc)) return 'MDY';
    return 'DMY';
  } catch {
    return 'MDY';
  }
}

export function formatTodayParts(order = 'MDY', d = new Date()) {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = String(d.getFullYear());
  return order === 'DMY'
    ? { roles: ['day', 'month', 'year'], hints: [dd, mm, yyyy], joined: `${dd}/${mm}/${yyyy}` }
    : { roles: ['month', 'day', 'year'], hints: [mm, dd, yyyy], joined: `${mm}/${dd}/${yyyy}` };
}

export function formatTodayString(order = 'MDY', d = new Date()) {
  return formatTodayParts(order, d).joined;
}

/**
 * Strictly accepts PDF or mainstream raster images only.
 * Rejects Word/Excel/Office documents with a clear actionable error code.
 */
export function classifySupportedFile(bytes, fileName = '', mimeType = '') {
  const header = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(1024, bytes.byteLength)));
  if (header.includes('%PDF-')) return 'pdf';

  if (/\.(docx?|xlsx?|pptx?|pages|numbers|rtf|txt|csv|odt)$/i.test(fileName)) {
    throw new Error('ERR_OFFICE_NOT_SUPPORTED');
  }

  const isImgMime = /^image\/(png|jpe?g|webp|gif|bmp|heic|heif|tiff?|avif)$/i.test(mimeType);
  const isImgExt = /\.(png|jpe?g|webp|gif|bmp|heic|heif|tiff?|avif)$/i.test(fileName);
  if (isImgMime || isImgExt) return 'image';

  throw new Error('ERR_ONLY_PDF_OR_IMAGE');
}
