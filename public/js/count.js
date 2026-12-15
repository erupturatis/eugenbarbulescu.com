(() => {
  if (location.hostname !== 'eugenbarbulescu.com' || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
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
    const params = new URLSearchParams({source, page: page(), event});
    fetch('/api/count?' + params, {method:'POST', credentials:'omit', referrerPolicy:'origin', keepalive:true}).catch(() => {});
  }
  count('view');
  function onClick(e) {
    if (!e.isTrusted || e.button > 1) return;
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    const event = social.get(a.hostname);
    if (event) count(event);
  }
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
})();
