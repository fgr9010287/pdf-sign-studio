#!/usr/bin/env node
// Comprehensive Automated Verification Suite for InkSign Global:
// 1. Zero residual CJK character check across all HTML/CSS/JS/SEO outputs
// 2. Strict CSP sandbox verification (`default-src 'none'`, `connect-src 'self'`)
// 3. WebCrypto ECDSA P-256 license verification (valid life, valid 7d, expired 7d, tampered payload, bad format)
// 4. Built-in NDA (2-page) & W-9 (AcroForm) PDF generation + Bezier vector stamping + form flattening
// 5. 2D Summed-Area Table photo shadow removal & contrast slider verification
// 6. SEO directories, sitemap.xml, llms.txt & Service Worker asset manifest integrity

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { SEO_PAGES } from './build-seo.mjs';
import { generateLicenseKeyPair, signLicensePayload } from './license-tool.mjs';
import { verifyLicenseToken, DEFAULT_PUBLIC_JWK } from '../src/license.js';
import { computeStyledStrokes, normalizeStrokes } from '../src/ink-engine.js';
import { preparePhotoContrastField, buildMaskFromContrastField } from '../src/photo-matting.js';
import { buildDemoPdfBytes, stampPdfDocument, openPdfDocument } from '../src/pdf-stamper.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CJK_RE = /[\u2e80-\u9fff\uf900-\ufaff]/;

console.log('Running InkSign Global verification suite...\n');

// 1. Check zero residual CJK characters in user-facing source & generated files
const filesToScan = [
  'index.html',
  'pricing.html',
  'changelog.html',
  'privacy.html',
  'terms.html',
  'refund.html',
  'style.css',
  'manifest.webmanifest',
  'sitemap.xml',
  'robots.txt',
  'llms.txt',
  ...readdirSync(join(ROOT, 'src')).map(f => `src/${f}`),
  ...SEO_PAGES.map(p => `${p.slug}/index.html`),
];

for (const rel of filesToScan) {
  const full = join(ROOT, rel);
  assert(existsSync(full), `Missing expected file: ${rel}`);
  const txt = readFileSync(full, 'utf8');
  const m = CJK_RE.exec(txt);
  assert(!m, `Found unexpected CJK character "${m?.[0]}" in ${rel}`);
}
console.log(`✓ [1/6] Pure English audit passed across ${filesToScan.length} files (0 CJK characters).`);

// 2. Check strict CSP headers on Studio & SEO pages
for (const rel of ['index.html', ...SEO_PAGES.map(p => `${p.slug}/index.html`)]) {
  const html = readFileSync(join(ROOT, rel), 'utf8');
  assert(html.includes("default-src 'none'"), `Missing default-src 'none' in ${rel}`);
  assert(html.includes("connect-src 'self'"), `Missing connect-src 'self' in ${rel}`);
  assert(html.includes("form-action 'none'"), `Missing form-action 'none' in ${rel}`);
}
console.log(`✓ [2/6] Kernel-level CSP sandbox verified on index.html and all ${SEO_PAGES.length} SEO pages.`);

// 3. Verify ECDSA P-256 Offline License Crypto
{
  assert(DEFAULT_PUBLIC_JWK.x && DEFAULT_PUBLIC_JWK.y, 'DEFAULT_PUBLIC_JWK must be populated');
  const { privateJwk, publicJwk } = await generateLicenseKeyPair();
  const now = 1_800_000_000;

  const lifeToken = await signLicensePayload({ v: 1, tier: 'life', exp: 0, id: 'test01' }, privateJwk);
  const lifeRes = await verifyLicenseToken(lifeToken, publicJwk, now);
  assert.equal(lifeRes.valid, true);
  assert.equal(lifeRes.tier, 'life');

  const pass7dToken = await signLicensePayload({ v: 1, tier: '7d', exp: now + 86400, id: 'test02' }, privateJwk);
  const passOk = await verifyLicenseToken(pass7dToken, publicJwk, now);
  assert.equal(passOk.valid, true);
  assert.equal(passOk.tier, '7d');

  const passExp = await verifyLicenseToken(pass7dToken, publicJwk, now + 90000);
  assert.equal(passExp.valid, false);
  assert.equal(passExp.reason, 'EXPIRED');

  // Tamper payload from 7d -> life without private key
  const [, , origSig] = pass7dToken.split('.');
  const forgedBody = Buffer.from(JSON.stringify({ v: 1, tier: 'life', exp: 0, id: 'test02' }))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const forgedRes = await verifyLicenseToken(`INKSIGN1.${forgedBody}.${origSig}`, publicJwk, now);
  assert.equal(forgedRes.valid, false);
  assert.equal(forgedRes.reason, 'BAD_SIGNATURE');

  const badFmt = await verifyLicenseToken('NOT_A_KEY', publicJwk, now);
  assert.equal(badFmt.valid, false);
  assert.equal(badFmt.reason, 'INVALID_FORMAT');
}
console.log('✓ [3/6] WebCrypto ECDSA P-256 license minting, expiry, and anti-tamper checks passed.');

