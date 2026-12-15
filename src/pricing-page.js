import { SITE_CONFIG, buildWaitlistMailto, captureFirstTouchAttribution, decorateCheckoutUrl } from './site-config.js';
import {
  loadActiveLicense,
  activateLicenseToken,
  grantEarlyAccessPass,
  consumeUrlLicenseParam,
  clearSavedLicense,
} from './license.js';

const $ = id => document.getElementById(id);
const isEarlyMode = SITE_CONFIG.billingMode === 'early_access';
captureFirstTouchAttribution();
const waitlistHref = buildWaitlistMailto();

if ($('pricingWaitlistTopBtn')) $('pricingWaitlistTopBtn').href = waitlistHref;

if (isEarlyMode) {
  $('checkout7dBtn').href = './';
  $('checkout7dBtn').textContent = 'Unlock Free Early Access →';
  $('checkout7dBtn').onclick = async e => {
    e.preventDefault();
    grantEarlyAccessPass(SITE_CONFIG.earlyAccessDays || 14);
    await syncStatus();
  };
  $('checkoutLifeBtn').href = waitlistHref;
  $('checkoutLifeBtn').removeAttribute('target');
  $('checkoutLifeBtn').textContent = 'Join Waitlist (50% Off Launch) →';
} else {
  $('checkout7dBtn').href = decorateCheckoutUrl(SITE_CONFIG.creem.pass7dUrl, '7d');
  $('checkout7dBtn').target = '_blank';
  $('checkout7dBtn').rel = 'noopener';
  $('checkout7dBtn').textContent = `Buy 7-Day Pass (${SITE_CONFIG.pricing.pass7d.price}) →`;

  $('checkoutLifeBtn').href = decorateCheckoutUrl(SITE_CONFIG.creem.lifetimeUrl, 'life');
  $('checkoutLifeBtn').target = '_blank';
  $('checkoutLifeBtn').rel = 'noopener';
  $('checkoutLifeBtn').textContent = `Buy Lifetime Pro (${SITE_CONFIG.pricing.lifetime.price}) →`;
}

if ($('pricingGrantEaBtn')) {
  $('pricingGrantEaBtn').onclick = async () => {
    grantEarlyAccessPass(SITE_CONFIG.earlyAccessDays || 14);
    await syncStatus();
  };
}

async function syncStatus() {
  const st = await loadActiveLicense();
  const box = $('pricingActiveBanner');
  const eaBanner = $('pricingEarlyBanner');
  if (st.active) {
    box.hidden = false;
    if (eaBanner) eaBanner.hidden = true;
    const expStr =
      st.tier === 'ea' && st.exp
        ? `Early Access Launch Pass active until ${new Date(st.exp * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
        : st.exp
          ? `7-Day Pass active until ${new Date(st.exp * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
          : 'Lifetime Pro License active on this browser';
    $('pricingActiveText').textContent = `✦ ${expStr} — return to the Studio anytime to export.`;
  } else {
    box.hidden = true;
    if (eaBanner) eaBanner.hidden = !isEarlyMode;
  }
}

$('pricingActivateBtn').onclick = async () => {
  const raw = $('pricingLicenseInput').value.trim();
  const msg = $('pricingLicenseMsg');
  msg.classList.remove('is-err');
  const res = await activateLicenseToken(raw);
  if (!res.valid) {
    msg.classList.add('is-err');
    msg.textContent =
      res.reason === 'EXPIRED'
        ? 'This 7-Day Pass has expired.'
        : res.reason === 'BAD_SIGNATURE'
          ? 'Invalid license signature. Check that you copied the full key.'
          : 'Invalid key format. Keys start with INKSIGN1.';
    return;
  }
  $('pricingLicenseInput').value = '';
  msg.textContent = 'License activated in local browser storage!';
  await syncStatus();
};

$('pricingRemoveKeyBtn').onclick = async () => {
  clearSavedLicense();
  await syncStatus();
};

(async () => {
  await consumeUrlLicenseParam();
  await syncStatus();
})();
