const shelf = document.querySelector<HTMLElement>('#bookshelf')!;
const stack = shelf.querySelector<HTMLElement>('.stack')!;
const preview = stack.querySelector<HTMLElement>('.preview')!;
const search = shelf.querySelector<HTMLElement>('.search')!;
const input = search.querySelector('input')!;
const clear = search.querySelector('button')!;
const shortcut = search.querySelector('kbd')!;
const resultStatus = shelf.querySelector<HTMLElement>('[role=status]')!;
const empty = shelf.querySelector<HTMLParagraphElement>('.library p')!;

// Leave touch scrolling native when the drawing itself needs to scroll.
const spines = stack.querySelector<HTMLElement>('.spines')!;
const bar = document.querySelector<HTMLElement>('.bar')!;
const links = shelf.querySelector<HTMLElement>('.shelf-links')!;
const narrow = matchMedia('(max-width:780px)');
function fitStack() {
  const tall = narrow.matches
    ? stack.offsetHeight + bar.offsetHeight + links.offsetHeight + 50 > window.innerHeight
    : spines.scrollHeight > spines.clientHeight;
  stack.classList.toggle('tall', tall);
}
new ResizeObserver(fitStack).observe(spines);
window.addEventListener('resize', fitStack);
fitStack();

function normalize(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[’'‘]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

const catalog = [...stack.querySelectorAll<SVGAElement>('a')].map(spine => {
  const link = document.getElementById(spine.getAttribute('href')!.slice(1)) as HTMLAnchorElement;
  const row = link.closest('li')!;
  const title = link.querySelector('.title')!.firstChild!.textContent!;
  const keywords = normalize([title, link.querySelector('.authors')!.textContent, row.dataset.keywords,
    row.querySelector('em')?.textContent].join(' '));
  return { spine, link, row, title, keywords };
});

type Book = typeof catalog[number];
let active: Book | undefined;
function highlight(book?: Book, showTitle = false) {
  active?.spine.classList.remove('lit');
  active?.link.classList.remove('lit');
  active = book;
  book?.spine.classList.add('lit');
  book?.link.classList.add('lit');
  preview.textContent = showTitle && book ? book.title : '';
  if (showTitle && book && narrow.matches && stack.classList.contains('tall')) {
    const top = book.spine.getBoundingClientRect().top - stack.getBoundingClientRect().top;
    preview.style.setProperty('--spine-top', top + 'px');
  }
}

function filter() {
  const words = normalize(input.value).split(' ');
  let count = 0;
  highlight();
  for (const { row, spine, keywords } of catalog) {
    row.hidden = !words.every(word => keywords.includes(word));
    spine.classList.toggle('dim', row.hidden);
    if (!row.hidden) count++;
  }
  clear.hidden = !input.value;
  shortcut.hidden = !!input.value;
  empty.hidden = count > 0;
  resultStatus.textContent = count + (count === 1 ? ' book' : ' books');
}

function reset() {
  input.value = '';
  filter();
}
search.hidden = false;
const query = new URLSearchParams(location.search).get('q');
if (query) {
  input.value = query;
  filter();
}
input.addEventListener('input', filter);
clear.addEventListener('click', () => { reset(); input.focus() });
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target === input) return;
  event.preventDefault();
  input.focus();
  input.select();
  search.scrollIntoView({ block: 'center' });
});

// The drawing duplicates the list. Use a single tab stop and arrow keys
// so reaching search never requires tabbing through every spine.
for (const [index, book] of catalog.entries()) {
  const { link, spine, row } = book;
  spine.tabIndex = index === 0 ? 0 : -1;
  spine.addEventListener('keydown', event => {
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: catalog.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    catalog[next]?.spine.focus();
  });
  for (const el of [spine, link]) {
    const enter = () => highlight(book, el === spine);
    const leave = () => { if (active === book) highlight() };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('focus', enter);
    el.addEventListener('blur', leave);
  }
  spine.addEventListener('click', () => {
    if (row.hidden) reset();
  });
}

// On a phone the spines are thin. Slide a finger to preview the title,
// then release over the desired book. A normal tap follows the same link.
let sliding = false;
stack.addEventListener('touchmove', event => {
  if (stack.classList.contains('tall')) return;
  if (event.touches.length !== 1 || !(event.target as Element).closest('a')) return;
  event.preventDefault();
  sliding = true;
  const point = event.touches[0];
  const spine = document.elementFromPoint(point.clientX, point.clientY)?.closest<SVGAElement>('a');
  highlight(catalog.find(b => b.spine === spine), true);
}, { passive: false });
stack.addEventListener('touchend', event => {
  if (!sliding) return;
  event.preventDefault();
  sliding = false;
  if (active) {
    const { link, row } = active;
    if (row.hidden) reset();
    location.hash = link.id;
  }
  highlight();
});
stack.addEventListener('touchcancel', () => { sliding = false; highlight() });
