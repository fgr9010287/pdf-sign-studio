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

export function buildWaitlistMailto(email = SITE_CONFIG.supportEmail) {
  const subject = encodeURIComponent('InkSign Pro Waitlist — 50% Launch Discount');
  const body = encodeURIComponent(
    'Hi,\n\nPlease notify me when InkSign Lifetime Pro checkout opens and send my 50% early-supporter discount link.\n\nUse case (optional): ',
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}
