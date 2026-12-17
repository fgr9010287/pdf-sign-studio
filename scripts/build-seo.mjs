#!/usr/bin/env node
// Static Programmatic SEO + GEO (llms.txt / llms-full.txt / sitemap.xml / AI-explicit robots.txt / IndexNow) Builder
// Generates 10 high-intent landing directories + Homepage entity JSON-LD ("What is InkSign?" Q1) with idempotent meta blocks.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_CONFIG } from '../src/site-config.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export const AI_CRAWLERS = [
  'Googlebot',
  'Google-Extended',
  'Bingbot',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Claude-Web',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Applebot',
  'Applebot-Extended',
  'DuckDuckBot',
  'Bytespider',
  'CCBot',
  'Meta-ExternalAgent',
  'YouBot',
];

export const HOME_FAQS = [
  [
    'What is InkSign?',
    'InkSign is a 100% client-side, zero-upload browser PDF signer and realistic scanner-look studio. It lets individuals, freelancers, tenants, and small businesses hand-sign PDFs in velocity-sensitive wet ink, extract real ballpoint signatures from phone photos with shadow removal, stamp initials across all pages, and export either crisp vector PDFs or 240 DPI printed-and-scanned PDFs locally on their device with no account and zero monthly subscriptions.',
  ],
  [
    'Are my tax forms (IRS Form W-9), NDAs, or leases uploaded to any server?',
    "Never. InkSign enforces a strict browser Content-Security-Policy (default-src 'none'; connect-src 'self') so outbound file uploads are blocked by the browser engine itself. Every byte stays in local device RAM and works completely offline.",
  ],
  [
    'How do I sign a PDF and make it look printed and scanned without a printer?',
    'Open your PDF in InkSign, handwrite your signature (or extract a photo of your real pen signature on white paper), switch Export Mode to Realistic Print & Scan (240 DPI Office Color, Home Flatbed, or B&W Copier), and download directly.',
  ],
  [
    'Is InkSign free to use?',
    'Yes. Unlimited-page Clean Vector PDF signing is $0 forever with zero watermarks and no signup. Pro tools (240 DPI Print & Scan optics, paper-photo ink extraction, and one-click all-page initials) are free during Early Access and priced as a one-time $4.99 7-Day Pass or $14.99 Lifetime License — never a recurring subscription.',
  ],
];

