import { SITE_CONFIG } from './site-config.js';
import { loadActiveLicense, activateLicenseToken, clearSavedLicense } from './license.js';

const $ = id => document.getElementById(id);

$('checkout7dBtn').href = SITE_CONFIG.creem.pass7dUrl;
$('checkoutLifeBtn').href = SITE_CONFIG.creem.lifetimeUrl;

async function syncStatus() {
  const st = await loadActiveLicense();
  const box = $('pricingActiveBanner');
  if (st.active) {
    box.hidden = false;
    const expStr = st.exp
      ? `7-Day Pass active until ${new Date(st.exp * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
      : 'Lifetime Pro License active on this browser';
    $('pricingActiveText').textContent = `✦ ${expStr} — return to the Studio anytime to export.`;
  } else {
    box.hidden = true;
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

syncStatus();
