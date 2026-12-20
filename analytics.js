export const clickLabels = {
  github: 'GitHub', x: 'X', linkedin: 'LinkedIn', youtube: 'YouTube',
  email: 'Email', external: 'Other external links',
  to_playground: 'Linear algebra playground', to_work: 'Work', to_home: 'Home', to_about: 'About',
  to_article: 'Articles', to_msft: 'Microsoft', to_hyper: 'Hyper', to_analog: 'Analog',
  to_navi: 'Navi', internal_link: 'Other site links', button: 'Buttons'
};
const pages = { home:'Home', work:'Work', about:'About', playground:'Playground', project:'Projects', article:'Articles' };
const periods = { '1':'Today', '7':'7 days', '30':'30 days', all:'All time' };
const social = ['github','x','linkedin','youtube'];
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff'
};

async function authorized(request, digest) {
  const match = /^Basic ([A-Za-z0-9+/]+=*)$/i.exec(request.headers.get('Authorization') || '');
  if (!match || !/^[0-9a-f]{64}$/.test(digest)) return false;
  let credentials;
  try { credentials = atob(match[1]); } catch { return false; }
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(credentials)));
  const expected = Uint8Array.from(digest.match(/../g), byte => parseInt(byte, 16));
  return crypto.subtle.timingSafeEqual(hash, expected);
}

export async function dashboard(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, {status:405, headers:{...headers, Allow:'GET, HEAD'}});
  }
  // Scope the browser's Basic credentials to /analytics/ and challenge only on HTTPS.
  if (url.protocol !== 'https:' || url.pathname !== '/analytics/') {
    return new Response(null, {status:308, headers:{...headers, Location:'https://eugenbarbulescu.com/analytics/'}});
  }
  if (!await authorized(request, env.ANALYTICS_DIGEST)) {
    return new Response('Sign in to view clicks.', {status:401, headers:{
      ...headers, 'WWW-Authenticate':'Basic realm="Site analytics", charset="UTF-8"'
    }});
  }
  const range = url.searchParams.get('days');
  const days = Object.hasOwn(periods, range) ? range : '30';
  const page = url.searchParams.get('page');
  const selected = Object.hasOwn(pages, page) ? page : 'all';
  const now = new Date();
  const start = days === 'all' ? '' : new Date(now.getTime() - (Number(days)-1)*86400000).toISOString().slice(0,10);
  const {results} = await env.COUNTS.prepare(`
    SELECT page, event, SUM(total) AS clicks FROM daily
    WHERE day >= ? AND event != 'view' GROUP BY page, event
  `).bind(start).all();
  const activity = Object.fromEntries(results.filter(r => r.page === 'playground' &&
    ['interact', 'copy'].includes(r.event)).map(r => [r.event,r.clicks]));
  const rows = results.filter(r => Object.hasOwn(clickLabels,r.event) && Object.hasOwn(pages,r.page));
  const nonce = crypto.randomUUID();
  return new Response(render(rows, selected, days, now, activity, nonce), {
    headers:{...headers, 'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy': headers['Content-Security-Policy'] + "; script-src 'nonce-" + nonce + "'"}
  });
}

