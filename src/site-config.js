// Centralized brand, domain, pricing, and Creem checkout configuration.
// Replace SITE_URL, SUPPORT_EMAIL, and checkoutUrl values in one place once your live domain & Creem links are ready.

export const SITE_CONFIG = {
  brand: 'InkSign',
  tagline: 'Private Wet-Ink & Scanned-Look PDF Signer',
  siteUrl: 'https://snaptool.ggff.net',
  supportEmail: 'jiangtch@live.cn',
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
