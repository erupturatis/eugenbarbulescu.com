// Shared navigation, sky and reading controls.
{
const menu = document.querySelector('.site-menu');
const header = menu.closest('.bar');
menu.hidden = false;
const isOpen = () => menu.getAttribute('aria-expanded') === 'true';
const mobile = matchMedia('(max-width: 800px)');
const background = document.querySelectorAll('body > main, #sitefoot');
const nav = header.querySelector('nav');
const destinations = nav.querySelector('.destinations');
const navStar = nav.querySelector('.nav-star');
function positionStar() {
  const link = destinations.querySelector('a.tracking') || destinations.querySelector('a.on');
  navStar.hidden = mobile.matches || !link;
  if (!navStar.hidden) navStar.style.transform = `translateX(${link.offsetLeft}px)`;
}
// Follow hover, keyboard focus and page changes, including Back/Forward.
new MutationObserver(positionStar).observe(destinations, {
  subtree:true, attributes:true, attributeFilter:['class']
});
const linkSizes = new ResizeObserver(positionStar);
for (const link of destinations.querySelectorAll('a')) linkSizes.observe(link);
positionStar();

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

// A tap dismisses the labels immediately. Keep the sky over the outgoing
// document until the browser has a new page to reveal underneath it.
let retryMenu;
function setMenu(open, pending = false) {
  clearTimeout(retryMenu);
  const covered = open || pending;
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  document.documentElement.classList.toggle('menu-open', covered);
  nav.classList.toggle('menu-pending', pending);
  nav.inert = mobile.matches && !open;
  // Some cancelled loads send no error. Restore the choices over the
  // covered page so a stalled request never strands someone on an empty sky.
  if (pending) retryMenu = setTimeout(() => setMenu(true),4000);
  if (open) {
    nav.classList.add('menu-animated');
    nav.scrollTop = 0;
    for (const link of destinations.querySelectorAll('a')) warm(link);
  }
  background.forEach(element => { element.inert = covered; });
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
function inPlace(link) {
  return link.matches('[data-nav="home"],[data-nav="about"]') && !!document.querySelector('#star-pages');
}
nav.addEventListener('click', e => {
  const link = e.target.closest('a');
  if (!isOpen() || !link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const pending = link.hasAttribute('data-nav') && link.pathname !== location.pathname && !inPlace(link);
  setMenu(false, pending);
  menu.focus({preventScroll:true});
});
// A cancelled navigation should leave the menu usable for another choice.
window.navigation?.addEventListener('navigateerror', () => {
  if (nav.classList.contains('menu-pending')) setMenu(true);
});
mobile.addEventListener('change', () => {
  const focus = document.activeElement;
  resetMenu();
  if (mobile.matches && header.contains(focus)) menu.focus();
  if (!mobile.matches && (focus === menu || focus.closest('.menu-contact'))) header.querySelector('.brand').focus();
});
// A history restoration can bring back the open menu from the page cache.
function resetMenu() {
  nav.classList.remove('menu-animated');
  setMenu(false);
}
resetMenu();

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
par();
addEventListener('resize', par);
addEventListener('scroll', () => { if (!praf) praf = requestAnimationFrame(par); }, {passive: true});

/* Native navigation can skip a transition, especially on a quick Back.
   Fade in the live content in that case, without delaying the next click. */
function enter() {
  if (calm.matches || document.querySelector('#app.opening')) return;
  for (const element of background) {
    element.animate({opacity:[0,1]},{duration:180,easing:'ease-out'});
  }
}
let restored = false;
addEventListener('pageshow', e => {
  restored = e.persisted;
  if (restored) {
    resetMenu();
    if (!('onpagereveal' in window)) enter();
  }
  par();
});
function arrive({viewTransition}) {
  if (!viewTransition) {
    if (restored || document.referrer.startsWith(location.origin + '/')) enter();
    return;
  }
  viewTransition.ready.catch(() => {
    if (!document.hidden) enter();
  });
  // While the old page shrinks away, the browser sends taps on its
  // snapshot to <html>. Keep the same button usable throughout.
  if (!mobile.matches) return;
  function reopen(e) {
    if (e.target !== document.documentElement || e.button || !mobile.matches) return;
    const rect = menu.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right ||
        e.clientY < rect.top || e.clientY > rect.bottom) return;
    viewTransition.skipTransition();
    setMenu(true);
  }
  document.addEventListener('click', reopen);
  viewTransition.finished.finally(() => document.removeEventListener('click', reopen));
}
if ('onpagereveal' in window) addEventListener('pagereveal', arrive);
else arrive({});

document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a || a.target || a.hasAttribute('download')) return;
  if (a.origin === location.origin && a.pathname === location.pathname &&
      a.search === location.search && !a.hash && !location.hash) {
    e.preventDefault();
    scrollTo({top:0,behavior:calm.matches ? 'instant' : 'smooth'});
  }
});

/* fetch the next page while the pointer is on its way, so the arrive half follows straight on */
const warmed = new Set();
function warm(a) {
  if (!a || a.matches('.north') || a.origin !== location.origin ||
      a.pathname === location.pathname || warmed.has(a.pathname)) return;
  if (inPlace(a)) return;
  warmed.add(a.pathname);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.href = a.pathname;
  document.head.appendChild(link);
}
for (const type of ['pointerover','touchstart','focusin']) {
  document.addEventListener(type, e => warm(e.target.closest?.('a[href]')), {passive:true});
}

}
