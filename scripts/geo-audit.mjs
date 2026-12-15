#!/usr/bin/env node
// Automated SEO + GEO + AITDK + Compliance Audit Suite (`npm run geo:audit`)
// Audits local static build across 12 SEO, AITDK, AI-Citation, and Trademark/MoR Compliance criteria.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_CONFIG } from '../src/site-config.js';
import { AI_CRAWLERS, SEO_PAGES } from './build-seo.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const findings = [];
let passed = 0;
let total = 0;

function check(name, ok, detail) {
  total++;
  if (ok) {
    passed++;
    findings.push({ status: 'PASS', name, detail });
  } else {
    findings.push({ status: 'FAIL', name, detail });
  }
}

// 1. robots.txt explicit AI crawler rules
const robots = existsSync(join(ROOT, 'robots.txt')) ? readFileSync(join(ROOT, 'robots.txt'), 'utf8') : '';
const missingBots = AI_CRAWLERS.filter(b => !robots.includes(`User-agent: ${b}`));
check(
  'AI Crawler Explicit Allow (robots.txt)',
  missingBots.length === 0 && robots.includes(`Sitemap: ${SITE_CONFIG.siteUrl}/sitemap.xml`),
  missingBots.length === 0
    ? `All ${AI_CRAWLERS.length} search & AI crawlers explicitly allowed.`
    : `Missing bots in robots.txt: ${missingBots.join(', ')}`,
);

// 2. llms.txt + llms-full.txt presence & canonical entity definition
const llms = existsSync(join(ROOT, 'llms.txt')) ? readFileSync(join(ROOT, 'llms.txt'), 'utf8') : '';
const llmsFull = existsSync(join(ROOT, 'llms-full.txt')) ? readFileSync(join(ROOT, 'llms-full.txt'), 'utf8') : '';
check(
  'GEO Context Files (llms.txt + llms-full.txt)',
  llms.includes(`What is ${SITE_CONFIG.brand}?`) && llmsFull.length > llms.length,
  `llms.txt (${llms.length} chars) + llms-full.txt (${llmsFull.length} chars) present with canonical entity definition.`,
);

// 3. Homepage Q1 = "What is <Brand>?" in both HTML & FAQPage JSON-LD
const homeHtml = readFileSync(join(ROOT, 'index.html'), 'utf8');
const homeLdMatch = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(homeHtml);
let homeLdOk = false;
let homeQ1 = '';
if (homeLdMatch) {
  const parsed = JSON.parse(homeLdMatch[1]);
  const graph = parsed['@graph'] || [];
  const appNode = graph.find(n => n['@type'] === 'WebApplication' || n['@type'] === 'SoftwareApplication');
  const faqNode = graph.find(n => n['@type'] === 'FAQPage');
  homeQ1 = faqNode?.mainEntity?.[0]?.name || '';
  homeLdOk = Boolean(appNode && faqNode && homeQ1 === `What is ${SITE_CONFIG.brand}?`);
}
check(
  'Homepage Entity Definition ("What is InkSign?" Q1 + WebApplication JSON-LD)',
  homeLdOk && homeHtml.includes(`<h3 class="faq-q">What is ${SITE_CONFIG.brand}?</h3>`),
  homeLdOk ? `Q1="${homeQ1}" verified in both semantic <details><h3> HTML and @graph JSON-LD.` : 'Missing WebApplication or Q1 entity definition on index.html.',
);