function render(rows, selected, days, now, activity, nonce) {
  const url = (key, period=days) => `?days=${period}&amp;page=${key}`;
  const filter = (items, active, href) => Object.entries(items).map(([key,label]) =>
    `<a href="${href(key)}" ${active===key?'aria-current="true"':''}>${label}</a>`).join('');
  const totals = Object.fromEntries(Object.keys(clickLabels).map(key=>[key,0]));
  for (const row of rows) {
    if (selected === 'all' || row.page === selected) totals[row.event] += row.clicks;
  }
  const sum = keys => keys.reduce((n,key)=>n+totals[key],0);
  const links = Object.keys(totals).filter(k=>k!=='button');
  const linkCount = sum(links);
  const fmt = n => n.toLocaleString('en-US');
  const stat = (label,n) => `<div><dt>${label}</dt><dd>${fmt(n)}</dd></div>`;
  function chart(keys) {
    const max = Math.max(1,...keys.map(k=>totals[k]));
    return keys.sort((a,b)=>totals[b]-totals[a]).map(k=>`
      <div class="row"><span>${clickLabels[k]}</span><div class="track"><div style="width:${100*totals[k]/max}%"></div></div><b>${fmt(totals[k])}</b></div>`).join('');
  }
  const otherLinks = links.filter(k=>!social.includes(k) && (totals[k] || k==='to_playground' || k==='email'));
  const time = now.toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'UTC'});
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="60"><title>Clicks · Eugen Bărbulescu</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f7fa;color:#17233a;font:15px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1080px;padding:38px 38px 24px;margin:auto}header,.line,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header{border-bottom:1px solid #dfe3eb;padding-bottom:20px}header b{font-weight:600;letter-spacing:-.3px}svg{vertical-align:middle;margin-right:8px}
small,footer,p,dt{font-size:13px;color:#59667b}h1,h2,p,dd{margin:0}h1{font-size:36px;font-weight:650;letter-spacing:-1.6px}
.line{margin:26px 0 18px}nav{justify-content:flex-start;gap:5px}a{font-size:14px;font-weight:500;display:block;padding:7px 12px;border-radius:8px;color:#47566e;text-decoration:none}
a:hover{background:#e5e9f1}a[aria-current]{background:#17233a;color:white}nav.pages{gap:4px}nav.pages a[aria-current]{color:#284aa7;background:#e1e9ff}
dl,section{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:20px 0 14px}
dl>div,article{background:white;border:1px solid #e1e5ed;border-radius:16px;padding:22px}
dt{font-weight:500}dd{font-size:40px;line-height:1.2;font-weight:600;letter-spacing:-1.5px;margin-top:8px}
dl>div:first-child{color:white;background:#182641;border-color:#182641}dl>div:first-child dt{color:#d8e2fa}
section{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:0}h2{font-size:18px;font-weight:600;letter-spacing:-.5px;margin:0 0 18px}
.row{display:grid;grid-template-columns:minmax(90px,1fr) 1fr minmax(30px,auto);align-items:center;gap:15px;font-size:14px;padding:11px 0;border-top:1px solid #eff1f5}
.row b{text-align:right;font-weight:600}.track,.track div{height:8px;border-radius:6px;background:#edf0f5}.track div{background:#4569d4}article+article .track div{background:#168074}
footer{margin-top:19px}footer span:before{content:'';display:inline-block;width:7px;height:7px;margin:0 6px 1px 0;border-radius:50%;background:#168074}
.device{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:14px 0;border-top:1px solid #dfe3eb}
.device small{display:block;margin-top:3px}
.device button{font:inherit;font-weight:600;cursor:pointer;background:white;color:#284aa7;border:1px solid #b6c4df;border-radius:8px;padding:10px 14px}
.device button:hover{background:#e8efff}
@media(max-width:780px){main{padding:22px 16px}dl{grid-template-columns:repeat(2,1fr);gap:9px}section{grid-template-columns:1fr}dl>div,article{padding:16px}a{padding:7px 9px}dd{font-size:32px}h1{font-size:30px}.line{margin:18px 0 14px}.row{font-size:13px;gap:9px}}
</style></head>
<body><main><header><b><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4569d4" d="M12 0L14.4 9.6 24 12 14.4 14.4 12 24 9.6 14.4 0 12 9.6 9.6Z"/></svg>eugenbarbulescu.com</b><small>Private analytics</small></header>
<div class="line"><h1>Clicks</h1><nav aria-label="Period">${filter(periods,days,d=>url(selected,d))}</nav></div>
<nav class="pages" aria-label="Page clicked from">${filter({all:'All pages',...pages},selected,key=>url(key))}</nav>
<dl>${stat('Total clicks',linkCount+totals.button)}${stat('Link clicks',linkCount)}${stat('Button clicks',totals.button)}${stat('Links to playground',totals.to_playground)}</dl>
${selected === 'all' || selected === 'playground' ? `<dl>${stat('Playground loads with interaction',activity.interact ?? 0)}${stat('Playground links copied',activity.copy ?? 0)}</dl>` : ''}
<section><article><h2>Social links</h2>${chart(social.slice())}</article><article><h2>Other links</h2>${chart(otherLinks)}</article></section>
<p>${linkCount+totals.button===0?'No clicks recorded for this selection. ':''}Filter by the page where the click happened. Each click counts, including repeats.</p>
<div class="device">
  <div><strong id="status" role="status">Enable JavaScript to manage this browser.</strong>
  <small>Applies to future views, clicks and playground activity in this browser only.</small></div>
  <button type="button" id="exclude" hidden>Exclude this device</button>
</div>
<script nonce="${nonce}">
  const key = 'site:excludeVisits';
  const statusText = document.getElementById('status');
  const button = document.getElementById('exclude');
  function update(change) {
    try {
      if (change) {
        if (localStorage.getItem(key) === '1') localStorage.removeItem(key);
        else localStorage.setItem(key, '1');
      }
      const excluded = localStorage.getItem(key) === '1';
      const privacy = navigator.globalPrivacyControl || navigator.doNotTrack === '1';
      statusText.textContent = excluded ? 'This browser is excluded.' :
        privacy ? 'Browser privacy settings already block counting.' : 'This browser is included.';
      button.textContent = excluded ? 'Include this device' : 'Exclude this device';
      button.hidden = false;
    } catch {
      statusText.textContent = change ? 'Could not save your preference. Check browser storage settings.' :
        'Browser storage is unavailable. Counting is paused.';
      button.hidden = true;
    }
  }
  button.addEventListener('click', () => update(true));
  window.addEventListener('storage', () => update(false));
  window.addEventListener('pageshow', () => update(false));
  update(false);
</script>
<footer><span>Updated ${time} UTC · Refreshes every minute</span>Older records cover social links only.</footer>
</main></body></html>`;
}
