// Consent banner (category: necessary). Pattern: Cookiebot/OneTrust/Klaro-style.
// Stores the answer, re-reports it on every page load via gtag('consent','update').
// Test knobs (localStorage): qa_consent_delay = ms before re-reporting; qa_consent_own_default = granted|denied
(function () {
  var KEY = 'qa_consent';
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.__qaConsentUpdates = [];

  var ownDefault = get('qa_consent_own_default');
  if (ownDefault) {
    gtag('consent', 'default', { ad_storage: ownDefault, ad_user_data: ownDefault, ad_personalization: ownDefault, analytics_storage: ownDefault, wait_for_update: 500 });
  }

  function apply(v) {
    gtag('consent', 'update', { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
    window.__qaConsentUpdates.push({ value: v, atMs: Math.round(performance.now()) });
  }
  function hide() { var b = document.getElementById('qa-consent-banner'); if (b) b.remove(); }
  window.saveConsent = function (granted) {
    var v = granted ? 'granted' : 'denied';
    try { localStorage.setItem(KEY, v); } catch (e) {}
    apply(v); hide();
  };
  function showBanner() {
    var b = document.createElement('div');
    b.id = 'qa-consent-banner';
    b.setAttribute('role', 'dialog');
    b.setAttribute('aria-label', 'Cookie consent');
    b.style.cssText = 'position:fixed;bottom:16px;left:16px;right:16px;z-index:9999;padding:16px;background:#111;color:#fff;border-radius:8px;display:flex;gap:8px;align-items:center;font:14px sans-serif';
    b.innerHTML = '<span style="flex:1">We use cookies to measure how these docs are used.</span>' +
      '<button id="qa-consent-reject" type="button">Reject</button><button id="qa-consent-accept" type="button">Accept</button>';
    b.querySelector('#qa-consent-accept').onclick = function () { window.saveConsent(true); };
    b.querySelector('#qa-consent-reject').onclick = function () { window.saveConsent(false); };
    document.body.appendChild(b);
  }

  var stored = get(KEY);
  if (stored) {
    var delay = Number(get('qa_consent_delay') || 0);
    if (delay) setTimeout(function () { apply(stored); }, delay); else apply(stored);
  } else {
    showBanner();
  }
})();
