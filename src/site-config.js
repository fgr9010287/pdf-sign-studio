// Centralized brand, domain, billing mode, pricing, and IndexNow configuration.
// Switch `billingMode` from 'early_access' to 'live' once your Creem / Lemon Squeezy checkout links are approved.

export const SITE_CONFIG = {
  brand: 'InkSign',
  tagline: 'Private Wet-Ink & Scanned-Look PDF Signer',
  siteUrl: 'https://snaptool.ggff.net',
  supportEmail: 'jiangtch@live.cn',
  // 'early_access': zero dead checkout links; lets early users unlock a free 14-day Launch Pass + join the 50%-off Pro waitlist.
  // 'live': switches Pro modal & pricing.html to real Creem / MoR paid checkout links.
  billingMode: 'early_access',
  earlyAccessDays: 14,
  indexNowKey: '7d8f9e4c2a1b6e3d5f0a9c8b7e6d5c4a',
  creem: {
    pass7dUrl: 'https://www.creem.io/payment/inksign-7d-pass',
    lifetimeUrl: 'https://www.creem.io/payment/inksign-lifetime',
  },
  pricing: {
    pass7d: {
      id: '7d',
      name: '7-Day Emergency Pass',
      price: '$4.99',
      note: 'One-time payment · No auto-renewal · Cheaper than one trip to FedEx',
    },
    lifetime: {
      id: 'life',
      name: 'Lifetime Pro License',
      price: '$14.99',
      note: 'Pay once, own forever on your browser · Zero monthly subscriptions',
    },
  },
};

const FIRST_TOUCH_KEY = 'inksign_first_touch_v1';
const AI_SOURCE_RE = /^(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|you\.com)$/i;

function normalizeTrafficSource(rawHostOrParam) {
  const s = String(rawHostOrParam || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0];
  if (!s) return '';
  if (s.includes('chatgpt') || s.includes('openai')) return 'chatgpt.com';
  if (s.includes('perplexity')) return 'perplexity.ai';
  if (s.includes('claude')) return 'claude.ai';
  if (s.includes('gemini.google')) return 'gemini.google.com';
  if (s.includes('copilot.microsoft')) return 'copilot.microsoft.com';
  if (s.startsWith('google.')) return 'google';
  if (s.includes('bing.com')) return 'bing';
  if (s.includes('duckduckgo')) return 'duckduckgo';
  if (s.includes('search.brave')) return 'brave';
  return s.slice(0, 48);
}

/**
 * Captures first-touch referral source (`?utm_source=chatgpt.com` or `document.referrer`)
 * and entry landing path strictly in local browser storage (zero network calls, 100% CSP safe).
 */
export function captureFirstTouchAttribution() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { src: 'direct', landing: '/', ai: false };
  }
  try {
    const u = new URL(window.location.href);
    const paramSrc =
      u.searchParams.get('utm_source') || u.searchParams.get('ref') || u.searchParams.get('source') || '';
    let refHost = '';
    if (document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        if (refUrl.hostname && refUrl.hostname !== window.location.hostname) {
          refHost = refUrl.hostname;
        }
      } catch {}
    }

    const detectedSrc = normalizeTrafficSource(paramSrc || refHost);
    const currentPath = (u.pathname || '/').slice(0, 80);

    let saved = null;
    try {
      const raw = window.localStorage.getItem(FIRST_TOUCH_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {}

    // Keep original external first-touch; upgrade 'direct' if a later visit has an explicit AI/search referrer
    if (!saved || (saved.src === 'direct' && detectedSrc)) {
      const src = detectedSrc || 'direct';
      saved = {
        src,
        landing: saved?.landing && saved.landing !== '/' ? saved.landing : currentPath,
        ai: AI_SOURCE_RE.test(src),
      };
      try {
        window.localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(saved));
      } catch {}
    }
    return saved;
  } catch {
    return { src: 'direct', landing: '/', ai: false };
  }
}

export function decorateCheckoutUrl(baseUrl, planId = 'pro') {
  if (!baseUrl) return baseUrl;
  const ft = captureFirstTouchAttribution();
  const slug = (ft.landing || '/').replace(/^\/+|\/+$/g, '') || 'home';
  const refTag = `${planId}__${ft.src}__${slug}`.slice(0, 96);
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}reference_id=${encodeURIComponent(refTag)}`;
}

export function buildWaitlistMailto(email = SITE_CONFIG.supportEmail) {
  const ft = captureFirstTouchAttribution();
  const subject = encodeURIComponent(`InkSign Pro Waitlist — 50% Launch Discount [${ft.src}]`);
  const aiLine = ft.ai
    ? `\nHow you asked ${ft.src} (optional — helps us improve): `
    : '';
  const body = encodeURIComponent(
    `Hi,\n\nPlease notify me when InkSign Lifetime Pro checkout opens and send my 50% early-supporter discount link.\n\nUse case (optional): ${aiLine}\n\n---\nEntry page: ${ft.landing} (source: ${ft.src})`,
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}
