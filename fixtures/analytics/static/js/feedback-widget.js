// "Was this page helpful?" widget (category: functional).
// Renders under the article on load and again on every docs_page_view,
// because listed scripts do not rerun on in-portal navigation.
(function () {
  window.__qaFeedbackRenders = [];
  window.__qaFeedbackVotes = [];
  function render(source, pageLocation) {
    var article = document.querySelector('#nd-page');
    if (!article) return;
    var old = document.getElementById('qa-feedback');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'qa-feedback';
    box.dataset.page = pageLocation || location.href.split('#')[0];
    box.style.cssText = 'margin:32px 0;padding:12px;border:1px solid #ccc;border-radius:8px;font:14px sans-serif';
    box.innerHTML = 'Was this page helpful? <button type="button" data-vote="yes">Yes</button> <button type="button" data-vote="no">No</button>';
    box.addEventListener('click', function (e) {
      var vote = e.target && e.target.getAttribute('data-vote');
      if (!vote) return;
      window.__qaFeedbackVotes.push({ page: box.dataset.page, vote: vote });
      box.textContent = 'Thanks for your feedback!';
    });
    article.appendChild(box);
    window.__qaFeedbackRenders.push({ source: source, page: box.dataset.page });
  }
  render('load');
  window.apimatic.analytics.subscribe(function (e) {
    if (e.name === 'docs_page_view') setTimeout(function () { render('event', e.params.page_location); }, 50);
  });
})();
