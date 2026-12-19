// Shared navigation, sky and reading controls.
{
const header = document.querySelector('.bar');
const mobile = matchMedia('(max-width: 800px)');
const background = document.querySelectorAll('body > main, #sitefoot');
const nav = header.querySelector('nav');
const navStar = nav.querySelector('.nav-star');
const navLinks = nav.querySelectorAll('a');
let pendingNav = null;
let loadingPage = false;
function syncNav() {
  // Preview one destination without changing which page is current.
  const current = nav.querySelector('a.on');
  if (pendingNav === current) pendingNav = null;
  const link = nav.querySelector('a[data-pressed]') || pendingNav || nav.querySelector('a.tracking') || current;
  for (const item of navLinks) item.toggleAttribute('data-highlight', item === link);
  if (!link) {
    navStar.hidden = true;
    return;
  }
  const rect = link.getBoundingClientRect();
  const x = rect.left - nav.getBoundingClientRect().left + rect.width / 2;
  navStar.style.transform = `translateX(${x}px)`;
  navStar.hidden = false;
}
// A tap releases its pressed state just before click. Render both together
// so the old page never gets a frame between the press and the navigation.
let navFrame;
new MutationObserver(() => {
  cancelAnimationFrame(navFrame);
  navFrame = requestAnimationFrame(syncNav);
}).observe(nav, {
  subtree:true, attributes:true, attributeFilter:['class','data-pressed']
});
const linkSizes = new ResizeObserver(syncNav);
for (const link of navLinks) linkSizes.observe(link);
syncNav();

// Record the destination before Home/About handles the click and starts its fade.
nav.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = e.target.closest('a[data-nav]');
  if (!link) return;
  // An in-page switch won't cancel an earlier full-page navigation by itself.
  if (loadingPage && link !== pendingNav) {
    window.stop();
    loadingPage = false;
  }
  pendingNav = link;
  syncNav();
});
function cancelPendingNav(e) {
  if (e.type === 'pageshow') loadingPage = false;
  // The next press takes priority. Don't aim at the original tab in between.
  if (e.type === 'pointerdown' && nav.contains(e.target)) return;
  if (!pendingNav) return;
  pendingNav = null;
  syncNav();
}
for (const type of ['pointerdown','keydown','popstate','pageshow']) {
  addEventListener(type, cancelPendingNav, true);
}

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
    highlight();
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
  // Release the browser's snapshot before a second tap becomes a click.
  if (!mobile.matches) return;
  const interrupt = () => {
    // The snapshot may still be gliding even though the live star has landed.
    // Hand its visible position back to the live star before retargeting it.
    const transform = getComputedStyle(document.documentElement, '::view-transition-group(nav-star)').transform;
    viewTransition.skipTransition();
    if (!transform || transform === 'none') return;
    const x = new DOMMatrixReadOnly(transform).m41 - nav.getBoundingClientRect().left - navStar.offsetLeft;
    navStar.style.transition = 'none';
    navStar.style.transform = `translateX(${x}px)`;
    navStar.getBoundingClientRect();
    navStar.style.removeProperty('transition');
    syncNav();
  };
  document.addEventListener('pointerdown', interrupt, {once:true});
  viewTransition.finished.finally(() => document.removeEventListener('pointerdown', interrupt));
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
  } else if (nav.contains(a)) {
    loadingPage = true;
  }
});

/* fetch the next page while the pointer is on its way, so the arrive half follows straight on */
const warmed = new Set();
function warm(a) {
  if (!a || a.matches('.north') || a.origin !== location.origin ||
      a.pathname === location.pathname || warmed.has(a.pathname)) return;
  if (a.matches('[data-nav="home"],[data-nav="about"]') && document.querySelector('#star-pages')) return;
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
