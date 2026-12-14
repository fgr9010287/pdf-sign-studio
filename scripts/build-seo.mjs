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
    sub: 'Bank, law firm, or compliance team rejected a typed digital font? Snap a photo of your real ballpoint signature on scrap paper, stamp it locally, and export with realistic scanner paper grain.',
    why: 'Stubborn banks, mortgage lenders, and administrative offices frequently reject clean cursive fonts or digital signature blocks, forcing people without home printers to drive to FedEx or Staples. InkSign removes phone shadows from a real pen signature on paper and fuses it into a 240 DPI scanned-look PDF right inside your browser.',
    faqs: [
      ['Why do banks reject standard e-signatures?', 'Compliance reviewers look for natural pen pressure variations, blue/black ink pigment, and scanner rasterization rather than selectable digital text overlays.'],
      ['Do I need a printer or scanner?', 'No. Sign once with a real pen on any blank scrap of white paper, snap a photo with your phone, and InkSign isolates the wet ink locally.'],
      ['Are my documents uploaded to a server?', "Never. InkSign enforces a strict browser Content-Security-Policy (connect-src 'self') so every byte stays in your device RAM."],
    ],
  },
  {
    slug: 'sign-and-make-pdf-look-scanned',
    linkLabel: 'Sign & Make PDF Look Scanned',
    eyebrow: 'Sign + 240 DPI Flatbed Scanner Optics in One Step',
    title: 'Sign PDF & Make It Look Printed and Scanned · InkSign',
    description: 'Hand-sign any PDF and convert it into a realistic 240 DPI printed-and-scanned document with paper grain, subtle skew, and B&W or color scanner presets.',
    h1: 'Sign Your PDF & Make It Look Printed and Scanned',
    sub: 'Combine real ballpoint handwriting with authentic office-scanner paper grain, subtle feed skew (±0.3°), and full rasterization — all processed offline in your browser.',
    why: 'Separate "make PDF look scanned" websites require you to sign somewhere else first and often watermark or upload your file. InkSign combines vector/photo wet-ink signing, date stamping, and 3 physical scanner presets (Office Color, Home Flatbed, B&W Fax/Copier) in one zero-upload studio.',
    faqs: [
      ['Can someone select or lift my signature from Scanned Mode?', 'No. Realistic Print & Scan Mode rasterizes the entire page at up to 240 DPI so ink strokes fuse directly with form lines and paper grain.'],
      ['Can I preview the scanned look before exporting?', 'Yes. Click "Preview Scanned Page" in the Export panel to inspect Office Color, Home Flatbed, and B&W Copier presets live on your own document.'],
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
    sub: 'Never upload your Social Security Number or EIN to random "free PDF editor" servers. InkSign detects W-9 AcroForm boxes, checkboxes, SSNs, and dates strictly in local RAM.',
    why: 'IRS Form W-9 contains your full Legal Name, Address, and 9-digit SSN or EIN — everything needed for identity theft. Uploading a W-9 to cloud PDF wrappers exposes you to server breaches. InkSign parses interactive W-9 AcroForm fields locally, lets you flatten fields against tampering, and exports with zero outbound network requests.',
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
    sub: "Don't violate confidentiality before you even sign by uploading sensitive deal terms to a third-party cloud. Auto-detect Disclosing / Receiving Party blocks locally.",
    why: 'Uploading an unexecuted NDA or term sheet to a free cloud PDF website hands confidential counterparty details to a third party. InkSign runs in a locked CSP browser sandbox, automatically distinguishes Disclosing Party vs. Receiving Party signature blocks, and lets you initial every page in one click.',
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
    sub: 'Hate how trackpad signatures look? Sign once on plain white paper with your favorite pen, import the photo, and remove uneven desk shadows locally in milliseconds.',
    why: 'Drawing with a mouse produces jagged scribbles, while cropping a phone photo manually leaves ugly gray paper boxes over PDF lines. InkSign uses a local 2D Summed-Area Table luminance filter to strip shadows cleanly, paired with a live Ink Weight slider and instant Archival Blue recoloring.',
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
    sub: 'Real estate disclosures, leases, and commercial contracts often require initials at the bottom of every single page. Write yours once and batch-apply across all pages.',
    why: 'Dragging and resizing an image box 25 times in Preview or Acrobat wastes time and looks sloppy. InkSign detects existing "Initials: ____" lines on each page (or mirrors your exact footer coordinates across every page) in a single click.',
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
    sub: 'Landlord emailed a 15-page PDF lease asking you to "print, initial each page, sign, and scan back"? Finish the entire lease in 60 seconds without leaving your browser.',
    why: 'Rental applications and leases contain sensitive personal addresses, employer details, and financial disclosures. InkSign keeps your lease 100% local, separates Tenant vs. Landlord signature lines, stamps page-footer initials, and exports realistic flatbed scans.',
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
    sub: "You shouldn't need a $180/year enterprise e-sign subscription or a cloud account just to sign and return a PDF attachment.",
    why: 'Enterprise e-signature platforms are built for corporate sales teams sending automated email envelopes — and punish individuals who simply need to sign an attached PDF. InkSign opens instantly with zero login, zero envelope caps, and zero cloud uploads.',
    faqs: [
      ['Is Clean Vector PDF signing genuinely free?', 'Yes. Handwrite your signature, dates, checkmarks, and text on unlimited pages and download a crisp vector PDF for $0 with no watermarks.'],
      ['When would I ever pay for InkSign Pro?', 'Only if you need 240 DPI Print & Scan optics, paper-photo signature extraction, or one-click batch initials — available free in Early Access or as a pay-once unlock.'],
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
    sub: 'Zero waiting for file uploads, zero daily document limits on vector signing, and zero cloud retention of your private paperwork.',
    why: 'Cloud PDF utilities upload your document to remote servers, impose daily free-task lockouts, and push recurring $12–$15/month subscriptions. Because InkSign runs entirely on your own CPU/GPU in browser memory, basic vector signing costs us $0 in server compute — so we keep it free.',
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
    sub: 'Attorneys, notaries, and banks prefer blue ink because it distinguishes an original wet signature from a black-and-white photocopy.',
    why: 'Most built-in PDF viewers draw uniform, dead-flat black lines that scream "drawn with a mouse." InkSign models velocity-sensitive Ballpoint, Rollerball, and 26° angled Fountain nib strokes in true Archival Blue (#0D36A1), saved as lossless cubic Bezier curves or 240 DPI color scans.',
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
              ([q, a]) => `<details class="bento-faq">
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
        <h2>Overview</h2>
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