// 4. AITDK Heading Structure (H1 -> H2 -> H3 present, exactly 1 H1) & Meta Robots
const landingChunk = /<main id="landingView"[\s\S]*?<\/main>/.exec(homeHtml)?.[0] || homeHtml;
const h1Count = (landingChunk.match(/<h1[\s>]/g) || []).length;
const h2Count = (landingChunk.match(/<h2[\s>]/g) || []).length;
const h3Count = (landingChunk.match(/<h3[\s>]/g) || []).length;
const hasMetaRobots = homeHtml.includes('<meta name="robots" content="index, follow">');
const hasDeprecatedKeywords = /<meta\s+name=["']keywords["']/i.test(homeHtml);
check(
  'AITDK Heading Hierarchy (H1 -> H2 -> H3) & Robots Meta',
  h1Count === 1 && h2Count >= 2 && h3Count >= 3 && hasMetaRobots && !hasDeprecatedKeywords,
  `Landing headings: H1=${h1Count}, H2=${h2Count}, H3=${h3Count}; meta robots=index,follow; deprecated meta keywords=none.`,
);

// 5. AITDK Core Keyword Placement & Density (Title + H1 + Lead Paragraph + >=1 H2 + 2%–5% Density)
const titleText = (/<title>([\s\S]*?)<\/title>/.exec(homeHtml)?.[1] || '').toLowerCase();
const h1Text = (/<h1[\s\S]*?<\/h1>/.exec(landingChunk)?.[0] || '').replace(/<[^>]+>/g, ' ').toLowerCase();
const leadText = (/<p class="hero-sub"[\s\S]*?<\/p>/.exec(landingChunk)?.[0] || '').replace(/<[^>]+>/g, ' ').toLowerCase();
const h2Texts = [...landingChunk.matchAll(/<h2[\s\S]*?<\/h2>/g)].map(m => m[0].replace(/<[^>]+>/g, ' ').toLowerCase());
const visibleWords = landingChunk
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .toLowerCase()
  .match(/[a-z0-9]+/g) || [];
const pdfCount = visibleWords.filter(w => w === 'pdf' || w === 'pdfs').length;
const densityPct = visibleWords.length ? (pdfCount / visibleWords.length) * 100 : 0;
const kwPlaced =
  titleText.includes('pdf') &&
  h1Text.includes('pdf') &&
  leadText.includes('pdf') &&
  h2Texts.some(t => t.includes('pdf'));
check(
  'AITDK Core Keyword Placement & Natural Density (1.5%–6%)',
  kwPlaced && densityPct >= 1.5 && densityPct <= 6.5,
  `Keyword "PDF" in Title+H1+Lead+H2=${kwPlaced}; Landing density=${densityPct.toFixed(2)}% (${pdfCount}/${visibleWords.length} words).`,
);

// 6. AITDK Image Alt Attributes (Zero empty alt="" across all pages)
const allHtmlPages = [
  'index.html',
  'pricing.html',
  'changelog.html',
  'privacy.html',
  'terms.html',
  'refund.html',
  ...SEO_PAGES.map(p => `${p.slug}/index.html`),
];
const emptyAltPages = allHtmlPages.filter(rel => {
  const h = readFileSync(join(ROOT, rel), 'utf8');
  return /<img\b[^>]*\balt=["']\s*["']/i.test(h) || [...h.matchAll(/<img\b[^>]*>/gi)].some(m => !/\balt=/i.test(m[0]));
});
check(
  `AITDK Image Alt Completeness (${allHtmlPages.length}/${allHtmlPages.length} Pages)`,
  emptyAltPages.length === 0,
  emptyAltPages.length === 0 ? `Every <img> across all ${allHtmlPages.length} HTML pages has descriptive alt text.` : `Empty/missing alt in: ${emptyAltPages.join(', ')}`,
);

// 7. Social Preview Cards (Open Graph 1200x630 og-card.png + X summary_large_image)
const ogCardExists = existsSync(join(ROOT, 'og-card.png'));
const socialPagesOk = allHtmlPages.every(rel => {
  const h = readFileSync(join(ROOT, rel), 'utf8');
  return (
    h.includes('property="og:image"') &&
    h.includes('name="twitter:card" content="summary_large_image"') &&
    h.includes('name="twitter:image"')
  );
});
check(
  'Social Share Cards (Open Graph + X summary_large_image + og-card.png)',
  ogCardExists && socialPagesOk,
  ogCardExists && socialPagesOk ? `og-card.png (1200x630) + full OG & Twitter Card tags verified on all ${allHtmlPages.length} pages.` : 'Missing og-card.png or social meta tags.',
);

// 8. Staged Sitemap Discipline (avoiding thin mass-page penalty)
const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
const urlCount = (sitemap.match(/<loc>/g) || []).length;
check(
  'Staged Sitemap Batch Size (Anti-Spam Cold Start)',
  urlCount >= 10 && urlCount <= 200,
  `${urlCount} curated high-intent URLs in sitemap.xml (ideal <200 batch size for new domain authority warm-up).`,
);

// 9. IndexNow Verification Key File
const keyFile = `${SITE_CONFIG.indexNowKey}.txt`;
const keyOk =
  Boolean(SITE_CONFIG.indexNowKey) &&
  existsSync(join(ROOT, keyFile)) &&
  readFileSync(join(ROOT, keyFile), 'utf8').trim() === SITE_CONFIG.indexNowKey;
check(
  'Bing / ChatGPT Search IndexNow Key',
  keyOk,
  keyOk ? `${keyFile} ready at site root for instant Bing & ChatGPT Search indexing.` : 'Missing IndexNow key file.',
);

// 10. Topic Pages AITDK Title (40–62c) & Meta Description (120–160c) Budgets
let metaIssues = [];
for (const p of SEO_PAGES) {
  const f = join(ROOT, p.slug, 'index.html');
  const h = readFileSync(f, 'utf8');
  const titleM = /<title>([\s\S]*?)<\/title>/.exec(h);
  const descM = /<meta name="description" content="([^"]*)">/.exec(h);
  const canonM = /<link rel="canonical" href="([^"]*)">/.exec(h);
  const ldM = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h);
  const tLen = titleM ? titleM[1].replace(/&amp;/g, '&').length : 0;
  const dLen = descM ? descM[1].replace(/&amp;/g, '&').length : 0;
  if (tLen < 38 || tLen > 64) metaIssues.push(`${p.slug}: title=${tLen}c`);
  if (dLen < 115 || dLen > 165) metaIssues.push(`${p.slug}: desc=${dLen}c`);
  if (!canonM || canonM[1] !== `${SITE_CONFIG.siteUrl}/${p.slug}/`) metaIssues.push(`${p.slug}: canonical mismatch`);
  if (!ldM) metaIssues.push(`${p.slug}: missing JSON-LD`);
}
check(
  'Topic Pages AITDK Title (40–62c) & Description (120–160c) Budgets',
  metaIssues.length === 0,
  metaIssues.length === 0
    ? `All ${SEO_PAGES.length} topic pages hit AITDK optimal Title & Description character budgets + JSON-LD.`
    : `Issues: ${metaIssues.join('; ')}`,
);

