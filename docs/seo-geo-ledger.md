# SEO & GEO Operations Ledger — InkSign Global (`pdf-sign-studio`)

- **Canonical Domain**: `https://snaptool.ggff.net` (**LIVE · HTTPS Active · GitHub Pages CNAME Bound**)
- **Support / Waitlist Email**: `jiangtch@live.cn`
- **Launch Mode**: `early_access` (`src/site-config.js` → `billingMode: 'early_access'`, zero 404 checkout links, 14-day free Launch Pass + 50% off Lifetime Pro Waitlist)
- **Current Sitemap Wave**: Wave 1 (`15` URLs) + Wave 2A (`+4` URLs) + **Wave 2B AU/UK/CA/IRS Regional & BLUF Pack (`+6` URLs = `25` curated URLs total)**
- **IndexNow Key**: `7d8f9e4c2a1b6e3d5f0a9c8b7e6d5c4a` (`https://snaptool.ggff.net/7d8f9e4c2a1b6e3d5f0a9c8b7e6d5c4a.txt` → `HTTP 200`)
- **Daily Autonomous Patrol (`/schedule`)**: **Active** (`0 9 * * *` daily at 09:00 AM — ran `D+13` patrol on `2026-12-15`)
- **Last Live `/geo-audit` Score**: `7/7 Live PASS` + `20 AI Crawlers Explicitly Allowed` + `HTTP -> HTTPS 301 Active` (`2026-12-15`)

---

## 1. Domain & DNS Status

| Item | Target Value | Current Status | Notes |
| :--- | :--- | :--- | :--- |
| **DNS NS (`snaptool.ggff.net`)** | `bill.ns.cloudflare.com`, `zita.ns.cloudflare.com` | **LIVE (`Status: 0`)** | Cloudflare CNAME flattened `@` → `fgr9010287.github.io` (`185.199.108.153..111.153`) |
| **Repo `CNAME` & HTTPS** | `snaptool.ggff.net` | **LIVE (`HTTPS 200`)** | Bound in `commit ccadbce`; TLS certificate active on `https://snaptool.ggff.net/` |
| **Creem Merchant Review Note** | Top-level apex domain (`.com` / `.app` / `.tools` / `.online`) | **Pre-Billing Reminder** | Keep `snaptool.ggff.net` running Early Access cold-start indexing; before submitting Creem merchant KYC/review, bind a paid top-level apex domain (and 301-redirect `snaptool.ggff.net`) to avoid Creem's 3-month free-subdomain rejection lockout |

---

## 2. Webmaster & AI Index Submission Matrix

| Platform | Primary AI / Search Fed | Property URL | Sitemap | IndexNow / Push | Status | Submitted At | Next Check | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **IndexNow Network** | **Bing, ChatGPT Search, Copilot, Yandex, Naver** | `https://snaptool.ggff.net/` | — | **Wave 1B All `15` URLs Accepted (`HTTP 200`)** | **Completed Wave 1** | `2026-12-06` | `2026-12-09` (`D+7`) | Upgraded from `HTTP 202` → `HTTP 200` (key verified by Bing); all 15 URLs pushed |
| **Google Search Console** | **Google Search, AI Overviews, Gemini** | `sc-domain:snaptool.ggff.net` | **`sitemap.xml` Submitted (15 URLs)** | URL Inspection ready | **Verified & Submitted** | `2026-12-02` | `2026-12-09` (`D+7`) | Watch *Pages* report on `12-09` for Wave 1 indexing ratio (`>= 60%`) & impressions |
| **Bing Webmaster Tools** | **Bing, ChatGPT Search, DuckDuckGo** | `https://snaptool.ggff.net/` | **`sitemap.xml` Submitted (15 URLs)** | All `15` URLs pushed via IndexNow | **Verified & Crawling** | `2026-12-02` | `2026-12-09` (`D+7`) | Key verified; public `site:` SERP awaiting external link crawl signals (added GitHub README backlinks on `12-06`) |
| **Baidu / Toutiao / Sogou** | Baidu, Doubao (豆包), Yuanbao (元宝) | — | Deferred (Pure English global edition) | — | **Deferred** | — | When/if `/zh/` launches | Current `main` branch enforces 0-CJK pure English targeting US/EU/UK |

---

## 3. Staged URL Wave Plan (Anti-Spam Cold Start)

