// Records every portal event (category: functional). The main hook for assertions:
// window.__qaEvents (events), __qaRecorderRuns (how often it ran), __qaLoadOrder (script order).
(function () {
  window.__qaLoadOrder = window.__qaLoadOrder || [];
  window.__qaLoadOrder.push('qa-recorder');
  window.__qaRecorderRuns = (window.__qaRecorderRuns || 0) + 1;
  window.__qaEvents = [];
  window.__qaUnsubscribe = window.apimatic.analytics.subscribe(function (e) {
    window.__qaEvents.push(e);
    console.log('[qa-recorder]', e.name, JSON.stringify(e.params));
  });
})();
