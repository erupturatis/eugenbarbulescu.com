// Shared navigation, sky and reading controls.
{
const menu = document.querySelector('.site-menu');
const header = menu.closest('.bar');
menu.hidden = false;
const isOpen = () => menu.getAttribute('aria-expanded') === 'true';
const mobile = matchMedia('(max-width: 800px)');
const background = document.querySelectorAll('body > main, body > #app, body > #pages, #sitefoot, #abody');
const nav = header.querySelector('nav');
function highlight(link = null) {
  header.querySelector('a.tracking')?.classList.remove('tracking');
  link?.classList.add('tracking');
}
for (const link of header.querySelectorAll('a')) {
  link.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') highlight(link); });
  link.addEventListener('pointerleave', () => highlight(header.querySelector('a:focus-visible')));
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) highlight(link); });
  link.addEventListener('blur', () => { if (link.classList.contains('tracking')) highlight(); });
}

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  document.documentElement.classList.toggle('menu-open', open);
  nav.inert = mobile.matches && !open;
  if (open) {
    nav.classList.add('menu-animated');
    nav.scrollTop = 0;
  }
  background.forEach(element => { element.inert = open; });
  highlight();
}
menu.addEventListener('click', () => setMenu(!isOpen()));
document.addEventListener('keydown', e => {
  if (!isOpen()) return;
  if (e.key === 'Escape') {
    e.stopPropagation();
    setMenu(false);
    menu.focus({preventScroll:true});
  }
  if (e.key === 'Tab') {
    const last = nav.querySelector('.menu-mail');
    if (e.shiftKey && document.activeElement === menu) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); menu.focus(); }
  }
});
nav.addEventListener('click', e => {
  const link = e.target.closest('a');
  if (!isOpen() || !link) return;
  // Keep the outgoing document covered until the destination can paint.
  if (link.closest('.destinations') && link.pathname !== location.pathname) return;
  setMenu(false);
  menu.focus({preventScroll:true});
});
mobile.addEventListener('change', () => {
  nav.classList.remove('menu-animated');
  const focus = document.activeElement;
  setMenu(false);
  if (mobile.matches && (nav.contains(focus) || focus.closest('.identity'))) menu.focus();
  if (!mobile.matches && (focus === menu || focus.matches('.mobile-home') || focus.closest('.menu-contact'))) header.querySelector('.brand').focus();
});
// A history restoration can bring back the open menu from the page cache.
function resetMenu() {
  nav.classList.remove('menu-animated');
  setMenu(false);
}
window.addEventListener('pagereveal', resetMenu);
window.addEventListener('pageshow', resetMenu);

/* ---- sky behind the inner pages: seeded, so it is the same on every visit ---- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const layers = [...document.querySelectorAll('#sky .L')];
[[140,1.2,.38],[110,1.5,.55],[55,1.9,.82]].forEach(([n,s,a], i) => { let h = '';
  if (!layers[i]) return;
  for (let j = 0; j < n; j++) h += `<i class="${i===2 && rnd()<.5 ? 'tw' : ''}" style="left:${(rnd()*100).toFixed(2)}%;top:${(rnd()*100).toFixed(2)}%;width:${s}px;height:${s}px;opacity:${(a+rnd()*.15).toFixed(2)};${i===2 ? 'box-shadow:0 0 4px 1px rgba(200,212,255,.3);animation-delay:' + (rnd()*4).toFixed(1) + 's' : ''}"></i>`;
  if (layers[i]) layers[i].innerHTML = h; });
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let praf = 0;
const par = () => {
  praf = 0;
  document.documentElement.classList.toggle('scrolled', scrollY > 8);
  const maxScroll = Math.max(innerHeight * 4, document.documentElement.scrollHeight - innerHeight);
  const distance = calm.matches ? 0 : (scrollY / maxScroll) * innerHeight * 4;
  layers.forEach(L => L.style.transform = `translateY(${(-distance * L.dataset.k).toFixed(1)}px)`);
};
calm.addEventListener('change', par);
addEventListener('pageshow', par);
addEventListener('scroll', () => { if (!praf) praf = requestAnimationFrame(par); }, {passive: true});

/* ---- page transitions ---- */
const R = document.documentElement;
const kindOf = p => { if (p === '/' || p === '/index.html') return 'home';
  const m = p.match(/^\/(about|work|blog|story|lab)\/(?:([^/]+)\/?)?$/); if (!m) return null;
  return m[1] === 'blog' && m[2] ? 'post' : m[1]; };
let busy = 0;
const after = (ms, f) => { busy = setTimeout(f, calm.matches ? 0 : ms); };
function leave(href) {
  R.classList.add('pg-out');
  after(110, () => { location.href = href; });
}
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]'); if (!a || a.target || a.hasAttribute('download')) return;
  const u = new URL(a.href, location.href); if (u.origin !== location.origin) return;
  const to = kindOf(u.pathname); if (!to) return;
  if (u.pathname === location.pathname) {
    if (!u.hash && !location.hash) {
      e.preventDefault();
      scrollTo({top:0,behavior:calm.matches ? 'instant' : 'smooth'});
    }
    return;
  }
  if (isOpen() && nav.contains(a)) return;
  if (busy) { e.preventDefault(); return; }
  const throughStar = (to === 'about' && document.body.dataset.page === 'home') ||
    (to === 'home' && document.body.dataset.page === 'about');
  // Native page transitions share the beacon and navigation, even on Back.
  if (calm.matches || ('onpageswap' in window && document.startViewTransition)) return;
  if (throughStar) {
    e.preventDefault();
    R.classList.add('north-out');
    after(180, () => { location.href = u.href; });
    return;
  }
  e.preventDefault();
  leave(u.href);
});

/* fetch the next page while the pointer is on its way, so the arrive half follows straight on */
const warmed = new Set();
const warm = e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.matches('.north')) return;
  const u = new URL(a.href, location.href); if (u.origin !== location.origin || !kindOf(u.pathname) || u.pathname === location.pathname || warmed.has(u.pathname)) return;
  warmed.add(u.pathname); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.appendChild(l); };
['pointerover', 'touchstart', 'focusin'].forEach(ev => document.addEventListener(ev, warm, {passive: true}));

addEventListener('pageshow', () => {
  clearTimeout(busy);
  busy = 0;
  R.classList.remove('pg-out','north-out');
});

}