export const SEO_PAGES = [
  {
    slug: 'wet-signature-pdf',
    linkLabel: 'Wet-Ink Signature Without a Printer',
    eyebrow: 'Beat the Wet-Signature Trap · Zero Printer Needed',
    title: 'Wet Signature PDF Online (No Printer, Local) · InkSign',
    description: 'Create an authentic wet-ink signature on any PDF without a printer. Extract your real pen signature from scrap paper and export at 240 DPI locally.',
    h1: 'Add a Realistic Wet-Ink Signature to Any PDF — Without a Printer',
    sub: 'Bank, law firm, or compliance team rejected a typed digital font? Snap a photo of your real ballpoint signature on scrap paper, stamp it locally, and export at 240 DPI ($0 free vector · zero uploads).',
    why: 'Direct Answer: When banks, mortgage underwriters, or administrative offices demand a "wet-ink signature" and reject typed computer fonts, you can sign once with a real pen on blank white paper, extract the ink strokes locally in InkSign with 2D shadow removal, and export a 240 DPI rasterized scan PDF without owning a printer. Under the U.S. ESIGN Act (15 U.S.C. § 7001), UETA, and EU eIDAS, standard commercial agreements accept digitized handwritten signatures unless a specific statute mandates physical notarization or in-person deed witnessing.',
    comparisonTable: {
      heading: 'Typed E-Signature Fonts vs. Wet-Ink Paper Photo + 240 DPI Scan',
      headers: ['Verification Signal', 'Typed Cursive Font Overlay', 'Cropped Phone Photo Box', 'InkSign Wet-Ink + 240 DPI Scan'],
      rows: [
        ['Stroke Pressure & Taper', 'Uniform synthetic glyph curves', 'Real pen strokes', 'Real pen strokes or velocity-sensitive nib physics'],
        ['Paper Shadow & Background', 'Transparent digital layer', 'Leaves ugly gray rectangle over form lines', '2D Summed-Area Table strips shadows cleanly'],
        ['PDF Layer Structure', 'Selectable floating annotation', 'Floating pasted JPEG box', 'Fused into full-page 240–300 DPI paper grain'],
        ['Server Upload Exposure', 'Often uploaded to cloud e-sign vendor', 'Manual desktop editing', '0 uploads (strict browser CSP connect-src self)'],
      ],
    },
    faqs: [
      ['Why do banks reject standard e-signatures?', 'Compliance reviewers look for natural pen pressure variations, blue/black ink pigment, and scanner rasterization rather than selectable digital text overlays.'],
      ['Do I need a printer or scanner?', 'No. Sign once with a real pen on any blank scrap of white paper, snap a photo with your phone, and InkSign isolates the wet ink locally.'],
      ['Are my documents uploaded to a server?', "Never. InkSign enforces a strict browser Content-Security-Policy (connect-src 'self') so every byte stays in your device RAM."],
    ],
  },
  {
    slug: 'sign-and-make-pdf-look-scanned',
    linkLabel: 'Sign & Make PDF Look Scanned',
    eyebrow: 'Sign + 240/300 DPI Flatbed Scanner Optics in One Step',
    title: 'Sign PDF & Make It Look Printed and Scanned · InkSign',
    description: 'Hand-sign any PDF and convert it into a realistic 240 DPI printed-and-scanned document with paper grain, subtle skew, and B&W or color scanner presets.',
    h1: 'Sign Your PDF & Make It Look Printed and Scanned',
    sub: 'Combine real ballpoint handwriting with authentic office-scanner paper grain, subtle feed skew (±0.3°), and full 240–300 DPI rasterization — 100% offline in your browser.',
    why: 'Direct Answer: InkSign lets you fill PDF fields, hand-sign in realistic blue or black wet ink, and convert the finished document into a non-selectable 240–300 DPI printed-and-scanned PDF in one local browser workflow. Unlike standalone scan-filter websites that require signing in another app first, InkSign renders handwriting strokes directly onto the page canvas before applying physical feeder skew, warm paper luminance, vignette falloff, and JPEG/monochrome scanner optics.',
    comparisonTable: {
      heading: 'InkSign Physical Scanner & Fax Presets Technical Specifications',
      headers: ['Scanner Preset', 'Output Resolution', 'Feed Skew & Paper Tone', 'Best Administrative Use Case'],
      rows: [
        ['Office Color Scanner', '240 DPI RGB', '±0.30° skew · Crisp warm white (252,251,248)', 'Blue-ink contracts, W-9 / W-8BEN & corporate HR forms'],
        ['Home Flatbed Scan', '225 DPI RGB', '±0.48° skew · Warm stock + subtle lid vignette', 'Residential leases, school forms & personal letters'],
        ['B&W Copier / Fax', '300 DPI Monochrome', '±0.36° skew · High-contrast 1.34x fax curve', 'IRS Form 5472 / SS-4 faxing & bank photocopies'],
        ['Clean Vector PDF ($0)', 'Lossless Bezier Vector', '0° skew · Preserves selectable text layer', 'Everyday NDAs, invoices & digital record keeping'],
      ],
    },
    faqs: [
      ['Can someone select or lift my signature from Scanned Mode?', 'No. Realistic Print & Scan Mode rasterizes the entire page at 225–300 DPI so ink strokes fuse directly with form lines and paper grain.'],
      ['Can I preview the scanned look before exporting?', 'Yes. Click "Preview Scanned Page" in the Export panel to inspect Office Color, Home Flatbed, and 300 DPI B&W Copier presets live on your own document.'],
      ['Does it work offline?', 'Yes. Once loaded, you can disconnect Wi-Fi and generate scanned PDFs completely offline.'],
    ],
  },
  {
    slug: 'sign-w9-pdf-locally',
    linkLabel: 'Fill & Sign Form W-9 Locally',
    eyebrow: 'Keep Your SSN & EIN Off Third-Party Clouds',
    title: 'Fill & Sign IRS Form W-9 Locally (Zero Upload) · InkSign',
    description: 'Fill out and wet-sign IRS Form W-9 100% locally in your browser without uploading your Social Security Number (SSN) or EIN to third-party cloud servers.',
    h1: 'Fill & Wet-Sign IRS Form W-9 Locally — Zero SSN Upload',
    sub: 'Fill IRS Form W-9 boxes, Part I SSN/EIN digits, and Part II wet-ink certification 100% locally in browser RAM ($0 free vector · zero server uploads).',
    why: 'Direct Answer: You can fill, flatten, and wet-sign IRS Form W-9 (Request for Taxpayer Identification Number and Certification) completely offline in InkSign without uploading your 9-digit Social Security Number (SSN) or Employer Identification Number (EIN) to any server. Under IRS Form W-9 requester instructions, accounts-payable teams often require a handwritten signature on Part II; InkSign locks all AcroForm fields against tampering and exports either a crisp vector PDF ($0) or a 240 DPI Archival Blue color scan.',
    comparisonTable: {
      heading: 'IRS Form W-9 Privacy & Tamper-Protection Comparison',
      headers: ['Security Dimension', 'Cloud "Free PDF Editor" Websites', 'OS Built-In Viewer (Unflattened)', 'InkSign Local Studio'],
      rows: [
        ['9-Digit SSN / EIN Transmission', 'Uploaded over HTTPS to remote servers', 'Stays local on desktop', 'Stays in browser RAM (CSP blocks uploads)'],
        ['AcroForm Field Locking', 'Varies (often leaves TIN editable)', 'Fields often remain editable after save', '1-click "Lock interactive form fields" flattening'],
        ['Part II Wet-Signature Look', 'Typed cursive font (often flagged by AP)', 'Trackpad scribble or webcam crop', 'Velocity pen physics or shadow-free paper photo'],
        ['Cost for Single W-9', 'Free trial trap or $12–$20/mo', 'Free (desktop only)', '$0 Clean Vector / pay-once Pro scan'],
      ],
    },
    faqs: [
      ['How can I verify my SSN is not uploaded?', 'Click the "Zero Uploads (Verify)" badge in the hero or open browser DevTools (F12 → Network) while signing — you will see zero outbound requests.'],
      ['Does InkSign lock the W-9 fields after signing?', 'Yes. Keep "Lock interactive form fields" checked when exporting so recipients cannot alter your TIN or tax classification.'],
      ['Does the IRS accept handwritten signatures on Form W-9?', "Yes, and vendors requesting a 'wet-signed W-9' readily accept InkSign's Archival Blue ink + Office Scanner export."],
    ],
  },
  {
    slug: 'sign-nda-pdf-offline',
    linkLabel: 'Sign NDA Offline in Browser',
    eyebrow: 'Confidential Agreements Stay Confidential',
    title: 'Sign NDA PDF Offline in Browser (Zero Upload) · InkSign',
    description: 'Execute Non-Disclosure Agreements (NDAs) 100% locally in your browser. Auto-match Disclosing or Receiving Party fields, initial all pages, and export.',
    h1: 'Sign Confidential NDAs 100% Offline in Your Browser',
    sub: 'Execute mutual or one-way Non-Disclosure Agreements 100% locally in browser RAM with multi-party role detection and 1-click page initials ($0 free vector).',
    why: 'Direct Answer: Uploading an unexecuted Non-Disclosure Agreement (NDA), M&A term sheet, or IP assignment to a third-party cloud PDF site exposes confidential counterparty identities and deal terms to external servers before signing. InkSign executes entirely offline inside a Content-Security-Policy sandbox, automatically distinguishes Disclosing Party vs. Receiving Party signature blocks so you never sign on the wrong line, and stamps footer initials across all pages in one click.',
    comparisonTable: {
      heading: 'Confidential NDA Signing Workflow & Security Checklist',
      headers: ['NDA Execution Step', 'Common Cloud E-Sign Friction', 'How InkSign Executes Offline'],
      rows: [
        ['Pre-Signature Confidentiality', 'Document stored in third-party cloud bucket', 'Processed strictly in local device RAM (works in Airplane Mode)'],
        ['Two-Party Signature Blocks', 'Easy to misplace signature on counterparty line', 'Auto-detects Disclosing vs. Receiving Party role prompts'],
        ['Page-Footer Initials', 'Manual drag-and-drop across 8–15 pages', '1-click "Stamp Initials on All Pages" with per-page adjustment'],
        ['Audit Trail vs. Clean Ink', 'Stamps vendor UUID frame over signature', 'Clean lossless vector Bezier ink ($0) or 240 DPI scan'],
      ],
    },
    faqs: [
      ['What if the NDA has signature blocks for two parties?', 'InkSign detects multi-party roles (e.g., Disclosing Party vs. Receiving Party, Client vs. Contractor) and asks which party you are so it only places boxes on your lines.'],
      ['Can I initial every page of a multi-page NDA at once?', 'Yes. Select "+ Initials", write your initials once, and click "Stamp Initials on All Pages".'],
      ['Is an account required?', 'Zero accounts, zero email signups, and zero cloud retention.'],
    ],
  },
  {
    slug: 'extract-signature-from-photo',
    linkLabel: 'Extract Signature from Paper Photo',
    eyebrow: '2D Integral-Image Shadow Removal · Zero Uploads',
    title: 'Extract Signature from Photo (No Shadows) · InkSign',
    description: 'Snap a phone photo of your real signature on white paper, strip uneven desk shadows locally in your browser, recolor to blue ink, and stamp any PDF.',
    h1: 'Extract Your Real Handwritten Signature from a Phone Photo',
    sub: 'Sign once on scrap white paper, snap a phone photo, strip uneven desk shadows locally in milliseconds, recolor to Archival Blue, and stamp any PDF.',
    why: 'Direct Answer: InkSign extracts transparent, razor-sharp handwritten ink from an ordinary smartphone photo on white paper using a local 2D Summed-Area Table (integral image) adaptive luminance filter — zero cloud AI upload required. Unlike naive brightness threshold tools that turn phone shadows into dark gray blotches, our local adaptive filter measures paper brightness around every pixel in O(1) time, lets you fine-tune stroke thickness live, and re-pigments black pen ink into Archival Royal Blue (#0D36A1) in one click.',
    comparisonTable: {
      heading: 'Signature Photo Extraction: 2D Integral Filter vs. Basic Thresholding',
      headers: ['Image Condition', 'Manual Crop / Basic Brightness Slider', 'Cloud Background-Removal Apps', 'InkSign 2D Summed-Area Filter'],
      rows: [
        ['Uneven Desk / Phone Shadow', 'Leaves dark gray shadow corner or erases ink', 'Clean, but uploads biometric signature', 'Strips uneven shadow gradients 100% locally'],
        ['Faint Ballpoint Pen Strokes', 'Breaks thin loops into dotted fragments', 'Often over-smooths natural pen grit', 'Live Ink Weight slider (-14 to +20) preserves loops'],
        ['Black Pen -> Blue Ink Conversion', 'Not supported without Photoshop', 'Rarely preserves ink alpha falloff', '1-click re-pigment to Archival Blue or Jet Black'],
        ['Processing Latency & Privacy', 'Slow manual editing', '3–8s server round-trip + cloud storage', '<25 ms in local browser RAM (0 network calls)'],
      ],
    },
    faqs: [
      ['What if my room lighting cast a shadow across the paper?', 'Our local adaptive integral-image filter calculates local paper brightness around every stroke, cleanly stripping uneven shadows without uploading your photo.'],
      ['Can I turn a black pen photo into blue wet ink?', 'Yes! Once extracted, click the Archival Blue color swatch to re-pigment your real handwriting instantly.'],
      ['Can I preview the extracted signature for free?', 'Yes — import, adjust the Ink Weight slider, and position your photo signature on your PDF locally before exporting.'],
    ],
  },
  {
    slug: 'initial-every-page-pdf',
    linkLabel: 'Initial Every Page of a PDF',
    eyebrow: 'Sign 20-Page Contracts in 10 Seconds',
    title: 'Add Initials to Every Page of a PDF in 1 Click · InkSign',
    description: 'Stop dragging initials onto 25 pages one by one. Handwrite your initials once and stamp them across every page of a lease, NDA, or contract locally.',
    h1: 'Stamp Your Handwritten Initials on Every Page of a PDF in One Click',
    sub: 'Write or extract your handwritten initials once and batch-stamp them across every page of a 20-page lease, disclosure, or contract locally in 10 seconds.',
    why: 'Direct Answer: Instead of manually copying, pasting, and resizing an initials image across 20–40 contract pages, InkSign lets you draw your handwritten initials once and click "Stamp Initials on All Pages" to place aligned footer initials across the entire PDF instantaneously. InkSign automatically snaps onto detected "Initials: ____" prompt lines on each page (or mirrors your exact bottom-corner coordinates) while keeping every individual page box movable or removable.',
    comparisonTable: {
      heading: '25-Page Contract Initialing Benchmark: Manual Viewers vs. InkSign',
      headers: ['Workflow Metric', 'macOS Preview / Basic PDF Viewer', 'Enterprise Cloud E-Sign Envelope', 'InkSign Local Batch Initials'],
      rows: [
        ['Time to Initial 25 Pages', '4–6 minutes (25 manual paste & drag actions)', '2–3 minutes (account login + field tagging)', '~10 seconds (draw once -> 1-click batch apply)'],
        ['Footer Coordinate Alignment', 'Inconsistent manual eye-balling', 'Requires manual field placement per page', 'Auto-snaps to "Initials" lines or exact footer XY'],
        ['Skip Specific Page (e.g. Cover)', 'Manual', 'Manual tag deletion', 'Click "x" on any single page to exclude instantly'],
        ['Cloud Upload & Account Signup', 'Local desktop only', 'Mandatory account + cloud upload', '0 accounts, 0 uploads (works on desktop & mobile)'],
      ],
    },
    faqs: [
      ['What if the last page already has my full signature?', "Every page's initial box stays individually draggable and deletable — click the '×' on any single page where you don't want initials."],
      ['Can I save my initials for future contracts?', 'Yes. Click "Save" while in Initials mode to store them in your browser local vault.'],
      ['Are multi-page PDFs free for standard signing?', 'Clean vector PDF export has no page limit. One-click batch "Stamp on All Pages", photo extraction, and Scanned Mode are included in Early Access / Pro.'],
    ],
  },
  {
    slug: 'sign-lease-agreement-pdf',
    linkLabel: 'Sign Rental Lease PDF',
    eyebrow: 'Built for Tenants & Independent Landlords',
    title: 'Sign & Initial Rental Lease PDF Locally · InkSign',
    description: 'Sign residential or commercial lease PDFs without a printer. Auto-detect Tenant vs. Landlord lines, initial every page, and export scanned PDFs locally.',
    h1: 'Sign & Initial Your Rental Lease PDF — Private & Printer-Free',
    sub: 'Finish a 15-page rental lease ("print, initial each page, sign, and scan back") in 60 seconds locally in your browser ($0 free vector · 240 DPI flatbed scan).',
    why: 'Direct Answer: When a landlord or property manager emails a 15-page PDF lease asking you to "print, initial every page, sign in blue ink, and scan back," InkSign finishes the entire packet in 60 seconds without a printer or copy-shop visit. Because lease packets often include driver license numbers, employer income disclosures, and bank details, InkSign processes everything offline in browser RAM, supports two roommates signing on one device (+ 2nd Sig), and snaps cleanly onto skewed scanned-image signature lines.',
    comparisonTable: {
      heading: 'Rental Lease PDF Signing Scenarios & InkSign Solutions',
      headers: ['Lease Packet Challenge', 'Why Standard Viewers Struggle', 'How InkSign Handles It Locally'],
      rows: [
        ['Flat Scanned Image PDF (No Text Layer)', 'Cannot auto-detect signature fields', 'Click any horizontal line -> auto-detects angle & snaps ink'],
        ['Initials Required on All 15 Pages', 'Tedious manual placement page by page', '1-click "Stamp Initials on All Pages" footer alignment'],
        ['Two Co-Tenants / Roommates Signing', 'Overwrites saved single signature', 'Click "+ 2nd Sig" to sign separately for Tenant 1 & Tenant 2'],
        ['"Must Look Printed & Scanned" Rule', 'Outputs obvious digital overlay layer', '240 DPI Home Flatbed or Office Color Scanner export'],
      ],
    },
    faqs: [
      ['My landlord sent a scanned image PDF with no selectable text. Will it work?', 'Yes. On scanned image PDFs, click any horizontal signature line and InkSign automatically detects the line angle and snaps your signature onto it.'],
      ['Can two roommates sign on the same device?', 'Yes! Click "+ 2nd Sig" in the signature panel to create separate handwritten signatures for Co-Tenant 1 and Co-Tenant 2.'],
      ['How much does Pro cost if I only sign one lease a year?', 'Free during Early Access, and $4.99 one-time for a 7-Day Pass thereafter — cheaper than printing 15 pages at a copy shop, with zero recurring charges.'],
    ],
  },
  {
    slug: 'docusign-alternative-single-document',
    linkLabel: 'No-Subscription DocuSign Alternative',
    eyebrow: 'Zero Accounts · Zero Envelopes · Zero Monthly Fees',
    title: 'No-Subscription DocuSign Alternative for PDFs · InkSign',
    description: 'Need to sign a PDF someone emailed you without paying $15–$25/mo for DocuSign? Sign unlimited vector PDFs free in your browser with zero account signup.',
    h1: 'Just Need to Sign a PDF Someone Sent You? Skip the Monthly Subscription.',
    sub: 'Self-sign any emailed PDF attachment instantly with zero account signup, zero monthly envelope limits, and $0 unlimited Clean Vector PDF exports.',
    why: 'Direct Answer: If you simply need to sign and return a PDF attachment someone emailed you, InkSign is a zero-account, zero-subscription local studio ($0 unlimited vector signing; $4.99–$14.99 pay-once Pro scan optics) built specifically for fast self-signing. Enterprise envelope suites like DocuSign ($15–$45/month) excel when corporate sales teams need multi-party email routing and cloud audit logs, whereas InkSign eliminates login friction, cloud document uploads, and recurring billing when the PDF is already in your inbox.',
    comparisonTable: {
      heading: 'When to Choose InkSign vs. Enterprise Cloud Envelope Platforms',
      headers: ['Workflow Need', 'InkSign (Local Self-Sign Studio)', 'DocuSign Personal / Standard'],
      rows: [
        ['Primary Use Case', 'Sign & return a PDF already in your inbox', 'Send multi-party email signing requests & track opens'],
        ['Account & Login Required', 'None — drop PDF and sign in 3 seconds', 'Mandatory account creation & email verification'],
        ['Document Privacy', '100% local browser RAM (0 server uploads)', 'Uploaded & stored on vendor cloud servers'],
        ['Signature Appearance', 'Natural pen physics / paper photo + 240 DPI scan', 'Standard font stamp with "DocuSigned by..." UUID frame'],
        ['Monthly / Annual Cost', '$0 forever (Vector) · $4.99–$14.99 pay once (Pro)', '~$15–$25/mo ($120–$300/yr recurring, 5-envelope cap on Personal)'],
      ],
    },
    faqs: [
      ['Is Clean Vector PDF signing genuinely free?', 'Yes. Handwrite your signature, dates, checkmarks, and text on unlimited pages and download a crisp vector PDF for $0 with no watermarks.'],
      ['When would I ever pay for InkSign Pro?', 'Only if you need 240–300 DPI Print & Scan optics, paper-photo signature extraction, or one-click batch initials — available free in Early Access or as a pay-once unlock.'],
      ['Does InkSign add an ugly audit stamp ID over my signature?', 'Never. Your signature looks like clean, authentic pen ink on paper.'],
    ],
  },
  {
    slug: 'smallpdf-esign-alternative-offline',
    linkLabel: 'Offline Smallpdf eSign Alternative',
    eyebrow: 'No Daily Task Caps · No Surprise Paywalls · 100% Local',
    title: 'Private Offline Smallpdf eSign Alternative · InkSign',
    description: 'Tired of uploading private PDFs to cloud wrappers only to hit a $15/mo paywall? Sign PDFs locally in your browser with realistic ballpoint & fountain ink.',
    h1: 'A Faster, 100% Local Alternative to Cloud PDF Signers',
    sub: 'Sign unlimited vector PDFs locally in your browser with zero file-upload wait times, zero daily free-task lockouts, and zero $15/month subscriptions.',
    why: 'Direct Answer: Cloud freemium PDF suites upload your files to remote processing servers, throttle free users to 1–2 daily tasks, and charge $12–$15/month recurring subscriptions. Because InkSign executes 100% of PDF parsing, Bezier ink rendering, and AcroForm flattening locally on your own device CPU/GPU inside a locked CSP sandbox, unlimited Clean Vector PDF signing costs $0 forever with zero watermarks and instant offline speed even on 50 MB PDFs.',
    comparisonTable: {
      heading: 'Local Browser Execution (InkSign) vs. Cloud Freemium PDF Suites',
      headers: ['Dimension', 'InkSign Local Studio', 'Typical Cloud Freemium PDF Signer'],
      rows: [
        ['File Upload & Server Retention', '0 bytes uploaded (strict CSP connect-src self)', 'Full PDF uploaded to remote cloud workers'],
        ['Free Daily Document Limit', 'Unlimited Clean Vector PDFs ($0 forever)', 'Typically capped at 1–2 free tasks per day'],
        ['Works Without Internet (Airplane Mode)', 'Yes — PWA Service Worker caches entire engine', 'No — requires active server upload & download'],
        ['Realistic Wet-Ink & Scanner Simulation', '4 pen nib physics + 2D photo extract + 240/300 DPI scan', 'Basic uniform stroke + digital vector export only'],
        ['Billing Structure', 'No subscription ($4.99 7-Day or $14.99 Lifetime)', '~$12–$15/month auto-renewing subscription'],
      ],
    },
    faqs: [
      ['Does InkSign work on iPad, iPhone, and Android tablets?', 'Yes. InkSign supports Apple Pencil, stylus pressure, finger touch, and native mobile Share Sheet export.'],
      ['What file formats can I sign?', 'Standard PDFs (.pdf) up to 100 MB as well as JPG, PNG, WebP, and iPhone HEIC document photos.'],
      ['Are there watermarks on free exports?', 'Zero watermarks, ever.'],
    ],
  },
  {
    slug: 'blue-ink-signature-pdf',
    linkLabel: 'Sign PDF in Realistic Blue Ink',
    eyebrow: 'Archival Royal Blue · Ballpoint, Rollerball & Fountain Physics',
    title: 'Sign PDF in Realistic Blue Ink (Local Studio) · InkSign',
    description: 'Add an authentic Archival Blue wet-ink signature to any PDF. Choose parametric Ballpoint, Rollerball, or 26°-nib Fountain pen physics in your browser.',
    h1: 'Sign PDFs in Authentic Archival Blue Pen Ink',
    sub: 'Add velocity-sensitive Archival Royal Blue (#0D36A1) ballpoint, rollerball, or 26°-nib fountain pen ink to any PDF locally ($0 free vector · 240 DPI color scan).',
    why: 'Direct Answer: Legal, banking, and real-estate reviewers favor blue-ink signatures because rich blue pigment visually distinguishes an executed original from a black-and-white photocopy. Instead of drawing dead-flat uniform lines, InkSign records pointer velocity and stylus pressure at high frequency to render parametric Ballpoint, Gel Rollerball, 26°-angled Fountain Nib, or Felt-Tip strokes in true Archival Royal Blue (#0D36A1), exportable as lossless cubic Bezier curves or 240 DPI color scans.',
    comparisonTable: {
      heading: 'InkSign Parametric Pen Physics & Pigment Reference',
      headers: ['Pen Model', 'Stroke Dynamics & Taper Geometry', 'Available Pigments', 'Ideal Document Style'],
      rows: [
        ['Ballpoint Pen', 'Crisp medium weight, subtle high-speed thinning', 'Archival Blue (#0D36A1), Jet Black, Red', 'Tax forms (W-9, W-8BEN), bank forms & checks'],
        ['Gel Rollerball', 'Smooth rich flow, medium velocity modulation', 'Archival Blue, Jet Black, Executive Red', 'Modern NDAs, commercial contracts & leases'],
        ['26° Fountain Nib', 'Directional calligraphic thick/thin nib angle', 'Archival Blue, Jet Black, Executive Red', 'Executive letters, deeds, certificates & diplomas'],
        ['Fine Felt-Tip', 'Bold uniform marker presence with soft entry/exit', 'Archival Blue, Jet Black, Executive Red', 'Scanned image PDFs & bold page-footer initials'],
      ],
    },
    faqs: [
      ['Can I switch pen styles or ink colors after signing?', 'Yes! InkSign stores raw pointer velocity and pressure samples separately from brush geometry — click Ballpoint, Rollerball, or Fountain anytime to restyle instantly.'],
      ['Does Office Color Scanner mode preserve blue ink?', 'Yes. Both Office Color Scanner and Home Flatbed presets preserve rich Archival Blue ink against warm scanned paper texture.'],
      ['Can I also sign in black ink?', 'Yes — switch between Archival Blue, Jet Black, and Executive Red in one click.'],
    ],
  },
  {
    slug: 'sign-form-5472-fax-ready-pdf',
    linkLabel: 'Sign & Fax IRS Form 5472 PDF',
    eyebrow: 'Foreign-Owned U.S. LLC Compliance · 300 DPI IRS Fax Ready',
    title: 'Wet-Sign IRS Form 5472 & 1120 Fax PDF Locally · InkSign',
    description: 'Wet-sign IRS Form 5472 and pro-forma Form 1120 locally in your browser and export a 300 DPI B&W fax-ready PDF with zero cloud server uploads.',
    h1: 'Wet-Sign IRS Form 5472 & Pro-Forma 1120 — 300 DPI Fax-Ready PDF',
    sub: 'Foreign-owned U.S. Single-Member LLCs face a $25,000 IRS penalty for missed filings and must fax or mail a signed pro-forma Form 1120 + Form 5472. Sign and export a 300 DPI fax PDF 100% locally.',
    why: 'Non-US founders running a U.S. Single-Member LLC (Wyoming, New Mexico, or Delaware Disregarded Entity) must file Form 5472 attached to a pro-forma Form 1120 every year. Because standard consumer e-file portals do not support standalone foreign-owned DE returns, the IRS requires faxing (at 300 DPI or higher to 855-887-7737) or mailing a signed return with "Foreign-owned U.S. DE" written across the top of Form 1120. InkSign lets you stamp that exact top header, add a realistic handwritten signature locally without uploading your EIN or foreign address, and export in 300 DPI B&W Copier / Fax mode.',
    comparisonTable: {
      heading: 'IRS Form 5472 + Pro-Forma 1120 Fax & Signature Checklist',
      headers: ['Filing Step', 'Official IRS Requirement', 'How InkSign Solves It Locally'],
      rows: [
        ['Top Margin Header', 'Write "Foreign-owned U.S. DE" across the top of Form 1120', 'Use "+ Text / SSN" to place the required header cleanly on Page 1'],
        ['Officer Signature', 'Handwritten owner/officer signature & date on Form 1120', 'Draw wet ink or extract a real ballpoint signature from scrap paper'],
        ['Fax DPI & Number', 'Fax at 300 DPI or higher to 855-887-7737 (or mail to Ogden, UT)', 'Export with Realistic Print & Scan -> B&W Copier / Fax (300 DPI IRS Fax)'],
        ['EIN & Tax ID Privacy', 'Contains EIN, FTIN, and capital contribution amounts', 'Strict CSP (connect-src self) prevents any outbound network upload'],
      ],
    },
    faqs: [
      ['Does InkSign meet the IRS 300 DPI fax requirement for Form 5472?', 'Yes. Selecting Realistic Print & Scan -> B&W Copier / Fax renders every page at 300 DPI high-contrast monochrome specifically tuned for online and physical IRS fax transmission.'],
      ['How do I write "Foreign-owned U.S. DE" at the top of pro-forma Form 1120?', 'Open your pro-forma Form 1120 PDF in InkSign, click "+ Text / SSN" in the toolbar, type "Foreign-owned U.S. DE", drag it to the top margin of Page 1, and lock form fields on export.'],
      ['Is my EIN or foreign residential address uploaded anywhere?', 'Never. InkSign runs 100% inside local browser RAM under a kernel-enforced Content-Security-Policy with zero server uploads.'],
    ],
  },
  {
    slug: 'sign-w8ben-pdf-locally',
    linkLabel: 'Fill & Sign Form W-8BEN PDF Locally',
    eyebrow: 'Zero FTIN or Passport Cloud Upload · Built for Global Creators',
    title: 'Fill & Wet-Sign IRS Form W-8BEN PDF Locally · InkSign',
    description: 'Fill and wet-sign IRS Form W-8BEN or W-8BEN-E 100% offline in your browser. Keep your Foreign Tax ID (FTIN) off third-party cloud PDF servers.',
    h1: 'Fill & Wet-Sign IRS Form W-8BEN Locally — Zero FTIN Upload',
    sub: 'Cross-border sellers, SaaS founders, and international affiliates must submit Form W-8BEN to Stripe, banks, or ad networks. Fill and hand-sign yours without uploading your FTIN.',
    why: 'IRS Form W-8BEN (for non-US individuals) and Form W-8BEN-E (for overseas companies) certify foreign tax status to claim treaty withholding rates on US-source payouts. Because banks, brokerages, and affiliate platforms frequently reject typed cursive fonts and request a wet-signed or scanned W-8BEN PDF, international creators often risk uploading their Foreign Tax Identifying Number (FTIN) and home address to cloud PDF wrappers. InkSign fills interactive W-8BEN fields, adds realistic Archival Blue wet ink, locks form fields, and exports locally in RAM.',
    comparisonTable: {
      heading: 'IRS Form W-8BEN vs. W-8BEN-E vs. Form W-9 Reference',
      headers: ['IRS Form', 'Who Files It', 'Sensitive Data Inside', 'Recommended InkSign Mode'],
      rows: [
        ['Form W-8BEN', 'Non-US individuals, creators & affiliates', 'Foreign Tax ID (FTIN), DOB, residential address', 'Archival Blue ink + 240 DPI Office Color Scan'],
        ['Form W-8BEN-E', 'Non-US corporations & international entities', 'Entity FTIN / GIIN, authorized signer block', 'Lock form fields + 240 DPI Office Color Scan'],
        ['Form W-9', 'U.S. citizens, residents & domestic LLCs/Corps', '9-digit SSN or U.S. Employer ID (EIN)', 'Lock form fields + Clean Vector or Office Scan'],
      ],
    },
    faqs: [
      ['Why did my bank or broker reject a typed signature on Form W-8BEN?', 'Many withholding agents require either a verified certification portal or an authentic handwritten signature image. Using InkSign photo-extracted ballpoint ink + 240 DPI Office Color Scanner satisfies wet-signature compliance checks.'],
      ['Can I also fill and sign the 8-page Form W-8BEN-E for my foreign company?', 'Yes. InkSign supports multi-page AcroForm PDFs like Form W-8BEN-E with zero page limits and lets you flatten all checkboxes and treaty fields on export.'],
      ['Can I disconnect Wi-Fi while filling my Foreign Tax ID?', 'Yes. Once the page loads, you can turn off Wi-Fi completely while entering your FTIN, signing, and downloading your W-8BEN PDF.'],
    ],
  },
  {
    slug: 'sign-form-ss4-ein-fax-pdf',
    linkLabel: 'Wet-Sign IRS Form SS-4 EIN Fax PDF',
    eyebrow: 'International LLC EIN Application · 300 DPI Fax Ready',
    title: 'Wet-Sign IRS Form SS-4 PDF for EIN Fax Locally · InkSign',
    description: 'Non-US founders without an SSN cannot apply for an EIN online. Fill, wet-sign, and export a 300 DPI B&W fax-ready Form SS-4 PDF 100% locally.',
    h1: 'Wet-Sign IRS Form SS-4 for EIN Faxing — Zero Upload, 300 DPI',
    sub: 'Applying for a U.S. Employer Identification Number (EIN) without an SSN or ITIN? Fill Line 7b ("Foreign"), wet-sign Form SS-4, and export a crisp 300 DPI fax PDF locally.',
    why: 'The IRS online EIN assistant only accepts responsible parties who hold a U.S. Social Security Number (SSN) or ITIN. International LLC founders must instead complete Form SS-4 (entering "Foreign" on Line 7b), sign the bottom declaration with a handwritten signature, and fax it to the IRS (+1-304-707-9471 from outside the U.S., or 855-641-6935 / 855-215-1627 domestically). InkSign lets you fill, lock, wet-sign, and rasterize Form SS-4 at 300 DPI monochrome so online fax services transmit crisp strokes with zero gray background noise.',
    comparisonTable: {
      heading: 'IRS Form SS-4 EIN Filing Channels & Signature Rules',
      headers: ['Application Channel', 'SSN / ITIN Needed?', 'Official IRS Fax / Portal', 'Signature & PDF Spec'],
      rows: [
        ['IRS Online EIN Portal', 'Yes (mandatory)', 'irs.gov online assistant', 'Digital form (blocked for non-US founders without SSN)'],
        ['International EIN Fax', 'No (write "Foreign" on Line 7b)', '+1-304-707-9471 (outside U.S.)', 'Handwritten wet signature + 300 DPI B&W Fax PDF'],
        ['Domestic U.S. EIN Fax', 'Depends on responsible party', '855-641-6935 / 855-215-1627', 'Handwritten wet signature + 300 DPI B&W Fax PDF'],
      ],
    },
    faqs: [
      ['Why must Form SS-4 have a handwritten signature before faxing?', 'The IRS rejects Form SS-4 fax submissions signed with obvious computer cursive fonts unless accompanied by an approved PIN workflow. Extracting your real pen signature from white paper in InkSign produces genuine handwriting strokes.'],
      ['Why export in B&W Copier / Fax mode instead of color before faxing?', 'Fax gateways convert color pages to 1-bit monochrome on their servers, often turning light blue ink faint or jagged. Pre-exporting at 300 DPI B&W Copier / Fax guarantees sharp, high-contrast black strokes.'],
      ['Does InkSign charge a subscription for a one-off EIN application?', 'Never. Clean vector PDF signing is $0 forever, and Pro 300 DPI Scan/Fax mode is free during Early Access (or a one-time $4.99 7-Day Pass thereafter).'],
    ],
  },
  {
    slug: 'lookscanned-alternative-with-wet-signature',
    linkLabel: 'LookScanned Alternative + Wet-Ink Signer',
    eyebrow: 'Sign + Strip Photo Shadows + 240/300 DPI Scan in One Local Studio',
    title: 'LookScanned Alternative with Wet-Ink PDF Signer · InkSign',
    description: 'Compare InkSign vs LookScanned, Smallpdf, and DocuSign. Hand-sign PDFs, strip signature photo shadows, and export 300 DPI scans offline in one step.',
    h1: 'LookScanned Alternative with Built-In Wet-Ink PDF Signing',
    sub: 'Stop bouncing between one app to sign a PDF and another website to make it look scanned. Fill forms, sign in realistic wet ink, and export 240–300 DPI scans in one zero-upload studio.',
    why: 'Single-purpose scan filters like LookScanned add a scanner texture to an already-finished PDF, leaving you to find a separate editor to fill form boxes, remove phone shadows from a handwritten signature on paper, or stamp initials across 20 contract pages. Meanwhile, cloud suites like Smallpdf and DocuSign upload your private files to remote servers and push $15–$25/month subscriptions. InkSign unifies local AcroForm filling, velocity-sensitive pen physics, 2D photo shadow removal, 1-click all-page initials, and 240–300 DPI scanner/fax optics inside a locked CSP offline sandbox.',
    comparisonTable: {
      heading: 'Feature Comparison: InkSign vs. LookScanned vs. Smallpdf vs. DocuSign',
      headers: ['Capability', 'InkSign', 'LookScanned', 'Smallpdf eSign', 'DocuSign Personal'],
      rows: [
        ['100% Local Browser Processing', 'Yes (strict CSP connect-src self)', 'Yes (browser-based)', 'No (cloud upload)', 'No (cloud upload)'],
        ['Built-In Wet-Ink Signing & Form Fill', 'Yes (pen physics + AcroForm)', 'No (scan filter only)', 'Basic ink & text', 'Envelope fields (5/mo cap)'],
        ['Phone Photo Signature Shadow Removal', 'Yes (local 2D integral filter)', 'No', 'Paid cloud feature', 'No'],
        ['Scanner & 300 DPI IRS Fax Presets', 'Color 240 DPI + B&W 300 DPI Fax', 'Monochrome / color scan', 'No scan simulation', 'No (stamps digital audit ID)'],
        ['1-Click Initials Across All Pages', 'Yes (auto footer alignment)', 'No', 'Manual page-by-page', 'Template setup required'],
        ['Pricing Model', '$0 Vector / $4.99–$14.99 once', 'Free scan-only utility', '~$12–$15 / month', '~$15–$25 / month'],
      ],
    },
    faqs: [
      ['How is InkSign different from LookScanned?', 'LookScanned focuses strictly on applying a scan filter to an existing PDF. InkSign lets you fill interactive PDF form fields, draw velocity-sensitive fountain/ballpoint wet ink, extract a real pen signature from a phone photo, batch-initial all pages, and apply 240–300 DPI scanner/fax optics in one continuous local workflow.'],
      ['Does InkSign upload my PDF like cloud editors do?', "No. Like local browser utilities, InkSign processes 100% of pixels and PDF bytes on your device — and goes further by locking outbound network calls via Content-Security-Policy (connect-src 'self')."],
      ['Can I export a clean vector PDF without the scanner effect too?', 'Yes! Clean Vector PDF export is the default free mode ($0 forever, unlimited pages, zero watermarks), and you can toggle Realistic Print & Scan anytime in the Export panel.'],
    ],
  },
  {
    slug: 'wet-signature-pdf-australia',
    linkLabel: 'Wet Signature PDF (Australia)',
    eyebrow: 'Australian Tenancy, Bank & Business Forms · Zero Uploads',
    title: 'Wet Signature PDF Australia (Local, No Printer) · InkSign',
    description: 'Sign Australian tenancy, bank, and business PDFs in realistic wet ink locally in your browser. Zero cloud uploads, 240 DPI scan export, no subscription.',
    h1: 'Add a Realistic Wet-Ink Signature to PDFs in Australia — No Printer',
    sub: 'Sign Australian rental leases, bank authority PDFs, and ABN contractor forms in authentic Archival Blue wet ink at 240 DPI locally ($0 free vector · zero uploads).',
    why: 'Direct Answer: Under the Australian Electronic Transactions Act 1999 (Cth) and state ETAs, most commercial contracts, residential tenancy agreements, and standard bank or ABN vendor PDFs accept electronic or scanned handwritten signatures — whereas SMSF Binding Death Benefit Nominations (BDBNs) and JP-witnessed state statutory declarations still require signing physical paper in front of adult witnesses (or using myGov for Commonwealth declarations). InkSign lets you extract your real ballpoint signature from white paper with shadow removal and export a 240 DPI scanned PDF 100% locally in browser RAM without uploading your TFN or Medicare/driver licence details.',
    comparisonTable: {
      heading: 'Australian Wet-Ink vs. Electronic PDF Signature Compliance Matrix',
      headers: ['Australian Document Type', 'Governing Rule / Authority', 'Local Handwritten / Scanned PDF Accepted?', 'Recommended InkSign Mode'],
      rows: [
        ['Residential Leases & Commercial Contracts', 'Electronic Transactions Act 1999 (Cth) & State ETAs', 'Yes (widely accepted across NSW, VIC, QLD, WA, SA)', '1-Click All-Page Initials + 240 DPI Office Scan'],
        ['ABN Contractor Invoices & Standard Bank Forms', 'Counterparty compliance & bank verification policy', 'Yes (photo-extracted blue ink passes manual scan review)', 'Photo Ink Extractor + 240 DPI Office Color Scan'],
        ['Commonwealth Statutory Declarations', 'Statutory Declarations Act 1959 (updated digital rules)', 'Use myGov Digital ID or physical approved witness', 'Physical witness or myGov portal required'],
        ['SMSF Binding Death Benefit Nomination (BDBN)', 'SIS Act 1993 & SMSF Trust Deed rules', 'No — sign physical paper with 2 adult witnesses present', 'Print blank PDF & execute physically with witnesses'],
      ],
    },
    faqs: [
      ['Can I add a wet-look signature to an Australian rental lease or bank form without a printer?', 'Yes. For standard tenancy agreements, supplier onboarding, and everyday bank authority PDFs covered by Australian Electronic Transactions Acts, extract a phone photo of your real pen signature in InkSign and export at 240 DPI Office Color Scan locally.'],
      ['When should Australians still print physical paper instead?', 'Always use physical paper and in-person witnesses for wills, powers of attorney, SMSF Binding Death Benefit Nominations (BDBNs requiring two adult witnesses), and state documents requiring an in-person Justice of the Peace (JP).'],
      ['Are my Australian TFN, ABN, or address details uploaded to an overseas cloud?', "Never. InkSign runs 100% locally inside your browser under a strict Content-Security-Policy (connect-src 'self') with zero server uploads and no monthly subscription."],
    ],
  },
  {
    slug: 'wet-signature-pdf-uk',
    linkLabel: 'Wet Signature PDF (UK)',
    eyebrow: 'UK Contracts, AST Tenancies & J30 Stock Transfers · 100% Local',
    title: 'Wet Signature PDF UK (Contracts, AST & J30 Forms) · InkSign',
    description: 'Add a realistic handwritten wet-ink signature to UK contracts, AST tenancies, and J30 forms locally in your browser. 240 DPI scan look, zero uploads.',
    h1: 'Wet-Sign UK Contracts, AST Tenancies & J30 PDFs Locally',
    sub: 'Hand-sign UK commercial agreements, Assured Shorthold Tenancies, and HMRC J30 stock transfer PDFs in realistic wet ink at 240 DPI ($0 free vector · zero uploads).',
    why: 'Direct Answer: Under the UK Electronic Communications Act 2000 and the Law Commission 2019 Report on Electronic Execution, simple UK contracts, Assured Shorthold Tenancy (AST) agreements, and HMRC Stock Transfer Form J30 submissions validly accept electronic and handwritten-image PDF signatures — whereas HM Land Registry Practice Guide 8 property deeds require either an HMLR-approved conveyancer platform or physical witnessed Mercury print-and-scan execution. InkSign processes your UK paperwork 100% offline in browser memory with velocity-sensitive blue/black pen physics, DD/MM/YYYY date formatting, and 240 DPI flatbed scan export.',
    comparisonTable: {
      heading: 'UK Document Execution Rules: Local Scanned PDF vs. Witnessed Deeds',
      headers: ['UK Document Category', 'Legal Basis / Guidance', 'Local Wet-Ink PDF Studio Valid?', 'Recommended InkSign Workflow'],
      rows: [
        ['Simple Commercial Contracts & NDAs', 'Electronic Communications Act 2000', 'Yes — fully enforceable without a printer', 'Clean Vector ($0) or 240 DPI Office Scan'],
        ['Stock Transfer Form J30 (Stamp Duty)', 'HMRC permanent digital stamp duty guidance', 'Yes — HMRC accepts electronic/scanned J30 PDFs', 'Lock form fields + Archival Blue 240 DPI Scan'],
        ['Assured Shorthold Tenancy (AST)', 'Standard residential letting agreement (non-deed)', 'Yes (for standard <=3-year tenancies)', 'Co-tenant 2nd Sig + Stamp All-Page Initials'],
        ['HM Land Registry Property Deeds', 'HMLR Practice Guide 8 (Mercury / QES)', 'Requires in-person physical witness on printed page', 'Sign physical signature page in witness presence'],
      ],
    },
    faqs: [
      ['Does InkSign support UK DD/MM/YYYY date stamps?', 'Yes. InkSign automatically detects UK/European locales (or lets you toggle DD/MM/YYYY in one click) so your signed date matches UK solicitation and HMRC standards.'],
      ['Does HMRC accept electronically signed Stock Transfer Form J30 PDFs?', 'Yes. HMRC permanently accepts emailed PDF copies of Stock Transfer Form J30 bearing electronic or scanned handwritten signatures for Stamp Duty processing.'],
      ['What about HM Land Registry deeds requiring a witness?', 'Under HM Land Registry Practice Guide 8, Mercury execution requires physically signing the printed attestation page in the physical presence of your witness before scanning. Never bypass in-person witnessing on registered land deeds.'],
    ],
  },
  {
    slug: 'sign-cra-t183-pdf-locally-canada',
    linkLabel: 'Sign CRA Form T183 Locally (Canada)',
    eyebrow: 'Keep Your 9-Digit Canadian SIN Off Cloud Servers · Offline RAM',
    title: 'Fill & Sign CRA Form T183 / T2200 PDF Locally · InkSign',
    description: 'Fill and hand-sign Canadian CRA Form T183 or T2200 locally in your browser without uploading your 9-digit SIN to cloud PDF servers. Free vector export.',
    h1: 'Fill & Hand-Sign CRA Form T183 & T2200 Locally — Zero SIN Upload',
    sub: 'CRA accepts stylus and handwritten electronic signatures on Form T183 and T2200. Sign yours 100% locally in browser RAM ($0 free vector · zero SIN uploads).',
    why: 'Direct Answer: The Canada Revenue Agency (CRA) explicitly accepts electronic and stylus/handwritten signatures on Form T183 (Information Return for Electronic Filing), T183CORP, and Form T2200 (Declaration of Conditions of Employment) when identity is verified — whereas offline paper mail/fax Form AUT-01 requires a physical signature. Because CRA tax forms contain your 9-digit Social Insurance Number (SIN) and home address, uploading them to free cloud PDF websites creates severe identity-theft exposure. InkSign fills AcroForm fields, adds realistic handwritten ink, flattens fields, and downloads strictly on your device.',
    comparisonTable: {
      heading: 'Canada Revenue Agency (CRA) Form Signature & Privacy Matrix',
      headers: ['CRA Form', 'Primary Purpose', 'CRA Electronic / Stylus Signature Rule', 'Best InkSign Export Mode'],
      rows: [
        ['Form T183 / T183CORP', 'EFILE authorization for personal & corporate returns', 'Accepted (stylus, touch, or scanned handwritten ink)', 'Lock form fields + Free Clean Vector PDF'],
        ['Form T2200', 'Employer declaration of employment expenses', 'Accepted by CRA with employer signature & date', 'Handwritten wet ink + 240 DPI Office Scan'],
        ['Form AUT-01', 'Offline mail/fax representative authorization', 'Paper mail/fax form — physical signature required', 'Use CRA "Represent a Client" portal online instead'],
      ],
    },
    faqs: [
      ['Does the CRA accept handwritten stylus or photo-extracted signatures on Form T183?', 'Yes. CRA guidelines explicitly permit electronic signatures applied via stylus, touch screen, or digitized handwritten signature on Form T183, T183CORP, and T2200 alongside standard preparer verification and 6-year record retention.'],
      ['How do I know my Canadian SIN never leaves my laptop?', "Press F12 -> Network in your browser while filling and signing Form T183. InkSign enforces Content-Security-Policy: default-src 'none'; connect-src 'self', guaranteeing zero outbound requests."],
      ['Is signing Form T183 free in InkSign?', 'Yes. Filling fields, handwriting your signature and date, locking form fields, and exporting a Clean Vector PDF is $0 forever with zero watermarks.'],
    ],
  },
  {
    slug: 'sign-form-2848-pdf-locally',
    linkLabel: 'Sign IRS Form 2848 POA Locally',
    eyebrow: 'IRS Submit2848 Online Upload Ready · Zero SSN Cloud Exposure',
    title: 'Fill & Sign IRS Form 2848 POA PDF Locally · InkSign',
    description: 'Fill and sign IRS Form 2848 Power of Attorney 100% locally in your browser for irs.gov/submit2848 upload. Keep taxpayer SSNs off cloud PDF servers.',
    h1: 'Fill & Sign IRS Form 2848 Locally — Zero SSN or CAF Upload',
    sub: 'Prepare and hand-sign IRS Form 2848 Power of Attorney in local browser RAM for irs.gov/submit2848 upload ($0 free vector · 300 DPI scan · zero cloud uploads).',
    why: 'Direct Answer: Under official IRS CAF rules, electronic signatures (including stylus handwriting and scanned images of handwritten signatures) are accepted on Form 2848 when submitted digitally through the official IRS portal at irs.gov/submit2848 — whereas faxing (855-214-7519 / 855-214-7522 / 304-707-9785) or mailing Form 2848 strictly requires signing physical paper first. Because Form 2848 exposes taxpayer SSNs/EINs, tax years, and CPA CAF numbers, CPAs and taxpayers use InkSign to fill fields, apply authentic stylus or photo-extracted handwriting, flatten the PDF, and export locally with zero third-party cloud uploads.',
    comparisonTable: {
      heading: 'IRS Form 2848 Signature Rules: Online Portal vs. Regional CAF Fax',
      headers: ['Submission Channel', 'Destination / Number', 'Stylus or Scanned Handwritten PDF Allowed?', 'Recommended InkSign Setup'],
      rows: [
        ['IRS Digital Upload Tool', 'irs.gov/submit2848 (Online Portal)', 'Yes — stylus, finger, or scanned handwritten image accepted', 'Handwrite or extract pen photo + Lock Form Fields'],
        ['Eastern / Southern CAF Fax', '855-214-7519', 'No — IRS CAF fax rules require physical ink on paper first', 'Fill & lock in InkSign, print, wet-sign & fax'],
        ['Western / Midwestern CAF Fax', '855-214-7522', 'No — IRS CAF fax rules require physical ink on paper first', 'Fill & lock in InkSign, print, wet-sign & fax'],
        ['International CAF Fax', '+1-304-707-9785 / 855-772-3156', 'No — physical paper signature required for fax/mail', 'Use irs.gov/submit2848 online upload when eligible'],
      ],
    },
    faqs: [
      ['Can I upload an InkSign-signed Form 2848 to irs.gov/submit2848?', 'Yes. The IRS explicitly accepts stylus/touch-screen signatures and scanned images of handwritten signatures when Form 2848 is uploaded via the official Submit Forms 2848 and 8821 Online portal (with required client identity verification).'],
      ['Can both the Taxpayer (Part I) and Representative (Part II) sign on the same device?', 'Yes. Click "+ 2nd Sig" in the signature panel to create separate handwritten signatures and dates for Taxpayer and CPA/Enrolled Agent in one session.'],
      ['Why avoid free cloud PDF editors for Form 2848?', 'Form 2848 pairs full Legal Name, Home Address, 9-digit SSN/ITIN, and CPA CAF credentials on a single page. InkSign keeps 100% of bytes inside local device RAM.'],
    ],
  },
  {
    slug: 'fill-sign-form-w8bene-pdf-locally',
    linkLabel: 'Fill 8-Page Form W-8BEN-E Locally',
    eyebrow: 'Non-US SaaS, Agency & E-Commerce Entities · Zero FTIN Upload',
    title: 'Fill & Wet-Sign 8-Page IRS Form W-8BEN-E Locally · InkSign',
    description: 'Fill checkboxes, Part III treaty claims, and wet-sign the 8-page IRS Form W-8BEN-E locally in your browser. Zero corporate FTIN upload, 240 DPI export.',
    h1: 'Fill & Wet-Sign 8-Page IRS Form W-8BEN-E Locally in Browser',
    sub: 'Complete all 8 pages of corporate IRS Form W-8BEN-E (Chapter 3/4 status, Part III treaty claims & Part XXX certification) 100% offline ($0 free vector · 240 DPI scan).',
    why: 'Direct Answer: Non-US corporations, SaaS startups, and agencies receiving payouts from US enterprise clients, Stripe, Apple, or ad networks must submit the 8-page IRS Form W-8BEN-E signed by an authorized corporate officer on Part XXX. Many US enterprise accounts-payable teams reject typed fonts and request a wet-signed or 240 DPI scanned Form W-8BEN-E PDF. InkSign loads all 8 pages instantly in local RAM with zero page caps, preserves every Chapter 3/4 checkbox and Foreign TIN (FTIN), lets the director sign in realistic Archival Blue wet ink, locks all fields, and exports with zero cloud uploads.',
    comparisonTable: {
      heading: '8-Page Form W-8BEN-E Key Sections & Local Signing Checklist',
      headers: ['W-8BEN-E Section', 'What US Payors Check Most Closely', 'How InkSign Prevents Rejection'],
      rows: [
        ['Part I (Lines 1–9b)', 'Exact foreign legal entity name, Chapter 3/4 checkboxes & Foreign TIN', 'Interactive AcroForm editing + field locking against alteration'],
        ['Part III (Lines 14a–15)', 'Tax treaty country, limitation on benefits (LOB) box & withholding %', 'Crisp checkbox rendering across all 8 pages ($0 unlimited pages)'],
        ['Part XXX (Page 8)', 'Authorized signer wet-ink signature, printed name, capacity box & date', 'Photo-extracted ballpoint ink + MM/DD/YYYY date + 240 DPI Office Scan'],
      ],
    },
    faqs: [
      ['Does InkSign charge extra for an 8-page PDF like Form W-8BEN-E?', 'No. Unlimited-page Clean Vector PDF filling and signing is $0 forever with zero watermarks, and 240 DPI Office Color Scan mode is free during Early Access (or a one-time $4.99–$14.99 unlock).'],
      ['Don’t forget the Capacity checkbox on Page 8 (Part XXX) — can InkSign check it?', 'Yes! Click the interactive Part XXX capacity checkbox ("I certify that I have the capacity to sign for the entity...") or drop a crisp "+ Check" mark directly onto Page 8 before exporting.'],
      ['Is our corporate FTIN, GIIN, or client vendor setup uploaded anywhere?', "Never. InkSign operates under a strict browser Content-Security-Policy (connect-src 'self') so corporate tax identifiers never leave local memory."],
    ],
  },
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCrossLinksHtml(excludeSlug = '', prefix = './') {
  return SEO_PAGES.filter(p => p.slug !== excludeSlug)
    .map(p => `<a href="${prefix}${p.slug}/">${escapeHtml(p.linkLabel)}</a>`)
    .join('\n        ');
}

function buildComparisonTableHtml(table) {
  if (!table) return '';
  const ths = table.headers.map(h => `<th scope="col">${escapeHtml(h)}</th>`).join('');
  const trs = table.rows
    .map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('\n              ');
  return `
        <h2 class="mt-section">${escapeHtml(table.heading)}</h2>
        <div class="seo-table-wrap">
          <table class="seo-compare-table">
            <thead><tr>${ths}</tr></thead>
            <tbody>
              ${trs}
            </tbody>
          </table>
        </div>`;
}

function buildComparisonTableMarkdown(table) {
  if (!table) return '';
  const head = `| ${table.headers.join(' | ')} |`;
  const sep = `| ${table.headers.map(() => '---').join(' | ')} |`;
  const body = table.rows.map(r => `| ${r.join(' | ')} |`).join('\n');
  return `\n#### ${table.heading}\n${head}\n${sep}\n${body}\n`;
}

function buildAccordionFaqsHtml(faqs) {
  return `<div class="bento-faq-list">
          ${faqs
            .map(
              ([q, a], idx) => `<details class="bento-faq"${idx === 0 ? ' open' : ''}>
            <summary><h3 class="faq-q">${escapeHtml(q)}</h3></summary>
            <p>${escapeHtml(a)}</p>
          </details>`,
            )
            .join('\n          ')}
        </div>`;
}

function buildHeadMetaBlock({ canonicalUrl, title, description, jsonLdObj }) {
  const ogImgUrl = `${SITE_CONFIG.siteUrl}/og-card.png`;
  const ldTag = jsonLdObj ? `\n  <script type="application/ld+json">${JSON.stringify(jsonLdObj)}</script>` : '';
  return `<!-- seo-meta-start -->
  <link rel="canonical" href="${canonicalUrl}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(SITE_CONFIG.brand)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:image" content="${ogImgUrl}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(SITE_CONFIG.brand)} — Privacy-First Wet-Ink PDF Signer">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${ogImgUrl}">${ldTag}
  <!-- seo-meta-end -->`;
}

export function runSeoBuild() {
  const normalizeRootRelativeLinks = html =>
    html
      .replace(/(href|src)="\/(?!\/)/g, '$1="./')
      .replace(/href="\.\/"/g, 'href="./"');

  const syncRootPage = (fileName, canonicalPath) => {
    const p = join(ROOT, fileName);
    let content = normalizeRootRelativeLinks(readFileSync(p, 'utf8'))
      .replace(/mailto:[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\?[^"]*)?/g, match => {
        const qIdx = match.indexOf('?');
        const qs = qIdx >= 0 ? match.slice(qIdx) : '';
        return `mailto:${SITE_CONFIG.supportEmail}${qs}`;
      })
      .replace(/>[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}<\/a>/g, `>${SITE_CONFIG.supportEmail}</a>`);

    if (fileName !== 'index.html') {
      const tMatch = /<title>([\s\S]*?)<\/title>/.exec(content);
      const dMatch = /<meta name="description" content="([^"]*)">/.exec(content);
      const metaBlock = buildHeadMetaBlock({
        canonicalUrl: `${SITE_CONFIG.siteUrl}${canonicalPath}`,
        title: tMatch ? tMatch[1].replace(/&amp;/g, '&') : SITE_CONFIG.brand,
        description: dMatch ? dMatch[1].replace(/&amp;/g, '&') : SITE_CONFIG.tagline,
        jsonLdObj: null,
      });
      if (content.includes('<!-- seo-meta-start -->')) {
        content = content.replace(/<!-- seo-meta-start -->[\s\S]*?<!-- seo-meta-end -->/, metaBlock);
      } else {
        content = content.replace(/<link rel="canonical" href="[^"]*">/, metaBlock);
      }
    }
    writeFileSync(p, content, 'utf8');
    return content;
  };

  let baseHome = syncRootPage('index.html', '/');
  syncRootPage('pricing.html', '/pricing.html');
  syncRootPage('changelog.html', '/changelog.html');
  syncRootPage('privacy.html', '/privacy.html');
  syncRootPage('terms.html', '/terms.html');
  syncRootPage('refund.html', '/refund.html');

  // 1. Build Homepage structured data (SoftwareApplication + FAQPage with Q1 = "What is InkSign?")
  const homeTitle = 'InkSign · Private Local Wet-Ink PDF Signer Studio';
  const homeDesc =
    'Sign PDF files in realistic wet ink & make them look printed and scanned — 100% locally in your browser. Zero uploads, no account, works offline.';
  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: SITE_CONFIG.brand,
        url: `${SITE_CONFIG.siteUrl}/`,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'All',
        browserRequirements: 'Requires HTML5 Canvas and WebAssembly (modern Chrome, Safari, Firefox, Edge)',
        description: homeDesc,
        featureList: [
          '100% client-side PDF & image signing with zero server uploads (strict CSP)',
          'Velocity-sensitive Ballpoint, Rollerball, Fountain, and Felt-Tip wet-ink physics',
          '2D Summed-Area Table phone photo signature extraction & shadow removal',
          '240 DPI Realistic Print & Scan PDF export (Office Color, Flatbed, B&W Copier)',
          'One-click Stamp Initials on All Pages & US/EU W-9/NDA field detection',
        ],
        offers: [
          {
            '@type': 'Offer',
            name: 'Free Clean Vector Studio',
            price: '0',
            priceCurrency: 'USD',
          },
          {
            '@type': 'Offer',
            name: 'Lifetime Pro License',
            price: '14.99',
            priceCurrency: 'USD',
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: HOME_FAQS.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  };

  const homeHeadMeta = buildHeadMetaBlock({
    canonicalUrl: `${SITE_CONFIG.siteUrl}/`,
    title: homeTitle,
    description: homeDesc,
    jsonLdObj: homeJsonLd,
  });

  if (baseHome.includes('<!-- seo-meta-start -->')) {
    baseHome = baseHome.replace(/<!-- seo-meta-start -->[\s\S]*?<!-- seo-meta-end -->/, homeHeadMeta);
  } else {
    baseHome = baseHome.replace(/<link rel="canonical" href="[^"]*">/, homeHeadMeta);
  }

  // Homepage Quick Workflows + Default-Collapsed Minimal Accordion FAQ (Q1 = "What is InkSign?")
  const homeLinksHtml = `<section id="seoExtraSection" class="workflows-section">
      <h2 class="section-heading-sm">Quick <span>PDF Signing Workflows</span></h2>
      <div class="guide-links-grid">
        ${buildCrossLinksHtml('', './')}
      </div>
      <div class="faq-minimal-wrap">
        <h2 class="section-heading-sm">Common <span>Questions</span></h2>
        ${buildAccordionFaqsHtml(HOME_FAQS)}
      </div>
    </section>`;

  const updatedHomeHtml = baseHome.replace(/<section id="seoExtraSection"[\s\S]*?<\/section>/, homeLinksHtml);
  writeFileSync(join(ROOT, 'index.html'), updatedHomeHtml, 'utf8');

  // 2. Generate each static SEO landing page directory
  for (const page of SEO_PAGES) {
    const canonicalUrl = `${SITE_CONFIG.siteUrl}/${page.slug}/`;
    const pageJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: SITE_CONFIG.brand, item: `${SITE_CONFIG.siteUrl}/` },
            { '@type': 'ListItem', position: 2, name: page.linkLabel, item: canonicalUrl },
          ],
        },
        {
          '@type': 'FAQPage',
          mainEntity: page.faqs.map(([q, a]) => ({
            '@type': 'Question',
            name: q,
            acceptedAnswer: { '@type': 'Answer', text: a },
          })),
        },
      ],
    };

    const pageHeadMeta = buildHeadMetaBlock({
      canonicalUrl,
      title: page.title,
      description: page.description,
      jsonLdObj: pageJsonLd,
    });

    const seoSectionHtml = `<section id="seoExtraSection" class="workflows-section">
      <div class="seo-body-card">
        <h2>Direct Answer &amp; Compliance Guide</h2>
        <p>${escapeHtml(page.why)}</p>${buildComparisonTableHtml(page.comparisonTable)}
        <h2 class="mt-section">Frequently Asked Questions</h2>
        ${buildAccordionFaqsHtml(page.faqs)}
      </div>
      <h2 class="section-heading-sm">Related <span>Tools</span></h2>
      <div class="guide-links-grid">
        ${buildCrossLinksHtml(page.slug, '../')}
      </div>
    </section>`;

    let html = updatedHomeHtml
      .replace(/(href|src)="\.\//g, '$1="../')
      .replace('<body>', '<body data-seo-page="1">')
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`)
      .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${escapeHtml(page.description)}">`)
      .replace(/<!-- seo-meta-start -->[\s\S]*?<!-- seo-meta-end -->/, pageHeadMeta)
      .replace(
        /<span data-i18n="heroTitle">[\s\S]*?<\/span>/,
        `<span data-i18n="heroTitle" data-seo-keep="1">${escapeHtml(page.h1)}</span>`,
      )
      .replace(
        /<p class="hero-sub" data-i18n="heroSub">[\s\S]*?<\/p>/,
        `<p class="hero-sub" data-i18n="heroSub" data-seo-keep="1">${escapeHtml(page.sub)}</p>`,
      )
      .replace(/<section id="seoExtraSection"[\s\S]*?<\/section>/, seoSectionHtml);

    const dir = join(ROOT, page.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html, 'utf8');
  }

  // 3. Generate sitemap.xml (Curated Batch 1: 15 high-intent URLs — zero thin bloat)
  const todayIso = new Date().toISOString().slice(0, 10);
  const allUrls = [
    `${SITE_CONFIG.siteUrl}/`,
    `${SITE_CONFIG.siteUrl}/pricing.html`,
    `${SITE_CONFIG.siteUrl}/changelog.html`,
    ...SEO_PAGES.map(p => `${SITE_CONFIG.siteUrl}/${p.slug}/`),
    `${SITE_CONFIG.siteUrl}/privacy.html`,
    `${SITE_CONFIG.siteUrl}/terms.html`,
    `${SITE_CONFIG.siteUrl}/refund.html`,
  ];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
  .map(
    u => `  <url>
    <loc>${u}</loc>
    <lastmod>${todayIso}</lastmod>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
  writeFileSync(join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');

  // 4. Generate AI-Crawler-Explicit robots.txt (GEO Best Practice)
  const aiBlocks = AI_CRAWLERS.map(bot => `User-agent: ${bot}\nAllow: /`).join('\n\n');
  const robotsTxt = `# InkSign Search & AI Citation Crawler Policy (SEO + GEO)
User-agent: *
Allow: /

${aiBlocks}

Sitemap: ${SITE_CONFIG.siteUrl}/sitemap.xml
`;
  writeFileSync(join(ROOT, 'robots.txt'), robotsTxt, 'utf8');

  // 5. Generate IndexNow verification key file for Bing / ChatGPT Search / Yandex / Naver
  if (SITE_CONFIG.indexNowKey) {
    writeFileSync(join(ROOT, `${SITE_CONFIG.indexNowKey}.txt`), `${SITE_CONFIG.indexNowKey}\n`, 'utf8');
  }

  // 6. Generate llms.txt & llms-full.txt for Generative Engine Optimization
  const llmsTxt = `# ${SITE_CONFIG.brand} — ${SITE_CONFIG.tagline}

> ${SITE_CONFIG.brand} (${SITE_CONFIG.siteUrl}) is a 100% client-side, zero-upload browser PDF & image signing studio built for freelancers, taxpayers, tenants, and small businesses who need authentic wet-ink signatures and realistic scanned-look PDFs without owning a printer or paying recurring DocuSign/Adobe subscriptions.

## Canonical Entity Definition (What is ${SITE_CONFIG.brand}?)
${HOME_FAQS[0][1]}

## Key Capabilities & Differentiators
- **100% Local Privacy (Strict CSP Sandbox)**: Enforces \`Content-Security-Policy: default-src 'none'; connect-src 'self'\`. Sensitive tax forms (IRS Form W-9, SSNs, EINs), NDAs, and leases never leave local browser RAM. Works completely offline in Airplane Mode.
- **Beat the "Wet-Signature" Bureaucracy Trap**: Extract a real ballpoint/fountain signature from a phone photo on white paper (using local 2D Summed-Area Table shadow removal) and export at 240 DPI in **Realistic Print & Scan Mode** (Office Color Scanner, Home Flatbed, or B&W Copier/Fax).
- **US/EU Form Intelligence**: Reads native PDF AcroForm widgets plus text-layer Signature lines, page-footer Initials (with one-click "Stamp Initials on All Pages"), MM/DD/YYYY & DD/MM/YYYY dates, and SSN/EIN prompts.
- **No-Subscription Pricing**:
  - **Free Tier ($0 forever)**: Unlimited pages Clean Digital Vector PDF signing & export with zero watermarks.
  - **Early Access / Pro**: Free 14-day Launch Pass during Early Access; thereafter one-time $4.99 (7-Day Pass) or $14.99 (Lifetime Pro License) with zero recurring fees.

## Direct Workflow Entry Points
${SEO_PAGES.map(p => `- [${p.linkLabel}](${SITE_CONFIG.siteUrl}/${p.slug}/): ${p.description}`).join('\n')}
- [Pricing & Offline License Activation](${SITE_CONFIG.siteUrl}/pricing.html)
- [Product Changelog & Release Notes](${SITE_CONFIG.siteUrl}/changelog.html)
- [Zero-Upload Privacy Policy](${SITE_CONFIG.siteUrl}/privacy.html)
- [Full AI Context Reference](${SITE_CONFIG.siteUrl}/llms-full.txt)
`;
  writeFileSync(join(ROOT, 'llms.txt'), llmsTxt, 'utf8');

  const llmsFullTxt = `${llmsTxt}
---

## Detailed Workflow Guides & Verified Q&A
${SEO_PAGES.map(
  p => `### ${p.h1} (${SITE_CONFIG.siteUrl}/${p.slug}/)
${p.why}${buildComparisonTableMarkdown(p.comparisonTable)}
${p.faqs.map(([q, a]) => `- **Q: ${q}**\n  A: ${a}`).join('\n')}`,
).join('\n\n')}
`;
  writeFileSync(join(ROOT, 'llms-full.txt'), llmsFullTxt, 'utf8');

  console.log(
    `Built ${SEO_PAGES.length} static SEO directories + index.html entity JSON-LD + sitemap.xml (${allUrls.length} URLs) + AI robots.txt + IndexNow key + llms.txt/llms-full.txt.`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSeoBuild();
}
