// Optional 55-line Cloudflare Worker for Automated Creem.io Webhook Fulfillment
// Deploy on Cloudflare Workers (Free tier: 100,000 req/day) when ready to automate license delivery.
// Secrets to configure in Cloudflare Dashboard:
//   CREEM_WEBHOOK_SECRET : Your Creem webhook signing secret
//   LICENSE_PRIVATE_JWK  : Contents of `.keys/private.jwk.json`

function toBase64Url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function verifyCreemHmac(rawBody, signatureHex, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const sigBytes = new Uint8Array((signatureHex.match(/.{1,2}/g) || []).map(b => parseInt(b, 16)));
  return crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(rawBody));
}

async function mintLicenseToken(tier, privateJwkJson) {
  const privKey = await crypto.subtle.importKey(
    'jwk',
    JSON.parse(privateJwkJson),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = tier === '7d' ? nowSec + 7 * 86400 : 0;
  const id = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, '0')).join('');
  const body = toBase64Url(new TextEncoder().encode(JSON.stringify({ v: 1, tier, exp, id })));
  const input = new TextEncoder().encode(`INKSIGN1.${body}`);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privKey, input));
  return `INKSIGN1.${body}.${toBase64Url(sig)}`;
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('InkSign License Worker Ready', { status: 200 });
    const rawBody = await request.text();
    const sig = request.headers.get('creem-signature') || '';

    if (env.CREEM_WEBHOOK_SECRET) {
      const ok = await verifyCreemHmac(rawBody, sig, env.CREEM_WEBHOOK_SECRET);
      if (!ok) return new Response('Invalid signature', { status: 401 });
    }

    const event = JSON.parse(rawBody);
    if (event.eventType !== 'checkout.completed') {
      return Response.json({ received: true });
    }

    const prodName = `${event?.object?.product?.name || ''} ${event?.object?.product?.id || ''}`.toLowerCase();
    const tier = prodName.includes('7d') || prodName.includes('pass') ? '7d' : 'life';
    const licenseKey = await mintLicenseToken(tier, env.LICENSE_PRIVATE_JWK);

    // Return or forward via Resend/Postmark email API to event.object.customer.email
    return Response.json({ ok: true, tier, licenseKey, email: event?.object?.customer?.email || null });
  },
};
