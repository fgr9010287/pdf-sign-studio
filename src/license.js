// 100% Offline Cryptographic License Verifier (WebCrypto ECDSA P-256 + SHA-256)
// Zero network calls, zero third-party dependencies, works inside strict `connect-src 'self'` CSP.

const LICENSE_STORAGE_KEY = 'inksign.pro.license.v1';

// Default public key JWK (paired with `scripts/license-tool.mjs`; replace via `npm run license:keygen` for production)
export const DEFAULT_PUBLIC_JWK = {
  kty: 'EC',
  crv: 'P-256',
  x: 'BMapZ5_cWrMM29Fq_XBwafLkKdWGK15bJ1O7Ch5Sbb8',
  y: 'jjZ1__auRYNbK4kidaDsO_mIh9-hKy-zmbzl3-iyMlw',
  ext: true,
};

function base64UrlToBytes(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function getSubtleCrypto() {
  return globalThis.crypto?.subtle ?? null;
}

/**
 * Verifies a signed offline license token of format:
 *   INKSIGN1.<payload_base64url>.<raw_p256_sig_base64url>
 * Payload JSON schema: { v: 1, tier: '7d' | 'life', exp: unixSeconds | 0, id: string }
 */
export async function verifyLicenseToken(rawToken, publicJwk = DEFAULT_PUBLIC_JWK, nowSec = Math.floor(Date.now() / 1000)) {
  const trimmed = String(rawToken || '').trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== 'INKSIGN1') {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  let payload;
  let sigBytes;
  try {
    const payloadText = new TextDecoder().decode(base64UrlToBytes(parts[1]));
    payload = JSON.parse(payloadText);
    sigBytes = base64UrlToBytes(parts[2]);
  } catch {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  if (!payload || (payload.tier !== '7d' && payload.tier !== 'life') || sigBytes.byteLength !== 64) {
    return { valid: false, reason: 'INVALID_PAYLOAD' };
  }

  const subtle = getSubtleCrypto();
  if (!subtle) {
    return { valid: false, reason: 'CRYPTO_UNAVAILABLE' };
  }

  try {
    const pubKey = await subtle.importKey(
      'jwk',
      publicJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const ok = await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sigBytes,
      signedData,
    );
    if (!ok) return { valid: false, reason: 'BAD_SIGNATURE' };
  } catch {
    return { valid: false, reason: 'BAD_SIGNATURE' };
  }

  if (payload.exp && payload.exp > 0 && nowSec > payload.exp) {
    return { valid: false, reason: 'EXPIRED', payload };
  }

  return {
    valid: true,
    tier: payload.tier,
    exp: payload.exp || 0,
    id: payload.id || '',
    token: trimmed,
  };
}

export async function loadActiveLicense(publicJwk = DEFAULT_PUBLIC_JWK) {
  try {
    const saved = globalThis.localStorage?.getItem(LICENSE_STORAGE_KEY);
    if (!saved) return { active: false };
    const res = await verifyLicenseToken(saved, publicJwk);
    if (!res.valid) {
      if (res.reason === 'EXPIRED') return { active: false, expired: true };
      return { active: false };
    }
    return {
      active: true,
      tier: res.tier,
      exp: res.exp,
      id: res.id,
      token: res.token,
    };
  } catch {
    return { active: false };
  }
}

export async function activateLicenseToken(rawToken, publicJwk = DEFAULT_PUBLIC_JWK) {
  const res = await verifyLicenseToken(rawToken, publicJwk);
  if (!res.valid) return res;
  try {
    globalThis.localStorage?.setItem(LICENSE_STORAGE_KEY, res.token);
  } catch {}
  return res;
}

export function clearSavedLicense() {
  try {
    globalThis.localStorage?.removeItem(LICENSE_STORAGE_KEY);
  } catch {}
}