| Wave | Scope | URL Count | Gate to Unlock Next Wave | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Wave 1A (IndexNow Core)** | `/` + `/pricing.html` + `wet-signature-pdf`, `sign-and-make-pdf-look-scanned`, `sign-w9-pdf-locally`, `sign-nda-pdf-offline`, `extract-signature-from-photo` | 7 | Live HTTPS + IndexNow key verified | **Pushed (`HTTP 202`, 2026-12-02)** |
| **Wave 1B (Remaining Sitemap)** | `initial-every-page-pdf`, `sign-lease-agreement-pdf`, `docusign-alternative-single-document`, `smallpdf-esign-alternative-offline`, `blue-ink-signature-pdf` + Legal pages | 15 total | IndexNow key verified (`HTTP 200`) | **Pushed (`HTTP 200`, 2026-12-06)** |
| **Wave 2A (Cross-Border Tax & Comparison Pack)** | `sign-form-5472-fax-ready-pdf` (300 DPI IRS Fax), `sign-w8ben-pdf-locally`, `sign-form-ss4-ein-fax-pdf`, `lookscanned-alternative-with-wet-signature` (with Query Fan-out comparison `<table>` blocks) | 19 total | First Google + AI Grounding indexing confirmed (`D+7`) | **Deployed & Pushed via IndexNow (`2026-12-14`)** |
| **Wave 2B (AU/UK/CA/IRS Long-Tail + BLUF + Changelog)** | `/changelog.html`, `wet-signature-pdf-australia`, `wet-signature-pdf-uk`, `sign-cra-t183-pdf-locally-canada`, `sign-form-2848-pdf-locally`, `fill-sign-form-w8bene-pdf-locally` | 25 total | Zero-script ChatGPT/Search attribution + Q1 default-open BLUF | **Deployed & Pushed via IndexNow (`2026-12-15`)** |
| **Wave 3 (Companion Free Micro-Tools & `/ja/` Expansion)** | Local PDF Merger (`1120 + 5472`), Scanned PDF `<2MB` Compressor, UK Witnessed Deed Helper, Japanese `/ja/` Hanko/Wet-Sign edition | +10–15 | `D+14` (`12-16`) GSC regex & Wave 2 indexing review | Backlog |

---

## 4. Iteration Log

- **2026-12-01**:
  - Redesigned UI to calm BentoPDF dark minimalist aesthetic (`commit 751db07`).
  - Enabled `early_access` cold-start mode + URL `?license=` auto-activation (`commit e2142fe`).
  - Applied AITDK green-light standards (`H1->H2->H3`, `4.37%` natural keyword density, `1200x630` `og-card.png`, non-empty `img[alt]`, independent trademark disclaimer, `commit 93f1aab`).
- **2026-12-02**:
  - Verified Cloudflare NS propagation (`bill.ns.cloudflare.com` / `zita.ns.cloudflare.com`), bound `CNAME` (`commit ccadbce`), and confirmed live `https://snaptool.ggff.net/` (`HTTP 200` + TLS active).
  - Executed `npm run seo:indexnow -- --batch core` → **Accepted (`HTTP 202`)** for 7 core URLs (syndicated to Bing / ChatGPT Search).
  - Passed live URL `/geo-audit` (`7/7 PASS` on `https://snaptool.ggff.net`).
  - Verified domain & submitted `sitemap.xml` in **Google Search Console** and **Bing Webmaster Tools** (`2026-12-02`). Next check: `2026-12-05` (`D+3` Bing indexing check + Wave 1B IndexNow push).
- **2026-12-06 (`D+4` Patrol & Full Wave 1 Push)**:
  - Executed `npm run seo:indexnow -- --batch all` → **Accepted (`HTTP 200`)** across all 15 URLs (confirming Bing verified the domain key).
  - Passed live `/geo-audit` (`7/7 PASS` on `https://snaptool.ggff.net/`).
  - Added live crawlable entry links to `https://snaptool.ggff.net/` inside public GitHub `README.md` to seed initial `DR 0` discovery bridges.
  - Enabled standing daily 09:00 AM `/schedule` cron job. Next milestone: **`2026-12-09` (`D+7` GSC Pages & Bing Site Explorer review)**.
- **2026-12-09 (`D+7` Milestone Audit)**:
  - **First Google + AI Grounding Citation Confirmed!** Google indexed `snaptool.ggff.net` and Google AI Grounding accurately cites InkSign's zero-upload architecture, 2D shadow-removal photo signature extraction, and 240 DPI realistic scanner simulation.
  - Cloudflare Orange Cloud proxy verified active (`Server: cloudflare`), live `/geo-audit` **`7/7 PASS`**.
  - **Action Item Detected**: `http://snaptool.ggff.net/` currently returns `HTTP 200` instead of `301 → https://` (Google indexed both `http://` and `https://` variants). Turn ON **Cloudflare → SSL/TLS → Edge Certificates → Always Use HTTPS** to consolidate SEO weight and guarantee `crypto.subtle` WebCrypto availability.
  - Check GSC **Pages** & **Performance** tabs for exact 15-page indexing ratio and initial impression queries; next check: **`2026-12-16` (`D+14`)**.
- **2026-12-10 (`D+8` Check)**:
  - Verified `http://snaptool.ggff.net/` now cleanly returns **`HTTP/1.1 301 Moved Permanently → https://snaptool.ggff.net/`** (Cloudflare Always Use HTTPS enabled — duplicate HTTP weight split resolved!).
  - Live `/geo-audit` **`7/7 PASS`** across all meta, structured data, `robots.txt`, `llms.txt`, and social cards.
