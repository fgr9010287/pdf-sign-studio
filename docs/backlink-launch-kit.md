# InkSign Seed Backlink & Directory Submission Kit

> **Goal**: Break `DR 0` new-domain crawl-budget throttling (`Discovered - currently not indexed` in GSC) and boost off-site AI entity mentions (`0.66` correlation for ChatGPT / Perplexity / Claude recommendations) using clean, high-authority software directories and developer communities.

---

## 1. Priority Submission Tracker (Clean High-DR Channels Only)

| # | Platform | DR | Link / Citation Value | Direct Submit URL | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **GitHub Repo README + About** | 96 | Crawlable deep links to all 19 hubs + Homepage URL + 7 Topics | `https://github.com/fgr9010287/pdf-sign-studio` | **LIVE (`2026-12-17`)** |
| 2 | **AlternativeTo** | 81 | Top citation source for ChatGPT & Perplexity `"X alternative"` queries (`11` linked competitors incl. `Look Scanned`, `Docusign`, `Smallpdf`, `Adobe Acrobat DC`) | `https://alternativeto.net/software/inksign/about/` (`https://alternativeto.net/my-submissions/`) | **Submitted & In Free Review Queue (`2026-12-17`, ID `e69234a0-9566-4193-bc53-0ad8b9c2c9d0`)** |
| 3 | **Hacker News (`Show HN`)** | 91 | Instant Googlebot crawl + 20+ HN mirror syndication links | `https://news.ycombinator.com/submit` | **Gated on new 0-karma HN accounts (comment 3–5 times first, then post)** |
| 4 | **SaaSHub** | 74 | Auto-generates `InkSign vs LookScanned / Smallpdf / DocuSign` pages | `https://www.saashub.com/services/submit` | **Deferred until `.com` apex domain (SaaSHub rejects free subdomains)** |
| 5 | **Dev.to (Engineering Post)** | 88 | High-trust technical write-up with 10 contextual deep links | `https://dev.to/fgr9010287/building-a-zero-upload-wet-ink-pdf-signer-2d-shadow-remover-in-vanilla-js-strict-csp-3bfb` | **LIVE (`2026-12-17`, 10 crawlable deep links verified!)** |
| 6 | **Uneed.best** | 67 | Curated indie tool launchpad with clean Dofollow link | `https://www.uneed.best/submit-a-tool` | Pending |
| 7 | **Fazier** | 58 | Free daily indie launchpad (Dofollow badge/launch link) | `https://fazier.com/launch` | Pending |
| 8 | **Product Hunt** | 91 | Permanent `DR 91` entity backlink + secondary directory scrapers | `https://www.producthunt.com/posts/new` | Pending |
| 9 | **MicroLaunch** | 54 | Monthly indie maker launch directory | `https://microlaunch.net/` | Pending |

---

## 2. Copy-Paste Directory Fields

- **Product Name**: `InkSign`
- **Website URL**: `https://snaptool.ggff.net/`
- **One-Line Tagline (58 chars)**:
  `Zero-upload wet-ink PDF signer & 300 DPI scanned-look tool`
- **Short Description (152 chars)**:
  `Sign PDFs in realistic wet ink, strip signature photo shadows, and export 240–300 DPI scanned/fax PDFs 100% locally in your browser with zero uploads.`
- **Full Description**:
  ```text
  InkSign is a 100% client-side, zero-upload browser PDF signer and realistic scanner-simulation studio built for freelancers, founders, tenants, and taxpayers.

  Unlike cloud e-signature wrappers that upload sensitive SSNs, EINs, NDAs, and tax forms (W-9, W-8BEN, Form 5472) to remote servers and charge $15–$25/month subscriptions, InkSign enforces a strict browser Content-Security-Policy (default-src 'none'; connect-src 'self') so your files never leave local RAM and work completely offline.

  Key capabilities:
  - Velocity-sensitive Ballpoint, Rollerball, 26-degree Fountain Nib, and Felt-Tip wet-ink physics (Archival Royal Blue, Jet Black, Red)
  - Local 2D Summed-Area Table adaptive filter to extract real pen signatures from smartphone paper photos with uneven desk shadows removed in <25ms
  - Realistic Print & Scan export presets: 240 DPI Office Color Scanner, 225 DPI Home Flatbed, and 300 DPI B&W Copier/Fax (compliant with IRS Form 5472 & SS-4 300 DPI fax rules)
  - Native PDF AcroForm editing, field locking, multi-party role detection, and 1-click "Stamp Initials on All Pages"
  - Pricing: $0 forever for unlimited-page Clean Vector PDF signing (no watermarks, no signup); one-time license for Pro scan/photo tools (currently free during Early Access).
  ```
- **Alternative To (Competitors to tag on AlternativeTo & SaaSHub)**:
  `LookScanned`, `Smallpdf`, `DocuSign`, `Adobe Acrobat Sign`, `SimplePDF`, `BentoPDF`, `iLovePDF`
- **Categories / Tags**:
  `PDF Editor`, `Electronic Signature`, `Privacy`, `Local-First`, `Offline`, `Document Scanner`, `Tax Tools`
- **Pricing Model**:
  `Freemium` / `One-time payment` (`Free unlimited vector signing; $4.99 7-Day Pass / $14.99 Lifetime Pro — zero subscriptions`)
- **Logo / Social Image**:
  - Icon SVG: `https://snaptool.ggff.net/icon.svg`
  - 1200×630 Preview Card: `https://snaptool.ggff.net/og-card.png`

