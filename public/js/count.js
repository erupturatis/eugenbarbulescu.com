(() => {
  if (location.hostname !== 'eugenbarbulescu.com' || navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      navigator.webdriver || /HeadlessChrome/i.test(navigator.userAgent)) return;
  const social = new Map([
    ['x.com','x'], ['www.youtube.com','youtube'], ['github.com','github'], ['www.linkedin.com','linkedin']
  ]);
  const sources = new Map([...social, ['t.co','x'], ['twitter.com','x'], ['youtu.be','youtube'],
    ['news.ycombinator.com','hn'], ['www.google.com','google'], ['reddit.com','reddit'],
    ['www.reddit.com','reddit'], ['old.reddit.com','reddit'], ['out.reddit.com','reddit'], [location.hostname,'internal']]);
  const tag = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
  const tags = new Map(['x','reddit','hn','youtube','github','linkedin','google'].map(s => [s,s]));
  tags.set('twitter','x');
  tags.set('hackernews','hn');
  const source = tags.get(tag) || (document.referrer ? sources.get(new URL(document.referrer).hostname) || 'other' : 'direct');
  const page = () => ({
    '/':'home', '/about/':'about', '/work/':'work', '/work/linear-algebra/':'playground'
  })[location.pathname] || (location.pathname.startsWith('/blog/') ? 'article' : 'project');
  function count(event) {
    // Recheck on every event so changing the dashboard setting also affects open tabs.
    try {
      if (localStorage.getItem('site:excludeVisits') === '1') return;
    } catch {
      return; // Cannot check the preference in a storage-restricted browser.
    }
    const params = new URLSearchParams({source, page: page(), event});
    fetch('/api/count?' + params, {method:'POST', credentials:'omit', referrerPolicy:'origin', keepalive:true}).catch(() => {});
  }
  count('view');
  if (page() === 'playground') {
    document.addEventListener('playground:interact', () => count('interact'), {once:true});
    document.addEventListener('playground:copy', () => count('copy'));
  }
  // Only send fixed labels. Never include a URL, a button's text or a user's input.
  const destinations = new Map([
    ['/','to_home'], ['/about/','to_about'], ['/work/','to_work'],
    ['/work/linear-algebra/','to_playground'], ['/work/msft/','to_msft'],
    ['/work/hyper/','to_hyper'], ['/work/analog/','to_analog'], ['/work/navi/','to_navi']
  ]);
  function onClick(e) {
    if (!e.isTrusted || e.button > 1) return;
    const a = e.target.closest?.('a[href]');
    if (!a) {
      if (e.button === 0 && e.target.closest?.('button, [role="button"]')) count('button');
      return;
    }
    if (a.protocol === 'mailto:') return count('email');
    if (a.protocol !== 'https:' && a.protocol !== 'http:') return;
    if (a.hostname !== location.hostname) return count(social.get(a.hostname) || 'external');
    const fallback = a.pathname.startsWith('/blog/') ? 'to_article' : 'internal_link';
    count(destinations.get(a.pathname) || fallback);
  }
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
})();
