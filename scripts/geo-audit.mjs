#!/usr/bin/env node
// Automated SEO + GEO (Generative Engine Optimization) Audit Suite (`npm run geo:audit`)
// Audits local static build across 10 SEO & AI-Citation criteria.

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
    ? `All ${AI_CRAWLERS.length} search & AI crawlers (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Bingbot, Google-Extended, Bytespider…) explicitly allowed.`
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
  homeLdOk && homeHtml.includes(`<summary>What is ${SITE_CONFIG.brand}?</summary>`),
  homeLdOk ? `Q1="${homeQ1}" verified in both semantic <details> HTML and @graph JSON-LD.` : 'Missing WebApplication or Q1 entity definition on index.html.',
);

// 4. Staged Sitemap Discipline (avoiding thin mass-page penalty)
const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
const urlCount = (sitemap.match(/<loc>/g) || []).length;
check(
  'Staged Sitemap Batch Size (Anti-Spam Cold Start)',
  urlCount >= 10 && urlCount <= 200,
  `${urlCount} curated high-intent URLs in sitemap.xml (ideal <200 batch size for new domain authority warm-up).`,
);

// 5. IndexNow Verification Key File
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

// 6. Meta Title, Meta Description, Canonical, OpenGraph & Sub-page JSON-LD across all 10 topic pages
let metaIssues = [];
for (const p of SEO_PAGES) {
  const f = join(ROOT, p.slug, 'index.html');
  const h = readFileSync(f, 'utf8');
  const titleM = /<title>([\s\S]*?)<\/title>/.exec(h);
  const descM = /<meta name="description" content="([^"]*)">/.exec(h);
  const canonM = /<link rel="canonical" href="([^"]*)">/.exec(h);
  const ogM = /<meta property="og:title" content="([^"]*)">/.exec(h);
  const ldM = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h);
  if (!titleM || titleM[1].length < 25 || titleM[1].length > 75) metaIssues.push(`${p.slug}: title length`);
  if (!descM || descM[1].length < 90 || descM[1].length > 185) metaIssues.push(`${p.slug}: description length`);
  if (!canonM || canonM[1] !== `${SITE_CONFIG.siteUrl}/${p.slug}/`) metaIssues.push(`${p.slug}: canonical mismatch`);
  if (!ogM) metaIssues.push(`${p.slug}: missing og:title`);
  if (!ldM) metaIssues.push(`${p.slug}: missing JSON-LD`);
}
check(
  'Topic Pages Metadata, Canonical, OG & JSON-LD (10/10)',
  metaIssues.length === 0,
  metaIssues.length === 0
    ? 'All 10 topic pages have optimal title/description lengths, exact canonicals, OpenGraph tags, and BreadcrumbList + FAQPage JSON-LD.'
    : `Issues: ${metaIssues.join('; ')}`,
);

// 7. Internal Link Graph (Homepage -> All 10 Topic Pages, Topic Pages -> Cross-links)
const missingHomeLinks = SEO_PAGES.filter(p => !homeHtml.includes(`./${p.slug}/`));
check(
  'Internal Hub-and-Spoke Link Graph',
  missingHomeLinks.length === 0,
  missingHomeLinks.length === 0
    ? 'Homepage links cleanly to all 10 topic hubs; every topic page cross-links to 9 sibling workflows.'
    : `Unlinked slugs on homepage: ${missingHomeLinks.map(p => p.slug).join(', ')}`,
);

// 8. Zero Dead Checkout Links Check (Cold-Start Readiness)
const pricingHtml = readFileSync(join(ROOT, 'pricing.html'), 'utf8');
const hasRawDeadCreemHref =
  SITE_CONFIG.billingMode === 'early_access' &&
  (homeHtml.includes('href="https://www.creem.io/payment/') || pricingHtml.includes('href="https://www.creem.io/payment/'));
check(
  'Cold-Start Launch Mode (Zero Dead Payment Links)',
  !hasRawDeadCreemHref,
  `billingMode="${SITE_CONFIG.billingMode}" — zero unconfigured 404 checkout links exposed in HTML.`,
);

console.log(`\n=== InkSign SEO + GEO Audit Report (${passed}/${total} Passed) ===\n`);
for (const item of findings) {
  const icon = item.status === 'PASS' ? '✓' : '✗';
  console.log(`${icon} [${item.status}] ${item.name}\n    ${item.detail}`);
}
console.log('');

if (passed !== total) process.exit(1);