---

## 3. Ready-to-Post `Show HN` Submission

- **Title**:
  `Show HN: InkSign – Zero-upload wet-ink PDF signer and 300 DPI scanner in browser`
- **URL**:
  `https://snaptool.ggff.net/`
- **First Comment (post immediately after submitting)**:
  ```text
  Hi HN,

  I built InkSign because two recurring paperwork annoyances kept colliding:

  1. Filling tax forms (like IRS Form W-9, W-8BEN, or foreign-owned LLC Form 5472) on "free PDF editor" sites meant uploading raw SSNs/EINs to someone else's cloud bucket, only to hit a $15/mo paywall at download.
  2. Stubborn banks, landlords, and fax gateways still reject typed cursive fonts and demand a document that looks wet-signed and scanned (or 300 DPI monochrome for IRS faxing).

  How it works technically (100% client-side, vanilla JS + pdf.js + pdf-lib):
  - Network lock: The page ships with `Content-Security-Policy: default-src 'none'; connect-src 'self'`, so the browser engine itself blocks any outbound file upload. Once loaded, you can turn off Wi-Fi and sign offline.
  - Paper-photo shadow removal: Instead of calling a cloud background-removal model, `photo-matting.js` computes a 2D Summed-Area Table (integral image) over luminance to strip uneven phone/desk shadows in <25ms locally, then re-pigments strokes to archival blue (#0D36A1).
  - Parametric nibs & scan optics: Pointer velocity/pressure samples compile to lossless cubic Bezier paths for $0 vector export, or rasterize through 240 DPI color / 300 DPI B&W fax presets with subtle feeder skew (±0.3 deg) and paper grain.

  No signup is required, unlimited clean vector signing is free forever, and Pro scan/photo tools are unlocked free in Early Access while I gather feedback. Would love any thoughts on edge-case AcroForm PDFs or rendering quirks!
  ```

---

## 4. Ready-to-Post `Dev.to` / `Hashnode` Engineering Article (Contextual Deep Links)

- **Title**:
  `Building a Zero-Upload Wet-Ink PDF Signer & 2D Shadow Remover in Vanilla JS (Strict CSP)`
- **Tags**: `javascript`, `webdev`, `privacy`, `opensource`
- **Body**:
  ```markdown
  Every tax season or apartment move, millions of people Google *"fill and sign PDF free"* and upload documents containing their 9-digit SSN, EIN, passport number, or confidential NDA terms to a random cloud wrapper.

  Worse, many traditional institutions—banks, conveyancers, and tax fax gateways—still reject neat digital cursive fonts and ask you to *"print, sign in blue pen, and scan it back."*

  To solve both without running a single backend upload server, I built **[InkSign](https://snaptool.ggff.net/)**: a 100% client-side wet-ink PDF signing and scanner-optics studio. Here are the three most interesting browser engineering problems behind it.

  ## 1. Enforcing "Zero Uploads" at the Browser Kernel Level (CSP)

  Promising privacy in marketing copy isn't enough when users are filling out an [IRS Form W-9 locally](https://snaptool.ggff.net/sign-w9-pdf-locally/) or preparing a [300 DPI fax-ready IRS Form 5472](https://snaptool.ggff.net/sign-form-5472-fax-ready-pdf/).

  InkSign locks its HTML document with a strict Content Security Policy:

  ```html
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; img-src 'self' blob: data:; style-src 'self'; base-uri 'none'; form-action 'none'">
  ```

  Even if a third-party snippet tried to `fetch()` or `XMLHttpRequest` bytes to an external origin, the browser blocks it immediately. Everything runs in local RAM and works in Airplane Mode.

  ## 2. Stripping Phone Shadows in <25ms with a 2D Summed-Area Table

  Trackpad signatures rarely look like your real handwriting. Signing once on scrap white paper and snapping a smartphone photo looks authentic—except room lighting casts a diagonal gray shadow across the paper.

  A naive global brightness threshold either leaves a dark gray corner blotch or erases faint ballpoint loops. In our [photo signature extractor](https://snaptool.ggff.net/extract-signature-from-photo/), we compute a **2D Summed-Area Table (Integral Image)** in a single pass, allowing `O(1)` local window mean luminance lookups around every pixel:

  - Local paper background gradients cancel out cleanly;
  - Fine pen pressure variations survive intact;
  - Extracted alpha masks can be re-pigmented to [Archival Royal Blue (`#0D36A1`)](https://snaptool.ggff.net/blue-ink-signature-pdf/) in one click.

  ## 3. Simulating Physical Flatbed & 300 DPI Fax Optics on Canvas

  Rather than bouncing between one tool to sign and another [LookScanned alternative](https://snaptool.ggff.net/lookscanned-alternative-with-wet-signature/) to add paper grain, InkSign fuses vector handwriting and flattened AcroForm fields directly into physical scan presets:

  - **240 DPI Office Color Scanner**: Warm paper stock (`rgb(252, 251, 248)`), `±0.30°` feeder skew, subtle sensor noise;
  - **300 DPI B&W Copier / Fax**: Tuned specifically for monochrome fax gateways so blue ink doesn't dither into broken dots.

  If you want to test it on a multi-page contract or built-in 2-page NDA / Form W-9 sample (no account required), try it live at **[snaptool.ggff.net](https://snaptool.ggff.net/)**. Feedback on tricky AcroForm PDFs is very welcome!
  ```