- **2026-12-14 (`D+12` Wave 2A Cross-Border Tax & GEO Table Upgrade)**:
  - Upgraded `B&W Copier / Fax` preset in `src/scan-effect.js` to **300 DPI** to satisfy the official IRS Form 5472 (`855-887-7737`) & Form SS-4 (`+1-304-707-9471`) `>=300 DPI` fax specification.
  - Added `Claude-SearchBot` and `Claude-User` to `robots.txt` (`20` explicit search/AI crawlers allowed).
  - Shipped **4 high-intent Wave 2A landing pages** (`sign-form-5472-fax-ready-pdf`, `sign-w8ben-pdf-locally`, `sign-form-ss4-ein-fax-pdf`, `lookscanned-alternative-with-wet-signature`), each containing a standalone semantic HTML `<table>` + `llms-full.txt` Markdown comparison matrix for GEO Query Fan-out & Information Gain (`sitemap.xml` expanded to `19` curated URLs).
  - Next milestone (`2026-12-16`, `D+14`): Run GSC custom comparison regex (`\b(vs|versus|compare|...|alternatives?|instead of|switch from)\b`) and bind free **Ahrefs Webmaster Tools**.
- **2026-12-15 (`D+13` Wave 2B Regional Long-Tail, BLUF & Zero-Script Attribution Upgrade)**:
  - Implemented zero-script local first-touch attribution (`captureFirstTouchAttribution()` in `src/site-config.js`) capturing `?utm_source=chatgpt.com` / external `document.referrer` (`chatgpt.com`, `perplexity.ai`, `claude.ai`, `google`, `bing`) + entry landing page into `buildWaitlistMailto()` and `decorateCheckoutUrl()` — preventing Unknown-source order blind spots while preserving `default-src 'none'; connect-src 'self'` CSP.
  - Applied **BLUF + Default-Expanded Q1 (`<details open>`)** across `index.html` and all `19` workflow hubs, plus shipped `/changelog.html` as a public original-engineering entity signal.
  - Shipped **5 high-converting English regional & tax long-tail pages** (`wet-signature-pdf-australia`, `wet-signature-pdf-uk`, `sign-cra-t183-pdf-locally-canada`, `sign-form-2848-pdf-locally`, `fill-sign-form-w8bene-pdf-locally`) with verified statutory/agency tables (`sitemap.xml` = `25` URLs; homepage keyword density `4.84%`).
- **2026-12-17 (`D+15` GSC Indexing Diagnosis & 100% Wave 1 Table Enrichment)**:
  - Confirmed GSC *Page Indexing* report shows inner pages queued under `Discovered - currently not indexed` (`Google system` crawl budget queue on new domain, zero `Crawled - not indexed` rejection spike; `Alternate page with proper canonical tag` confirmed as resolved `http://` deduplication).
  - Enriched **all 10 original Wave 1 workflow pages** (`wet-signature-pdf`, `sign-and-make-pdf-look-scanned`, `sign-w9-pdf-locally`, `sign-nda-pdf-offline`, `extract-signature-from-photo`, `initial-every-page-pdf`, `sign-lease-agreement-pdf`, `docusign-alternative-single-document`, `smallpdf-esign-alternative-offline`, `blue-ink-signature-pdf`) with `Direct Answer` BLUF openings, statutory/technical specs, and bespoke semantic HTML `<table>` matrices (`19/19` workflow hubs now carry standalone tables; `llms-full.txt` = `47,469` chars), ready for manual GSC *Request Indexing* priority submission.
  - **Seed Backlinks Live & Submitted (`DR 96` + `DR 88` + `DR 81`)**:
    1. Updated GitHub repo `https://github.com/fgr9010287/pdf-sign-studio` `About` Website (`https://snaptool.ggff.net`), 7 English topics (`pdf-signer`, `wet-signature`, `privacy-first`, `local-first`, `offline-first`, `esignature`, `scanner`), and `README.md` deep links to all 19 hubs.
    2. Published full engineering breakdown on **Dev.to (`DR 88`)**: `https://dev.to/fgr9010287/building-a-zero-upload-wet-ink-pdf-signer-2d-shadow-remover-in-vanilla-js-strict-csp-3bfb` with 10 live crawlable deep links directly into core tax, photo-matting, Australia/UK, and LookScanned comparison inner pages.
    3. Submitted **InkSign** on **AlternativeTo (`DR 81`)** (`https://alternativeto.net/software/inksign/about/`, tracking at `https://alternativeto.net/my-submissions/`, ID `e69234a0-9566-4193-bc53-0ad8b9c2c9d0`) in the free review queue with 2 live studio screenshots, SVG icon, 9 privacy/offline feature tags (`Fill PDF Forms`, `Sign PDF files`, `No registration required`, `No Tracking`, `Privacy focused`, `Lightweight`, `Ad-free`, `Works Offline`, `Built-in viewer`), source repo URL, and **11 linked competitors** (`Look Scanned`, `Docusign`, `Smallpdf`, `Adobe Acrobat DC`, `DocuSeal`, `Documenso`, `Stirling PDF`, `PDFgear`, `PDF24 Creator`, `Foxit PDF Reader`, `LensUp`).
    4. Recorded channel gates: `SaaSHub` (`DR 74`) deferred until paid `.com` apex domain is bound for Creem billing (rejects free subdomains); `Show HN` (`DR 91`) copy ready in `docs/backlink-launch-kit.md` once the new HN account accrues initial comment karma.
