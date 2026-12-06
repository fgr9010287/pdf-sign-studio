# InkSign — Private Local Wet-Ink PDF Signer & Scanned-Look Studio

**Live Web App:** <https://snaptool.ggff.net/>

100% client-side, zero-upload **Wet-Ink PDF Signer & Realistic Print-and-Scan Studio** built for US/EU freelancers, taxpayers, tenants, and small businesses.

### Direct Browser Workflows
- [Wet-Ink Signature on PDF (No Printer)](https://snaptool.ggff.net/wet-signature-pdf/)
- [Sign PDF & Make It Look Scanned (240 DPI)](https://snaptool.ggff.net/sign-and-make-pdf-look-scanned/)
- [Fill & Sign IRS Form W-9 Locally (Zero SSN Upload)](https://snaptool.ggff.net/sign-w9-pdf-locally/)
- [Sign Confidential NDA Offline in Browser](https://snaptool.ggff.net/sign-nda-pdf-offline/)
- [Extract Handwritten Signature from Paper Photo](https://snaptool.ggff.net/extract-signature-from-photo/)

*(Note: The original Chinese edition is preserved untouched on the `zh-cn` branch.)*

## Core Capabilities

- **Strict Hardware-Grade Privacy (`connect-src 'self'`)**: Every PDF, image, SSN/EIN, and signature stays strictly inside local browser RAM. Works completely offline in Airplane Mode.
- **Beat the "Wet-Signature" Bureaucracy Trap**:
  - **Paper-Photo Wet-Ink Extractor (`src/photo-matting.js`)**: 2D Summed-Area Table adaptive brightness filter strips uneven phone shadows locally with a live **Ink Weight** slider.
  - **Realistic Print & Scan Mode (`src/scan-effect.js`)**: Rasterizes signed pages at up to 240 DPI with subtle feed skew (`±0.2°~0.48°`), warm paper texture, lid vignette, or high-contrast B&W copier optics.
- **US/EU Form & AcroForm Intelligence (`src/field-detector.js`)**:
  - Reads native PDF `AcroForm` widgets (instant alignment on official IRS Form W-9, etc.) + text-layer `Signature`, `Initials`, `MM/DD/YYYY` & `DD/MM/YYYY` dates, `SSN`, `EIN`, and `Printed Name` fields.
  - **One-Click "Stamp Initials on All Pages"** for multi-page leases and NDAs.
  - Optional **Flatten & Lock Form Fields** on export.
- **Zero-Backend Monetization (`src/license.js` + Creem MoR)**:
  - **Free Tier ($0)**: Unlimited pages Clean Digital Vector PDF signing & export (no watermarks).
  - **Pro ($4.99 7-Day Pass / $14.99 Lifetime)**: Unlocked offline via WebCrypto `ECDSA P-256` signed tokens (`INKSIGN1.*`).
  - Includes MoR-ready compliance pages (`pricing.html`, `privacy.html`, `terms.html`, `refund.html`) + 10 static Programmatic SEO landing pages + `sitemap.xml` + `llms.txt`.

## Quick Commands

```bash
# 1. Build static SEO pages, sitemap.xml, llms.txt & offline Service Worker manifest
npm run build

# 2. Start local preview server at http://127.0.0.1:8788
npm run dev

# 3. Generate your own production ECDSA P-256 keypair (.keys/private.jwk.json is gitignored)
npm run license:keygen

# 4. Mint an offline Pro license key manually (7-day pass or lifetime)
npm run license:mint -- --tier 7d
npm run license:mint -- --tier life

# 5. Run automated build, crypto license, and zero-CJK purity verification
npm run verify
```

## Going Live Checklist (Cloudflare Pages + Creem.io)

1. Edit `src/site-config.js` to set your live domain (`siteUrl`), `supportEmail`, and your two Creem Checkout URLs (`pass7dUrl`, `lifetimeUrl`), plus update matching domain references in `pricing.html` / legal pages if changed.
2. Run `npm run license:keygen` once to mint your production keypair (back up `.keys/private.jwk.json` safely!), then run `npm run build && npm run verify`.
3. Push to **Cloudflare Pages** (Build command: `npm run build`, Output directory: `/`).
4. Optional automated key delivery: deploy `scripts/creem-webhook-worker.js` to Cloudflare Workers and point your Creem `checkout.completed` webhook to it.
