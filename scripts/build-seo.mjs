#!/usr/bin/env node
// Static Programmatic SEO + GEO (llms.txt / sitemap.xml / robots.txt) Builder for InkSign Global
// Generates 10 high-intent landing directories that embed the full zero-upload Signing Studio directly above the fold.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_CONFIG } from '../src/site-config.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_HTML = readFileSync(join(ROOT, 'index.html'), 'utf8');

export const SEO_PAGES = [
  {
    slug: 'wet-signature-pdf',
    linkLabel: 'Wet-Ink Signature Without a Printer',
    eyebrow: 'Beat the Wet-Signature Trap · Zero Printer Needed',
    title: 'Wet Signature PDF Online (No Printer, 100% Local) · InkSign',
    description: 'Create an authentic wet-ink signature on any PDF without printing or scanning. Extract your real pen signature from scrap paper and export with 240 DPI scanner optics locally.',
    h1: 'Add a Realistic Wet-Ink Signature to Any PDF — Without a Printer',
    sub: 'Bank, law firm, or compliance team rejected a typed digital font? Snap a photo of your real ballpoint signature on scrap paper, stamp it locally, and export with realistic scanner paper grain.',
    why: 'Stubborn banks, mortgage lenders, and administrative offices frequently reject clean cursive fonts or digital signature blocks, forcing people without home printers to drive to FedEx or Staples. InkSign removes phone shadows from a real pen signature on paper and fuses it into a 240 DPI scanned-look PDF right inside your browser.',
    faqs: [
      ['Why do banks reject standard e-signatures?', 'Compliance reviewers look for natural pen pressure variations, blue/black ink pigment, and scanner rasterization rather than selectable digital text overlays.'],
      ['Do I need a printer or scanner?', 'No. Sign once with a real pen on any blank scrap of white paper, snap a photo with your phone, and InkSign isolates the wet ink locally.'],
      ['Are my documents uploaded to a server?', 'Never. InkSign enforces a strict browser Content-Security-Policy (connect-src \'self\') so every byte stays in your device RAM.'],
    ],
  },
  {
    slug: 'sign-and-make-pdf-look-scanned',
    linkLabel: 'Sign & Make PDF Look Scanned',
    eyebrow: 'Sign + 240 DPI Flatbed Scanner Optics in One Step',
    title: 'Sign PDF & Make It Look Printed and Scanned Locally · InkSign',
    description: 'Hand-sign any PDF and convert it into a realistic printed-and-scanned document with subtle skew, paper texture, and B&W copier or color scanner presets — 100% in browser.',
    h1: 'Sign Your PDF & Make It Look Printed and Scanned',
    sub: 'Combine real ballpoint handwriting with authentic office-scanner paper grain, subtle feed skew (±0.3°), and full rasterization — all processed offline in your browser.',
    why: 'Separate "make PDF look scanned" websites require you to sign somewhere else first and often watermark or upload your file. InkSign combines vector/photo wet-ink signing, date stamping, and 3 physical scanner presets (Office Color, Home Flatbed, B&W Fax/Copier) in one zero-upload studio.',
    faqs: [
      ['Can someone select or lift my signature from Scanned Mode?', 'No. Realistic Print & Scan Mode rasterizes the entire page at up to 240 DPI so ink strokes fuse directly with form lines and paper grain.'],
      ['Can I preview the scanned look before paying?', 'Yes. Click "Preview Scanned Page" in the Export panel to inspect Office Color, Home Flatbed, and B&W Copier presets live on your own document.'],
      ['Does it work offline?', 'Yes. Once loaded, you can disconnect Wi-Fi and generate scanned PDFs completely offline.'],
    ],
  },
  {
    slug: 'sign-w9-pdf-locally',
    linkLabel: 'Fill & Sign Form W-9 Locally',
    eyebrow: 'Keep Your SSN & EIN Off Third-Party Clouds',
    title: 'Fill & Sign IRS Form W-9 Locally in Browser (Zero Upload) · InkSign',
    description: 'Fill out and wet-sign IRS Form W-9 100% locally in your browser without uploading your Social Security Number (SSN) or EIN to cloud servers.',
    h1: 'Fill & Wet-Sign IRS Form W-9 Locally — Zero SSN Upload',
    sub: 'Never upload your Social Security Number or EIN to random "free PDF editor" servers. InkSign detects W-9 AcroForm boxes, checkboxes, SSNs, and dates strictly in local RAM.',
    why: 'IRS Form W-9 contains your full Legal Name, Address, and 9-digit SSN or EIN — everything needed for identity theft. Uploading a W-9 to cloud PDF wrappers exposes you to server breaches. InkSign parses interactive W-9 AcroForm fields locally, lets you flatten fields against tampering, and exports with zero outbound network requests.',
    faqs: [
      ['How can I verify my SSN is not uploaded?', 'Click the green "Verify Zero-Upload" badge in the top bar or open browser DevTools (F12 → Network) while signing — you will see zero outbound requests.'],
      ['Does InkSign lock the W-9 fields after signing?', 'Yes. Keep "Flatten & lock interactive form fields" checked when exporting so recipients cannot alter your TIN or tax classification.'],
      ['Does the IRS accept handwritten signatures on Form W-9?', 'Yes, and vendors requesting a "wet-signed W-9" readily accept InkSign\'s Archival Blue ink + Office Scanner export.'],
    ],
  },
  {
    slug: 'sign-nda-pdf-offline',
    linkLabel: 'Sign NDA Offline in Browser',
    eyebrow: 'Confidential Agreements Stay Confidential',
    title: 'Sign NDA PDF Offline in Browser (Zero Cloud Upload) · InkSign',
    description: 'Execute Non-Disclosure Agreements (NDAs) locally in your browser. Auto-match Disclosing or Receiving Party fields, stamp initials on all pages, and export privately.',
    h1: 'Sign Confidential NDAs 100% Offline in Your Browser',
    sub: 'Don\'t violate confidentiality before you even sign by uploading sensitive deal terms to a third-party cloud. Auto-detect Disclosing / Receiving Party blocks locally.',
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
    title: 'Extract Handwritten Signature from Photo (No Shadows, Local) · InkSign',
    description: 'Snap a phone photo of your real signature on white paper, automatically remove lighting shadows in your browser, recolor to blue/black ink, and stamp onto any PDF.',
    h1: 'Extract Your Real Handwritten Signature from a Phone Photo',
    sub: 'Hate how trackpad signatures look? Sign once on plain white paper with your favorite pen, import the photo, and remove uneven desk shadows locally in milliseconds.',
    why: 'Drawing with a mouse produces jagged scribbles, while cropping a phone photo manually leaves ugly gray paper boxes over PDF lines. InkSign uses a local 2D Summed-Area Table luminance filter to strip shadows cleanly, paired with a live Ink Weight slider and instant Archival Blue recoloring.',
    faqs: [
      ['What if my room lighting cast a shadow across the paper?', 'Our local adaptive integral-image filter calculates local paper brightness around every stroke, cleanly stripping uneven shadows without uploading your photo.'],
      ['Can I turn a black pen photo into blue wet ink?', 'Yes! Once extracted, click the Archival Blue color swatch to re-pigment your real handwriting instantly.'],
      ['Can I preview the extracted signature for free?', 'Yes — import, adjust the Ink Weight slider, and position your photo signature on your PDF for free before deciding whether to unlock Pro export.'],
    ],
  },
  {
    slug: 'initial-every-page-pdf',
    linkLabel: 'Initial Every Page of a PDF',
    eyebrow: 'Sign 20-Page Contracts in 10 Seconds',
    title: 'Add Handwritten Initials to Every Page of a PDF at Once · InkSign',
    description: 'Stop dragging initials onto 25 pages one by one. Handwrite your initials once and stamp them across every page of a lease, NDA, or real estate contract locally.',
    h1: 'Stamp Your Handwritten Initials on Every Page of a PDF in One Click',
    sub: 'Real estate disclosures, leases, and commercial contracts often require initials at the bottom of every single page. Write yours once and batch-apply across all pages.',
    why: 'Dragging and resizing an image box 25 times in Preview or Acrobat wastes time and looks sloppy. InkSign detects existing "Initials: ____" lines on each page (or mirrors your exact footer coordinates across every page) in a single click.',
    faqs: [
      ['What if the last page already has my full signature?', 'Every page\'s initial box stays individually draggable and deletable — click the "×" on any single page where you don\'t want initials.'],
      ['Can I save my initials for future contracts?', 'Yes. Click "Save Locally" while in Initials mode to store them in your browser\'s local vault.'],
      ['Are multi-page PDFs free for standard signing?', 'Clean vector PDF export has no page limit. Only one-click batch "Stamp on All Pages", photo extraction, and Scanned Mode require Pro.'],
    ],
  },
  {
    slug: 'sign-lease-agreement-pdf',
    linkLabel: 'Sign Rental Lease PDF',
    eyebrow: 'Built for Tenants & Independent Landlords',
    title: 'Sign & Initial Rental Lease Agreement PDF Locally · InkSign',
    description: 'Sign residential or commercial lease PDFs without a printer. Auto-detect Tenant vs. Landlord lines, initial every page, and export a clean or scanned-look PDF privately.',
    h1: 'Sign & Initial Your Rental Lease PDF — Private & Printer-Free',
    sub: 'Landlord emailed a 15-page PDF lease asking you to "print, initial each page, sign, and scan back"? Finish the entire lease in 60 seconds without leaving your browser.',
    why: 'Rental applications and leases contain sensitive personal addresses, employer details, and financial disclosures. InkSign keeps your lease 100% local, separates Tenant vs. Landlord signature lines, stamps page-footer initials, and exports realistic flatbed scans.',
    faqs: [
      ['My landlord sent a scanned image PDF with no selectable text. Will it work?', 'Yes. On scanned image PDFs, click any horizontal signature line and InkSign automatically detects the line angle and snaps your signature onto it.'],
      ['Can two roommates sign on the same device?', 'Yes! Click "+ Add 2nd Signature" in the signature panel to create separate handwritten signatures for Co-Tenant 1 and Co-Tenant 2.'],
      ['How much does Pro cost if I only sign one lease a year?', 'Grab the $4.99 one-time 7-Day Emergency Pass — cheaper than printing 15 pages at a copy shop, with zero recurring charges.'],
    ],
  },
  {
    slug: 'docusign-alternative-single-document',
    linkLabel: 'No-Subscription DocuSign Alternative',
    eyebrow: 'Zero Accounts · Zero Envelopes · Zero Monthly Fees',
    title: 'No-Subscription DocuSign Alternative for Single PDFs · InkSign',
    description: 'Need to sign a PDF someone emailed you without paying $15–$25/month for DocuSign? Sign unlimited vector PDFs free in your browser with zero account signup.',
    h1: 'Just Need to Sign a PDF Someone Sent You? Skip the Monthly Subscription.',
    sub: 'You shouldn\'t need a $180/year enterprise e-sign subscription or a cloud account just to sign and return a PDF attachment.',
    why: 'Enterprise e-signature platforms are built for corporate sales teams sending automated email envelopes — and punish individuals who simply need to sign an attached PDF. InkSign opens instantly with zero login, zero envelope caps, and zero cloud uploads.',
    faqs: [
      ['Is Clean Vector PDF signing genuinely free?', 'Yes. Handwrite your signature, dates, checkmarks, and text on unlimited pages and download a crisp vector PDF for $0 with no watermarks.'],
      ['When would I ever pay for InkSign Pro?', 'Only if you want our Realistic Print & Scan optics, paper-photo signature extraction, or one-click batch initials — available as a $4.99 7-day pass or $14.99 lifetime unlock.'],
      ['Does InkSign add an ugly audit stamp ID over my signature?', 'Never. Your signature looks like clean, authentic pen ink on paper.'],
    ],
  },
  {
    slug: 'smallpdf-esign-alternative-offline',
    linkLabel: 'Offline Smallpdf eSign Alternative',
    eyebrow: 'No Daily Task Caps · No Surprise Paywalls · 100% Local',
    title: 'Private Offline Alternative to Smallpdf eSign · InkSign',
    description: 'Tired of uploading private PDFs to cloud wrappers only to hit a $15/mo paywall? Sign PDFs locally in your browser with parametric ballpoint & fountain ink.',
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
    title: 'Sign PDF in Realistic Blue Ink (Ballpoint & Fountain Pen) · InkSign',
    description: 'Add an authentic Archival Blue wet-ink signature to any PDF. Choose parametric Ballpoint, Rollerball, or 26°-nib Fountain pen physics locally in your browser.',
    h1: 'Sign PDFs in Authentic Archival Blue Pen Ink',
    sub: 'Attorneys, notaries, and banks prefer blue ink because it distinguishes an original wet signature from a black-and-white photocopy.',
    why: 'Most built-in PDF viewers draw uniform, dead-flat black lines that scream "drawn with a mouse." InkSign models velocity-sensitive Ballpoint, Rollerball, and 26° angled Fountain nib strokes in true Archival Blue (#0D36A1), saved as lossless cubic Bezier curves or 240 DPI color scans.',
    faqs: [
      ['Can I switch pen styles or ink colors after signing?', 'Yes! InkSign stores raw pointer velocity and pressure samples separately from brush geometry — click Ballpoint, Rollerball, or Fountain anytime to restyle instantly.'],
      ['Does Office Color Scanner mode preserve blue ink?', 'Yes. Both Office Color Scanner and Home Flatbed presets preserve rich Archival Blue ink against warm scanned paper texture.'],
      ['Can I also sign in black ink?', 'Yes — switch between Archival Blue, Jet Black, and Executive Red in one click.'],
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

export function runSeoBuild() {
  const normalizeRootRelativeLinks = html =>
    html
      .replace(/(href|src)="\/(?!\/)/g, '$1="./')
      .replace(/href="\.\/"/g, 'href="./"');

  const syncRootPage = (fileName, canonicalPath) => {
    const p = join(ROOT, fileName);
    let content = normalizeRootRelativeLinks(readFileSync(p, 'utf8'))
      .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${SITE_CONFIG.siteUrl}${canonicalPath}">`)
      .replace(/mailto:[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, `mailto:${SITE_CONFIG.supportEmail}`)
      .replace(/>[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}<\/a>/g, `>${SITE_CONFIG.supportEmail}</a>`);
    writeFileSync(p, content, 'utf8');
    return content;
  };

  const baseHome = syncRootPage('index.html', '/');
  syncRootPage('pricing.html', '/pricing.html');
  syncRootPage('privacy.html', '/privacy.html');
  syncRootPage('terms.html', '/terms.html');
  syncRootPage('refund.html', '/refund.html');

// 1. Update root index.html guide links so all 10 pages are linked from homepage
const homeLinksHtml = `<section id="seoExtraSection" class="seo-guides-card">
      <div class="section-bar">
        <span class="mono-kicker">04 / POPULAR LOCAL SIGNING WORKFLOWS</span>
      </div>
      <div class="guide-links-grid">
        ${buildCrossLinksHtml('', './')}
      </div>
    </section>`;

const updatedHomeHtml = baseHome.replace(
  /<section id="seoExtraSection"[\s\S]*?<\/section>/,
  homeLinksHtml,
);
writeFileSync(join(ROOT, 'index.html'), updatedHomeHtml, 'utf8');

// 2. Generate each static SEO landing page directory
for (const page of SEO_PAGES) {
  const canonicalUrl = `${SITE_CONFIG.siteUrl}/${page.slug}/`;
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };

  const seoSectionHtml = `<section id="seoExtraSection" class="seo-guides-card">
      <div class="section-bar">
        <span class="mono-kicker">04 / WORKFLOW GUIDE &amp; FAQ</span>
      </div>
      <div class="seo-body-pad">
        <h2>Why Use InkSign for This Workflow?</h2>
        <p>${escapeHtml(page.why)}</p>
        <h2 class="mt-section">Frequently Asked Questions</h2>
        ${page.faqs
          .map(
            ([q, a]) => `<div class="faq-item">
          <h3>${escapeHtml(q)}</h3>
          <p>${escapeHtml(a)}</p>
        </div>`,
          )
          .join('\n        ')}
        <h2 class="mt-section">Related Private PDF Tools</h2>
      </div>
      <div class="guide-links-grid">
        ${buildCrossLinksHtml(page.slug, '../')}
      </div>
    </section>`;

  let html = updatedHomeHtml
    .replace(/(href|src)="\.\//g, '$1="../')
    .replace('<body>', '<body data-seo-page="1">')
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`)
    .replace(
      /<meta name="description" content="[^"]*">/,
      `<meta name="description" content="${escapeHtml(page.description)}">`,
    )
    .replace(
      /<link rel="canonical" href="[^"]*">/,
      `<link rel="canonical" href="${canonicalUrl}">\n  <script type="application/ld+json">${JSON.stringify(faqJsonLd)}</script>`,
    )
    .replace(
      /<div class="eyebrow-pill">[\s\S]*?<\/div>/,
      `<div class="eyebrow-pill">${escapeHtml(page.eyebrow)}</div>`,
    )
    .replace(
      /<h1 data-i18n="heroTitle">[\s\S]*?<\/h1>/,
      `<h1 data-i18n="heroTitle" data-seo-keep="1">${escapeHtml(page.h1)}</h1>`,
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

// 3. Generate sitemap.xml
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

// 4. Generate robots.txt
const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${SITE_CONFIG.siteUrl}/sitemap.xml
`;
writeFileSync(join(ROOT, 'robots.txt'), robotsTxt, 'utf8');

// 5. Generate llms.txt for Generative Engine Optimization (ChatGPT Search, Perplexity, Claude)
const llmsTxt = `# ${SITE_CONFIG.brand} — ${SITE_CONFIG.tagline}

> ${SITE_CONFIG.brand} (${SITE_CONFIG.siteUrl}) is a 100% client-side, zero-upload browser PDF & image signing studio built for freelancers, taxpayers, tenants, and small businesses who need authentic wet-ink signatures and realistic scanned-look PDFs without owning a printer or paying recurring DocuSign/Adobe subscriptions.

## Key Capabilities & Differentiators
- **100% Local Privacy (Strict CSP Sandbox)**: Enforces \`Content-Security-Policy: default-src 'none'; connect-src 'self'\`. Sensitive tax forms (IRS Form W-9, SSNs, EINs), NDAs, and leases never leave local browser RAM. Works completely offline in Airplane Mode.
- **Beat the "Wet-Signature" Bureaucracy Trap**: Extract a real ballpoint/fountain signature from a phone photo on white paper (using local 2D Summed-Area Table shadow removal) and export at 240 DPI in **Realistic Print & Scan Mode** (Office Color Scanner, Home Flatbed, or B&W Copier/Fax).
- **US/EU Form Intelligence**: Reads native PDF AcroForm widgets plus text-layer Signature lines, page-footer Initials (with one-click "Stamp Initials on All Pages"), MM/DD/YYYY & DD/MM/YYYY dates, and SSN/EIN prompts.
- **No-Subscription Pricing**:
  - **Free Tier ($0 forever)**: Unlimited pages Clean Digital Vector PDF signing & export with zero watermarks.
  - **7-Day Emergency Pass ($4.99 one-time)**: Full access to Realistic Print & Scan Mode, Paper Photo Wet-Ink Extractor, and One-Click All-Page Initials for 7 days. Never auto-renews.
  - **Lifetime Pro License ($14.99 one-time)**: Unlock all Pro features forever via an offline WebCrypto ECDSA license key. Backed by a 14-day money-back guarantee.

## Direct Workflow Entry Points
${SEO_PAGES.map(p => `- [${p.linkLabel}](${SITE_CONFIG.siteUrl}/${p.slug}/): ${p.description}`).join('\n')}
- [Pricing & Offline License Activation](${SITE_CONFIG.siteUrl}/pricing.html)
- [Zero-Upload Privacy Policy](${SITE_CONFIG.siteUrl}/privacy.html)
`;
writeFileSync(join(ROOT, 'llms.txt'), llmsTxt, 'utf8');

console.log(`Built ${SEO_PAGES.length} static SEO pages, sitemap.xml (${allUrls.length} URLs), robots.txt, and llms.txt.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSeoBuild();
}
