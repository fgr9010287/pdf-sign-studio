#!/usr/bin/env node
// Staged IndexNow URL Submission CLI (Syndicates to Bing -> ChatGPT Search, Yandex, Naver, Seznam)
// Usage:
//   node scripts/indexnow-ping.mjs --dry-run
//   node scripts/indexnow-ping.mjs --batch core   # Phase 1: Homepage + Pricing + Top 5 Core Topic Pages (7 URLs)
//   node scripts/indexnow-ping.mjs --batch all    # Phase 2: All 15 canonical URLs once Phase 1 is indexed

import { SITE_CONFIG } from '../src/site-config.js';
import { SEO_PAGES } from './build-seo.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const batchIdx = args.indexOf('--batch');
const batchMode = batchIdx >= 0 ? args[batchIdx + 1] : 'core';

const host = new URL(SITE_CONFIG.siteUrl).host;
const key = SITE_CONFIG.indexNowKey;
const keyLocation = `${SITE_CONFIG.siteUrl}/${key}.txt`;

const coreSlugs = [
  'wet-signature-pdf',
  'sign-and-make-pdf-look-scanned',
  'sign-w9-pdf-locally',
  'sign-nda-pdf-offline',
  'extract-signature-from-photo',
];

const wave2Slugs = [
  'sign-form-5472-fax-ready-pdf',
  'sign-w8ben-pdf-locally',
  'sign-form-ss4-ein-fax-pdf',
  'lookscanned-alternative-with-wet-signature',
];

const wave2bSlugs = [
  'wet-signature-pdf-australia',
  'wet-signature-pdf-uk',
  'sign-cra-t183-pdf-locally-canada',
  'sign-form-2848-pdf-locally',
  'fill-sign-form-w8bene-pdf-locally',
];

const urlList =
  batchMode === 'all'
    ? [
        `${SITE_CONFIG.siteUrl}/`,
        `${SITE_CONFIG.siteUrl}/pricing.html`,
        `${SITE_CONFIG.siteUrl}/changelog.html`,
        ...SEO_PAGES.map(p => `${SITE_CONFIG.siteUrl}/${p.slug}/`),
        `${SITE_CONFIG.siteUrl}/privacy.html`,
        `${SITE_CONFIG.siteUrl}/terms.html`,
        `${SITE_CONFIG.siteUrl}/refund.html`,
      ]
    : batchMode === 'wave2b'
      ? [
          `${SITE_CONFIG.siteUrl}/`,
          `${SITE_CONFIG.siteUrl}/changelog.html`,
          ...wave2bSlugs.map(s => `${SITE_CONFIG.siteUrl}/${s}/`),
        ]
      : batchMode === 'wave2'
        ? [
            `${SITE_CONFIG.siteUrl}/`,
            ...wave2Slugs.map(s => `${SITE_CONFIG.siteUrl}/${s}/`),
          ]
        : [
            `${SITE_CONFIG.siteUrl}/`,
            `${SITE_CONFIG.siteUrl}/pricing.html`,
            ...coreSlugs.map(s => `${SITE_CONFIG.siteUrl}/${s}/`),
          ];

const payload = {
  host,
  key,
  keyLocation,
  urlList,
};

console.log(`IndexNow Batch Mode: "${batchMode}" (${urlList.length} URLs for ${host})`);
urlList.forEach(u => console.log(`  - ${u}`));

if (dryRun) {
  console.log('\n[Dry Run] Payload ready. Omit --dry-run after DNS + CNAME are live.');
  process.exit(0);
}

// Pre-flight check: verify keyLocation is publicly reachable before pinging IndexNow
try {
  const checkRes = await fetch(keyLocation);
  const checkText = (await checkRes.text()).trim();
  if (!checkRes.ok || checkText !== key) {
    console.error(
      `\n✗ Pre-flight blocked: ${keyLocation} returned HTTP ${checkRes.status} (expected "${key}").\n  Ensure DNS CNAME for ${host} points to fgr9010287.github.io and CNAME is enabled first.`,
    );
    process.exit(1);
  }
} catch (err) {
  console.error(
    `\n✗ Pre-flight blocked: Cannot resolve or reach ${keyLocation} (${err.message}).\n  Complete DNS CNAME setup for ${host} before running live IndexNow push.`,
  );
  process.exit(1);
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

if (res.status === 200 || res.status === 202) {
  console.log(`\n✓ IndexNow accepted ${urlList.length} URLs (HTTP ${res.status}). Bing & ChatGPT Search notified.`);
} else {
  const body = await res.text();
  console.error(`\n✗ IndexNow returned HTTP ${res.status}: ${body}`);
  process.exit(1);
}
