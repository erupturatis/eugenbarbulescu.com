// Shared navigation, sky and reading controls.
{
const header = document.querySelector('.bar');
const mobile = matchMedia('(max-width: 800px)');
const background = document.querySelectorAll('body > main, #sitefoot');
const nav = header.querySelector('nav');
const navStar = nav.querySelector('.nav-star');
function positionStar() {
  // Touch feedback belongs to the label. The star moves only on a page change.
  const preview = !mobile.matches && nav.querySelector('a.tracking');
  const link = preview || nav.querySelector('a.on');
  navStar.hidden = !link;
  if (!link) return;
  const x = link.offsetLeft + (mobile.matches ? link.offsetWidth / 2 : 0);
  navStar.style.transform = `translateX(${x}px)`;
}
new MutationObserver(positionStar).observe(nav, {
  subtree:true, attributes:true, attributeFilter:['class']
});
const linkSizes = new ResizeObserver(positionStar);
for (const link of nav.querySelectorAll('a')) linkSizes.observe(link);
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
  const interrupt = () => viewTransition.skipTransition();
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