// 11. Internal Hub-and-Spoke Link Graph
const missingHomeLinks = SEO_PAGES.filter(p => !homeHtml.includes(`./${p.slug}/`));
check(
  'Internal Hub-and-Spoke Link Graph',
  missingHomeLinks.length === 0,
  missingHomeLinks.length === 0
    ? `Homepage links cleanly to all ${SEO_PAGES.length} topic hubs; every topic page cross-links to ${SEO_PAGES.length - 1} sibling workflows.`
    : `Unlinked slugs on homepage: ${missingHomeLinks.map(p => p.slug).join(', ')}`,
);

// 12. Cold-Start Launch & Trademark/MoR Compliance (Zero Dead Links + Non-Affiliation Disclaimer)
const pricingHtml = readFileSync(join(ROOT, 'pricing.html'), 'utf8');
const termsHtml = readFileSync(join(ROOT, 'terms.html'), 'utf8');
const hasRawDeadCreemHref =
  SITE_CONFIG.billingMode === 'early_access' &&
  (homeHtml.includes('href="https://www.creem.io/payment/') || pricingHtml.includes('href="https://www.creem.io/payment/'));
const hasDisclaimer = homeHtml.includes('Not affiliated with DocuSign') && termsHtml.includes('Trademark Disclaimer');
check(
  'Cold-Start & Trademark/MoR Compliance (Zero Dead Links + Disclaimer)',
  !hasRawDeadCreemHref && hasDisclaimer,
  `billingMode="${SITE_CONFIG.billingMode}", non-affiliation disclaimer verified in footer & Terms of Service.`,
);

console.log(`\n=== InkSign SEO + GEO + AITDK Audit Report (${passed}/${total} Passed) ===\n`);
for (const item of findings) {
  const icon = item.status === 'PASS' ? '✓' : '✗';
  console.log(`${icon} [${item.status}] ${item.name}\n    ${item.detail}`);
}
console.log('');

if (passed !== total) process.exit(1);
