// 运行环境与文件类型严格校验（仅接收 PDF 与图片）

export function detectInAppBrowser(ua = navigator.userAgent || '') {
  if (/MicroMessenger/i.test(ua)) return 'wechat';
  if (/\bQQ\/|Weibo|DingTalk|Lark\/|Feishu|BytedanceWebview|aweme|XiaoHongShu|Instagram|FBAN|FBAV|Line\//i.test(ua)) {
    return 'inapp';
  }
  return null;
}

export function formatTodayString(lang = 'zh', d = new Date()) {
  if (lang === 'zh') {
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

/**
 * 严格校验输入文件：仅允许 PDF 或主流图片格式
 * 返回 'pdf' | 'image'，若为 Word/Excel 等其他格式抛出明确错误码
 */
export function classifySupportedFile(bytes, fileName = '', mimeType = '') {
  const header = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(1024, bytes.byteLength)));
  if (header.includes('%PDF-')) return 'pdf';

  if (/\.(docx?|xlsx?|pptx?|wps|pages|numbers|rtf|txt|csv)$/i.test(fileName)) {
    throw new Error('ERR_OFFICE_NOT_SUPPORTED');
  }

  const isImgMime = /^image\/(png|jpe?g|webp|gif|bmp|heic|heif|tiff?|avif)$/i.test(mimeType);
  const isImgExt = /\.(png|jpe?g|webp|gif|bmp|heic|heif|tiff?|avif)$/i.test(fileName);
  if (isImgMime || isImgExt) return 'image';

  throw new Error('ERR_ONLY_PDF_OR_IMAGE');
}
