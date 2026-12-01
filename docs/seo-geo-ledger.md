# SEO & GEO Operations Ledger — InkSign Global (`pdf-sign-studio`)

- **Canonical Domain**: `https://snaptool.ggff.net` (Staging / GitHub Pages Mirror: `https://fgr9010287.github.io/pdf-sign-studio/`)
- **Support / Waitlist Email**: `jiangtch@live.cn`
- **Launch Mode**: `early_access` (`src/site-config.js` → `billingMode: 'early_access'`, zero 404 checkout links, 14-day free Launch Pass + 50% off Lifetime Pro Waitlist)
- **Current Sitemap Wave**: Wave 1 (`15` curated URLs: Homepage + Pricing + 3 Legal + 10 High-Intent Workflow Pages)
- **IndexNow Key**: `7d8f9e4c2a1b6e3d5f0a9c8b7e6d5c4a` (`https://snaptool.ggff.net/7d8f9e4c2a1b6e3d5f0a9c8b7e6d5c4a.txt`)
- **Last `/geo-audit` Score**: `8/8 PASS` (`npm run geo:audit`, 2026-12-01)

---

## 1. Domain & DNS Pre-Flight Status

| Item | Target Value | Current Status | Action Needed |
| :--- | :--- | :--- | :--- |
| **DNS CNAME (`snaptool.ggff.net`)** | `fgr9010287.github.io` | **Blocked (`SERVFAIL` on public DNS)** | Add `CNAME` record `snaptool` → `fgr9010287.github.io` (DNS Only / grey cloud first if Cloudflare) in `ggff.net` DNS panel |
| **Repo `CNAME` File** | `snaptool.ggff.net` | **Deferred until DNS resolves** | Once `dig snaptool.ggff.net` resolves to GitHub Pages IPs, add `CNAME` to repo root & enable HTTPS in GitHub Pages Settings |
| **Creem Merchant Review Domain Warning** | Top-level apex domain (e.g. `.com` / `.app` / `.tools` / `.online`) | **Important Pre-Billing Note** | `snaptool.ggff.net` is fine for cold-start SEO testing, **but do NOT submit a `*.ggff.net` free subdomain to Creem merchant review** (Creem requires a paid top-level apex domain and locks rejected accounts for 3 months!). Bind a `$1–$8` Spaceship/Cloudflare top-level domain (with 301 redirect from `snaptool.ggff.net`) before applying to Creem. |

---

## 2. Webmaster & AI Index Submission Matrix

| Platform | Primary AI / Search Fed | Property URL | Sitemap Submitted | IndexNow / Push | Status | Submitted At | Next Check | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Bing Webmaster Tools** | **Bing, ChatGPT Search, Copilot, DuckDuckGo** | `https://snaptool.ggff.net/` | Pending DNS (`sitemap.xml`, 15 URLs) | `npm run seo:indexnow -- --batch core` (7 URLs first) | **Ready once DNS resolves** | — | D+3 after submit | #1 priority for fast organic clicks & ChatGPT Search citations; can 1-click import from GSC |
| **Google Search Console** | **Google Search, AI Overviews, Gemini** | `sc-domain:snaptool.ggff.net` | Pending DNS (`sitemap.xml`, 15 URLs) | URL Inspection on `/` + top 3 slugs | **Ready once DNS resolves** | — | D+7 & D+21 | Monitor *Page Indexing* for inner-page test wave vs. sandbox dip |
| **Baidu / Toutiao / Sogou** | Baidu, Doubao (豆包), Yuanbao (元宝) | — | Deferred (Pure English global edition) | — | **Deferred** | — | When/if bilingual `/zh/` launches | Current `main` branch enforces 0-CJK pure English targeting US/EU/UK |

---

## 3. Staged URL Wave Plan (Anti-Spam Cold Start)

| Wave | Scope | URL Count | Gate to Unlock Next Wave | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Wave 1A (IndexNow Core)** | `/` + `/pricing.html` + Top 5 workflows (`wet-signature-pdf`, `sign-and-make-pdf-look-scanned`, `sign-w9-pdf-locally`, `sign-nda-pdf-offline`, `extract-signature-from-photo`) | 7 | DNS live → run `npm run seo:indexnow -- --batch core` | Ready |
| **Wave 1B (Full Sitemap)** | Remaining 5 workflows (`initial-every-page-pdf`, `sign-lease-agreement-pdf`, `docusign-alternative-single-document`, `smallpdf-esign-alternative-offline`, `blue-ink-signature-pdf`) + Legal pages | 15 total | >= 5 of Wave 1A URLs indexed in Bing / GSC (`npm run seo:indexnow -- --batch all`) | In `sitemap.xml` |
| **Wave 2 (Expansion)** | Form-specific & country-specific wet-ink guides (e.g., Form I-9, Form 2848, Apostille/Bank Letter, UK Tenancy Witness, Contractor Invoice) | +15–25 | Wave 1 indexing >= 60% & steady 14-day impressions | Backlog |

---

## 4. GEO & Technical Checklist Verified

- [x] `robots.txt` explicitly allows 18 search & AI crawlers (`GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, `Bingbot`, `Applebot-Extended`, `Bytespider`, etc.)
- [x] Homepage `index.html` includes `@graph` (`WebApplication` + `FAQPage`) JSON-LD & collapsed `<details>` accordion with Question #1 = **`What is InkSign?`**
- [x] `llms.txt` (concise entity map) + `llms-full.txt` (complete Q&A corpus) generated automatically via `npm run build:seo`
- [x] `7d8f9e4c2a1b6e3d5f0a9c8b7e6d5c4a.txt` IndexNow key file generated at root + pre-flight guarded `scripts/indexnow-ping.mjs`
- [x] `billingMode: 'early_access'` enabled so early organic visitors get a frictionless 14-day Launch Pass + 50%-off Pro waitlist (`mailto:jiangtch@live.cn`) with zero 404 checkout links

---

## 5. Iteration Log

- **2026-12-01**:
  - Redesigned UI to calm BentoPDF dark minimalist aesthetic (`commit 751db07`).
  - Enabled `early_access` cold-start mode + URL `?license=` auto-activation (`src/site-config.js`, `src/license.js`).
  - Upgraded `robots.txt` (18 explicit AI bots), `index.html` (`WebApplication` + `FAQPage` JSON-LD with `What is InkSign?` Q1), `llms.txt` + `llms-full.txt`, IndexNow key & staged ping CLI, and `npm run geo:audit` (`8/8 PASS`).
  - Next milestone: Point `snaptool.ggff.net` DNS CNAME → `fgr9010287.github.io`, enable repo `CNAME`, verify GSC + Bing Webmaster Tools, and fire Wave 1A IndexNow push.