// 4. Verify Built-in NDA & W-9 Sample Generation + Bezier Stamping + Form Flattening
{
  const ndaBytes = await buildDemoPdfBytes('nda');
  const ndaDoc = await openPdfDocument(ndaBytes);
  assert.equal(ndaDoc.getPageCount(), 2, 'NDA sample must have 2 pages');

  const w9Bytes = await buildDemoPdfBytes('w9');
  const w9Doc = await openPdfDocument(w9Bytes);
  assert.equal(w9Doc.getPageCount(), 1, 'W-9 sample must have 1 page');
  assert(w9Doc.getForm().getFields().length >= 5, 'W-9 sample must contain interactive AcroForm fields');

  const sampleRawStroke = [
    [
      { x: 10, y: 30, base: 4.4, speed: 0.2, pressure: 0.5 },
      { x: 42, y: 18, base: 4.4, speed: 0.6, pressure: 0.5 },
      { x: 88, y: 28, base: 4.4, speed: 0.4, pressure: 0.5 },
    ],
  ];
  const compiledSig = normalizeStrokes(computeStyledStrokes(sampleRawStroke, 'ballpoint'));

  const stampedBytes = await stampPdfDocument(
    w9Bytes,
    [
      { kind: 'sig', page: 0, x: 120, bottom: 440, w: 110, sig: compiledSig },
      { kind: 'check', page: 0, x: 48, bottom: 228, size: 13 },
      { kind: 'text', page: 0, x: 140, bottom: 480, size: 11, value: 'Jane Doe' },
    ],
    [[1, 0, 0, -1, 0, 792]],
    { flattenForms: true },
  );
  const outDoc = await openPdfDocument(stampedBytes);
  assert.equal(outDoc.getPageCount(), 1);
  assert.equal(outDoc.getForm().getFields().length, 0, 'Flattened W-9 should have 0 editable fields remaining');
}
console.log('✓ [4/6] Built-in NDA (2p) & W-9 (AcroForm) PDF generation, Bezier stamping, and form flattening passed.');

// 5. Verify 2D Integral-Image Shadow Removal & Contrast Boost
{
  const w = 220, h = 90;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Simulate heavy phone shadow on left (145) fading to bright paper on right (242)
      let v = Math.round(145 + (x / w) * 97);
      // Draw a synthetic anti-aliased faint ballpoint curve across the middle
      const curveY = 45 + 14 * Math.sin((x / w) * Math.PI * 2);
      const dist = Math.abs(y - curveY);
      if (x > 35 && x < 185 && dist <= 2.4) {
        v = Math.max(18, Math.round(v - (dist < 0.9 ? 75 : 28)));
      }
      const idx = (y * w + x) * 4;
      rgba[idx] = v;
      rgba[idx + 1] = v;
      rgba[idx + 2] = v;
      rgba[idx + 3] = 255;
    }
  }
  const field = preparePhotoContrastField(rgba, w, h);
  const mask0 = buildMaskFromContrastField(field, 0);
  const maskBoost = buildMaskFromContrastField(field, 14);
  assert(mask0 && mask0.isPhoto && mask0.width > 100, 'Photo mask extraction failed under uneven shadow');
  const sumAlpha = m => m.alpha.reduce((a, b) => a + b, 0);
  assert(sumAlpha(maskBoost) > sumAlpha(mask0), 'Positive ink weight boost should increase extracted ink density');
}
console.log('✓ [5/6] 2D Summed-Area Table uneven-shadow removal & live Ink Weight slider passed.');

// 6. Verify Service Worker asset list & sitemap URLs
{
  const swText = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const m = /const ASSETS = (\[[\s\S]*?\]);/.exec(swText);
  assert(m, 'Could not parse ASSETS array in sw.js');
  const assets = JSON.parse(m[1]);
  for (const url of assets) {
    if (url === './' || url === '/') continue;
    const rel = url.startsWith('./') ? url.slice(2) : url.slice(1);
    assert(existsSync(join(ROOT, rel)), `SW cached asset missing on disk: ${url}`);
  }
  const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  const expectedUrls = 6 + SEO_PAGES.length;
  assert.equal((sitemap.match(/<loc>/g) || []).length, expectedUrls, `sitemap.xml should contain all ${expectedUrls} canonical URLs`);
}
console.log(`✓ [6/6] Service Worker asset manifest, sitemap.xml (${6 + SEO_PAGES.length} URLs), and llms.txt verified.\n`);
console.log('ALL CHECKS PASSED SUCCESSFULLY.');
