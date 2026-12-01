// Version switcher (category: functional). Pattern: payquicker version-switcher.js.
// Adds a <select> to the portal header and reads the version list from static/versions.json.
(function () {
  var self = document.currentScript && document.currentScript.src;
  var versionsUrl = self ? new URL('../versions.json', self).href : '/versions.json';
  window.__qaVersionSwitcher = { versionsUrl: versionsUrl, versions: null, error: null };
  function inject(versions) {
    var row = document.querySelector('#nd-subnav > div');
    if (!row || document.getElementById('qa-version-select')) return;
    var sel = document.createElement('select');
    sel.id = 'qa-version-select';
    sel.setAttribute('aria-label', 'API version');
    versions.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = 'v' + v; sel.appendChild(o); });
    sel.onchange = function () { window.__qaVersionSwitcher.requested = sel.value; };
    row.appendChild(sel);
  }
  fetch(versionsUrl).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (v) { window.__qaVersionSwitcher.versions = v; inject(v); })
    .catch(function (e) { window.__qaVersionSwitcher.error = String(e); inject(['current']); });
})();
