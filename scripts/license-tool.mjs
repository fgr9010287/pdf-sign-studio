#!/usr/bin/env node
// Offline ECDSA P-256 License Keypair & Token Minting CLI for InkSign
// Usage:
//   node scripts/license-tool.mjs keygen               # Generates .keys/private.jwk.json & updates DEFAULT_PUBLIC_JWK in src/license.js
//   node scripts/license-tool.mjs mint --tier life     # Mints a Lifetime Pro token
//   node scripts/license-tool.mjs mint --tier 7d       # Mints a 7-Day Emergency Pass token

import { webcrypto, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { subtle } = webcrypto;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const KEYS_DIR = join(ROOT, '.keys');
const PRIV_PATH = join(KEYS_DIR, 'private.jwk.json');
const LICENSE_JS_PATH = join(ROOT, 'src', 'license.js');

function bytesToBase64Url(bytes) {
  return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function generateLicenseKeyPair() {
  const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const privateJwk = await subtle.exportKey('jwk', kp.privateKey);
  const publicJwk = await subtle.exportKey('jwk', kp.publicKey);
  return { privateJwk, publicJwk };
}

export async function signLicensePayload(payload, privateJwk) {
  const privKey = await subtle.importKey('jwk', privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const header = 'INKSIGN1';
  const body = bytesToBase64Url(Buffer.from(JSON.stringify(payload), 'utf8'));
  const signingInput = new TextEncoder().encode(`${header}.${body}`);
  const sigBuf = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privKey, signingInput);
  return `${header}.${body}.${bytesToBase64Url(new Uint8Array(sigBuf))}`;
}

async function runCli() {
  const [, , cmd, ...args] = process.argv;

  if (cmd === 'keygen') {
    const { privateJwk, publicJwk } = await generateLicenseKeyPair();
    mkdirSync(KEYS_DIR, { recursive: true });
    writeFileSync(PRIV_PATH, JSON.stringify(privateJwk, null, 2) + '\n', { mode: 0o600 });

    const pubSnippet = `export const DEFAULT_PUBLIC_JWK = {\n  kty: 'EC',\n  crv: 'P-256',\n  x: '${publicJwk.x}',\n  y: '${publicJwk.y}',\n  ext: true,\n};`;
    const src = readFileSync(LICENSE_JS_PATH, 'utf8');
    const updated = src.replace(/export const DEFAULT_PUBLIC_JWK = \{[\s\S]*?\};/, pubSnippet);
    writeFileSync(LICENSE_JS_PATH, updated, 'utf8');

    console.log('Generated new ECDSA P-256 keypair:');
    console.log(`  Private key (gitignored): ${PRIV_PATH}`);
    console.log(`  Public key embedded into: ${LICENSE_JS_PATH}`);
    return;
  }

  if (cmd === 'mint') {
    if (!existsSync(PRIV_PATH)) {
      console.error('Missing .keys/private.jwk.json — run `npm run license:keygen` first.');
      process.exit(1);
    }
    const tierIdx = args.indexOf('--tier');
    const tier = tierIdx >= 0 ? args[tierIdx + 1] : 'life';
    if (tier !== '7d' && tier !== 'life') {
      console.error('Invalid --tier. Expected "7d" or "life".');
      process.exit(1);
    }
    const daysIdx = args.indexOf('--days');
    const days = daysIdx >= 0 ? Number(args[daysIdx + 1]) : 7;
    const nowSec = Math.floor(Date.now() / 1000);
    const exp = tier === '7d' ? nowSec + Math.round(days * 86400) : 0;
    const id = randomBytes(4).toString('hex');

    const privateJwk = JSON.parse(readFileSync(PRIV_PATH, 'utf8'));
    const token = await signLicensePayload({ v: 1, tier, exp, id }, privateJwk);
    console.log(token);
    return;
  }

  console.log('Usage:\n  node scripts/license-tool.mjs keygen\n  node scripts/license-tool.mjs mint --tier <7d|life>');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runCli();
}
