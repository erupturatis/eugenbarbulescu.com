{
  const sky = JSON.parse(document.querySelector('#sky-data').textContent);
  const map = document.querySelector('.star-map');
  const app = document.querySelector('#app');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 820px)');
  const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
  const svg = (tag,parent) => parent.appendChild(document.createElementNS('http://www.w3.org/2000/svg',tag));
  const attr = (node,key,value) => {
    if (node.getAttribute(key) !== String(value)) node.setAttribute(key,value);
  };
  const path = map.querySelector('.journey');
  const future = map.querySelector('.future');
  const connections = map.querySelector('.connections');
  const holes = map.querySelector('.cutouts');
  const stars = [...map.querySelectorAll('.node')].map(el => {
    const key = el.dataset.key;
    const cutout = svg('g',holes);
    const text = svg('g',cutout);
    text.id = 'caption-lines-'+key;
    // Cover background stars with the same shape used to clear the threads.
    const shade = svg('svg',el);
    attr(shade,'class','caption-shade');
    attr(shade,'aria-hidden','true');
    attr(svg('use',shade),'href','#'+text.id);
    return {
      el,key,cutout,text,titles:svg('g',text),details:svg('g',text),halo:svg('circle',cutout),
      position:el.dataset.pos.split(',').map(Number),
      main:el.classList.contains('chapter'),
      button:el.querySelector('button'), caption:el.querySelector('.caption'),
      title:el.querySelector('label'), more:el.querySelector('.more'),
      link:el.querySelector('a'), neighbors:[]
    };
  });
  const byKey = new Map(stars.map(s => [s.key,s]));
  const chapters = stars.filter(s => s.main);
  for (const [a,b] of sky.connections) {
    byKey.get(a).neighbors.push(byKey.get(b));
    byKey.get(b).neighbors.push(byKey.get(a));
  }
  let width, viewportWidth, leftEdge, top, height, pin = null, hover = null, focus = null;
  let frame = 0, pending, branch = null, pointer = null;
  const fading = new Set();
  let settled = false;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function measure() {
    if (app.hidden) return;
    // A height-only viewport change (e.g. hiding the phone browser bar)
    // should not reroute the constellation during a scroll.
    if (width !== map.clientWidth || viewportWidth !== innerWidth) settled = false;
    viewportWidth = innerWidth;
    width = map.clientWidth;
    const bounds = map.getBoundingClientRect();
    leftEdge = bounds.left;
    top = bounds.top + scrollY;
    for (const s of stars) {
      const [x,y,mx,my,depth] = s.position;
      const base = narrow.matches ? my : y;
      const w = s.title.offsetWidth, h = s.title.offsetHeight;
      const moreW = s.more.offsetWidth, fullH = h + s.more.offsetHeight;
      const baseX = width * (narrow.matches ? mx : x) / 100;
      if (s.base !== base || s.baseX !== baseX || s.w !== w || s.h !== h ||
          s.moreW !== moreW || s.fullH !== fullH) settled = false;
      Object.assign(s,{baseX,base,w,h,moreW,fullW:Math.max(w,moreW),fullH});
      s.travel = calm.matches ? 0 : depth * (narrow.matches ? .84 : 1.45);
    }
    height = chapters.at(-1).base + 150;
    map.style.height = height+'px';
    for (const s of stars) {
      s.el.style.setProperty('--delay',clamp(.36+s.base/1050,.1,1.3)+'s');
      placeCaption(s);
    }
    if (!settled) measureLines();
    schedule();
  }

  function illuminate(next) {
    if (next === focus) return;
    if (next) stopOpening();
    focus = next;
    settled = false;
    if (branch) {
      const previous = branch;
      previous.group.classList.add('leaving');
      fading.add(previous);
      setTimeout(() => {
        previous.group.remove();
        fading.delete(previous);
      },calm.matches ? 0 : 170);
      branch = null;
    }
    map.classList.toggle('exploring', !!next);
    for (const s of stars) {
      const linked = next?.neighbors.includes(s) || false;
      const attached = linked || s === next;
      s.el.classList.toggle('primary',s === next);
      s.el.classList.toggle('linked',linked);
      s.el.classList.toggle('lit',attached);
      // A pinned link follows its own star in the keyboard order.
      if (s.link) s.link.tabIndex = s === pin ? 0 : -1;
    }
    if (!next || !next.neighbors.length) return;
    const group = svg('g',connections);
    const distance = s => Math.hypot(s.baseX-next.baseX,s.base-next.base);
    const arcs = next.neighbors.slice().sort((a,b) => distance(a)-distance(b))
      .map(target => ({target,line:svg('path',group)}));
    branch = {group,arcs,source:next};
  }
  // Try shallow bends first. Steeper exits let a line clear a title beside
  // its star without lifting the entire curve over the rest of the sky.
  // Entries give the along/across components of the two Bézier handles.
  const shapes = [
    [.33,.09,.33,.09], [.3,.2,.3,.2], [.17,.29,.34,.15],
    [.34,.15,.17,.29], [.02,.22,.38,.16], [.38,.16,.02,.22],
    [.04,.34,.24,.31], [.29,.25,.29,-.18], [.18,-.16,.22,.28],
    [.03,.43,.42,.18], [.42,.18,.03,.43], [.07,.43,.24,.36],
    [-.025,.32,.5,.22], [-.06,.32,.28,.42], [.28,.42,-.06,.32],
    [.53,.56,.4,.32], [.4,.32,.53,.56], [.32,.58,.35,.55],
    [.12,.06,.65,.38], [.65,.38,.12,.06], [.38,.1,.4,.02],
    [.34,.04,.48,.12], [.16,.24,.14,.01], [.14,.01,.16,.24],
    [.15,.28,.45,.06], [.38,.64,.48,.36], [.4,.02,.4,.16],
    [.08,.32,.6,.18], [.09,.26,.56,.14], [.04,.21,.6,.1],
    [.24,.46,.24,.46], [.08,.5,.5,.1], [.5,.1,.08,.5],
    [.16,.42,.25,.24], [.04,.38,.28,.2]
  ];
  // Long threads can also pass down either margin, with a continuous
  // vertical tangent where the two curves meet.
  const longShapes = [...shapes, 'margin'];
  // Choose a bend during layout, then follow both stars without switching
  // to a different bend in the middle of a scroll or fade.
  function curves(a,b,shape,sign) {
    const dx = b.x-a.x, dy = b.y-a.y;
    if (shape==='margin') {
      const x = sign<0 ? 8 : width-8, y = a.y+dy/2;
      const turn = Math.sign(dy)*Math.min(Math.abs(dy)*.18,135);
      return [
        [a,{x,y:a.y+turn*.35},{x,y:a.y+turn},{x,y}],
        [{x,y},{x,y:b.y-turn},{x,y:b.y-turn*.35},b]
      ];
    }
    const [u,v,w,z] = shape;
    const scale = sign*Math.min(1,520/Math.hypot(dx,dy));
    return [[a,
      {x:a.x+dx*u-dy*v*scale, y:a.y+dy*u+dx*v*scale},
      {x:b.x-dx*w-dy*z*scale, y:b.y-dy*w+dx*z*scale},b]];
  }
  function trace({source:a,arcs}) {
    for (const {target:b,line,shape,sign} of arcs) {
      if (!shape) continue;
      let d = `M${a.x} ${a.y}`;
      for (const [,u,v,end] of curves(a,b,shape,sign)) {
        d += ` C${u.x} ${u.y} ${v.x} ${v.y} ${end.x} ${end.y}`;
      }
      attr(line,'d',d);
    }
  }
  function route(a,arc,placed) {
    const b = arc.target, dx = b.x-a.x, dy = b.y-a.y;
    const length = Math.hypot(dx,dy);
    const steps = clamp(Math.ceil(length/6),16,220);
    let best;
    const options = narrow.matches && Math.abs(dy)>390 ? longShapes : shapes;
    for (const shape of options) for (const sign of [-1,1]) {
      const parts = curves(a,b,shape,sign);
      const points = [];
      let cost = shape==='margin' ? 45 : 18*(Math.abs(shape[1])+Math.abs(shape[3]));
      for (let i=1;i<steps;i++) {
        const progress = i/steps*parts.length, part = Math.floor(progress);
        const [start,u,v,end] = parts[part];
        const t = progress-part, q = 1-t;
        const x = q**3*start.x + 3*q*t*(q*u.x+t*v.x) + t**3*end.x;
        const y = q**3*start.y + 3*q*t*(q*u.y+t*v.y) + t**3*end.y;
        if (x<6 || x>width-6 || y < (narrow.matches ? -195 : -135)) cost += 50;
        for (const r of textBounds) {
          if (x>r.x-4 && x<r.x+r.w+4 && y>r.y-2 && y<r.y+r.h+2) cost += 120;
        }
        // A thread passing through a third point suggests a false connection.
        for (const dot of stars) {
          if (dot!==a && dot!==b && (dot.x-x)**2+(dot.y-y)**2<18**2) cost+=4;
        }
        // Penalize crossings and nearly parallel lines sharing a long stem.
        if ((x-a.x)**2+(y-a.y)**2 > 18**2) {
          for (const p of placed) {
            const d2 = (p.x-x)**2+(p.y-y)**2;
            if (d2 < 15**2) cost += p.spine ? .15 : d2<7**2 ? 4 : 1;
          }
        }
        if (best && cost >= best.cost) break;
        points.push({x,y});
      }
      if (!best || cost<best.cost) best = {cost,shape,sign,points};
    }
    placed.push(...best.points,b);
    arc.shape = best.shape;
    arc.sign = best.sign;
  }
  function draw() {
    let last = chapters[0], d = 'M'+last.x+' '+last.y;
    const start = narrow.matches ? -180 : -112;
    attr(future,'d',`M${width*.5} ${start} Q${last.x} -56 ${last.x} ${last.y}`);
    const spine = [];
    for (const s of chapters.slice(1)) {
      const mid = (last.y+s.y)/2;
      d += ' C'+last.x+' '+mid+' '+s.x+' '+mid+' '+s.x+' '+s.y;
      // Reserve space where the main trail meets a selected chapter.
      if (!settled && (focus === last || focus === s)) {
        for (let i=1;i<20;i++) {
          const t = i/20, q = 1-t;
          spine.push({spine:true, x:last.x+(s.x-last.x)*t*t*(3-2*t),
            y:last.y*q**3+3*q*t*mid+s.y*t**3});
        }
      }
      last = s;
    }
    attr(path,'d',d);
    if (branch) {
      if (!settled) for (const arc of branch.arcs) route(focus,arc,spine);
      trace(branch);
    }
    for (const previous of fading) trace(previous);
  }

  // Measure text nodes, excluding the empty sides of balanced lines and
  // the padding of touch targets. Coordinates stay local to each star.
  const textBounds = [];
  function linesOf(element,origin) {
    const walker = document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const lines = [];
    while (walker.nextNode()) {
      if (!walker.currentNode.data.trim()) continue;
      range.selectNodeContents(walker.currentNode);
      for (const r of range.getClientRects()) {
        if (!r.width || !r.height) continue;
        lines.push({x:r.left-origin.left-6,y:r.top-origin.top-5,w:r.width+12,h:r.height+10});
      }
    }
    return lines;
  }
  function setRects(group,lines) {
    group.replaceChildren();
    for (const {x,y,w,h} of lines) {
      const rect = svg('rect',group);
      attr(rect,'x',x); attr(rect,'y',y); attr(rect,'rx',4);
      attr(rect,'width',w); attr(rect,'height',h);
    }
  }
  function measureLines() {
    // Finish all layout reads before updating the SVG. Scrolling only
    // translates the cached rectangles along with the point.
    for (const s of stars) {
      const origin = s.el.getBoundingClientRect();
      s.titleLines = linesOf(s.title,origin);
      s.detailLines = linesOf(s.more,origin);
    }
    for (const s of stars) {
      setRects(s.titles,s.titleLines);
      setRects(s.details,s.detailLines);
    }
  }
  // Position the whole caption during measurement, even when only the title
  // is visible. Hover, focus and selection change opacity and masks only.
  function placeCaption(s) {
    const side = narrow.matches ? s.el.dataset.mobile : s.el.dataset.desktop;
    const gap = 24;
    let dx, dy;
    if (side === 'below') {
      const center = clamp(s.baseX,16+s.fullW/2,width-16-s.fullW/2);
      dx = center-s.baseX-s.w/2;
      dy = gap;
    } else {
      dx = side === 'left' ? -gap-s.w : gap;
      dy = -11;
    }
    s.caption.classList.toggle('right',side==='left');
    s.caption.classList.toggle('center',side==='below');
    s.caption.style.transform = 'translate('+dx+'px,'+dy+'px)';
  }
  function show(s, alpha) {
    s.visible = true;
    s.caption.style.setProperty('--visibility',alpha.toFixed(2));
    if (!settled && branch) {
      for (const {x,y,w,h} of s.titleLines) textBounds.push({x:s.x+x,y:s.y+y,w,h});
      if (s===focus) for (const {x,y,w,h} of s.detailLines) textBounds.push({x:s.x+x,y:s.y+y,w,h});
    }
  }
  function paint() {
    frame = 0;
    if (app.hidden) return;
    const screen = scrollY - top;
    const center = screen + innerHeight/2;
    // More relative motion near the center, bounded at both edges.
    const falloff = Math.max(320,innerHeight*.45);
    for (const s of stars) {
      // Only scrolling moves a star. Captions and connections follow it.
      const drift = s.travel*Math.tanh((center-s.base)/falloff);
      s.y = Math.round((s.base+drift)*10)/10;
      s.x = s.baseX;
      s.visible = false;
      // Stop each thread at the ring so the star stays clear at a junction.
      attr(s.cutout,'transform',`translate(${s.x} ${s.y})`);
      attr(s.halo,'r',s===focus ? 17 : focus?.neighbors.includes(s) ? 12 : 7);
    }
    textBounds.length = 0;
    if (focus) show(focus,1);
    if (focus) for (const n of focus.neighbors) show(n,.96);
    if (hover && hover !== focus && !hover.visible) show(hover,.95);
    let near = null, distance = 105;
    if (pointer && !focus) for (const s of stars) {
      if (s.main) continue;
      const delta = Math.hypot(s.x-pointer.x,s.y-screen-pointer.y);
      if (delta<distance) {near=s;distance=delta;}
    }
    if (near) show(near,clamp((105-distance)/60,0,1));
    for (const s of chapters) {
      if (s.visible) continue;
      const p = (s.y-screen)/innerHeight;
      const fade = clamp(Math.min((p-.11)/.17,(1-p)/.2),0,1);
      const wake = s === chapters[0] ? 1 : clamp((scrollY-12-s.base*.12)/130,0,1);
      const opacity = fade*wake*(focus ? .32 : 1);
      if (opacity>.08) show(s,opacity);
    }
    draw();
    settled = true;
    for (const s of stars) {
      s.el.style.transform = 'translate('+s.x+'px,'+s.y+'px)';
      s.el.classList.toggle('visible',s.visible);
      s.el.classList.toggle('near',s===near);
      attr(s.text,'display',s.visible ? 'inline' : 'none');
      attr(s.details,'display',s===focus ? 'inline' : 'none');
    }
  }
  function select(star,restore=false) {
    clearTimeout(pending);
    hover = pointer = null;
    if (pin) {
      pin.button.setAttribute('aria-pressed','false');
      if (pin.link) pin.link.tabIndex = -1;
    }
    pin = star;
    if (pin) {
      pin.button.setAttribute('aria-pressed','true');
      if (pin.link) pin.link.tabIndex = 0;
    }
    if (!restore) {
      const url = new URL(location.href);
      url.hash = pin ? 'star-'+pin.key : '';
      history.replaceState(history.state,'',url);
    }
    illuminate(pin);
    schedule();
  }
  function restore() {
    // Keep bookmarks for milestones that have been folded into another star.
    const key = location.hash.startsWith('#star-') ? location.hash.slice(6) : '';
    const merged = new Map([['col','grad'],['viral','navi'],['papers','hyper']]);
    select(byKey.get(merged.get(key) ?? key) ?? null,true);
  }
  function preview(s) {
    clearTimeout(pending);
    hover = s;
    illuminate(pin || hover);
    schedule();
  }
  for (const s of stars) {
    s.button.addEventListener('click', () => select(pin===s ? null : s));
    s.link?.addEventListener('click',e => {
      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && pin!==s) select(s);
    });
    s.el.addEventListener('pointerenter',e => {if (e.pointerType!=='touch') preview(s);});
    s.el.addEventListener('pointerleave',e => {
      if (e.pointerType!=='touch' && hover===s) pending = setTimeout(()=>preview(null),170);
    });
    s.el.addEventListener('focusin',e => {if (e.target.matches(':focus-visible')) preview(s);});
    s.el.addEventListener('focusout',e => {if (!s.el.contains(e.relatedTarget)) preview(null);});
  }
  map.addEventListener('pointermove',e => {
    if (e.pointerType==='touch') return;
    pointer = {x:e.clientX-leftEdge,y:e.clientY};
    schedule();
  });
  map.addEventListener('pointerleave',()=>{pointer=null;schedule();});
  app.addEventListener('click',e => {
    if (pin && !e.target.closest('.node,a')) select(null);
  });
  document.addEventListener('keydown',e => {
    if (app.hidden || e.key!=='Escape') return;
    if (pin) pin.button.focus({preventScroll:true});
    select(null);
  });
  // Keep the star mounted and focused while the content below it fades.
  const north = document.querySelector('.north');
  const about = document.querySelector('#pages');
  const views = JSON.parse(document.querySelector('#star-views').textContent);
  let fade = null;
  let pulse = null;
  let leaving = false;

  function stopOpening() {
    app.classList.remove('opening');
    pulse?.cancel();
    pulse = null;
  }

  function showPage(page) {
    const view = views[page];
    document.body.dataset.page = page;
    stopOpening();
    app.hidden = page !== 'home';
    about.hidden = page !== 'about';
    north.href = page === 'home' ? views.about.path : views.home.path;
    north.setAttribute('aria-label',view.label);
    for (const link of document.querySelectorAll('.bar [data-nav]')) {
      const current = link.dataset.nav === page;
      link.classList.toggle('on', current);
      if (current) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    document.title = view.title;
    document.querySelector('meta[name=description]').content = view.description;
    for (const key of ['title','description','type']) {
      document.querySelector('meta[property="og:'+key+'"]').content = key === 'type' ? view.ogType : view[key];
    }
    const canonical = document.querySelector('link[rel=canonical]');
    if (canonical) {
      canonical.href = new URL(view.path,canonical.href).href;
      document.querySelector('meta[property="og:url"]').content = canonical.href;
      document.querySelector('script[type="application/ld+json"]').textContent = JSON.stringify(view.jsonld);
    }
    if (!app.hidden) layoutHome();
  }

  // Put the points and paths in place before the first navigation frame.
  function layoutHome() {
    measure();
    restore();
    cancelAnimationFrame(frame);
    paint();
  }

  function stopFade() {
    if (fade) {
      fade.onfinish = null;
      fade.cancel();
      fade = null;
    }
    leaving = false;
  }
  function fadeContent(out) {
    const content = app.hidden ? about : app;
    const start = fade ? Number(getComputedStyle(content).opacity) : out ? 1 : 0;
    stopFade();
    if (calm.matches) return;
    leaving = out;
    fade = content.animate({opacity:[start,out ? 0 : 1]}, {
      duration:out ? 100 : 170, easing:out ? 'ease-in' : 'ease-out', fill:'both'
    });
    fade.onfinish = out ? swap : stopFade;
  }
  function swap() {
    stopFade();
    const page = app.hidden ? 'home' : 'about';
    history.pushState(null,'',views[page].path);
    scrollTo({top:0,behavior:'instant'});
    showPage(page);
    fadeContent(false);
  }
  document.addEventListener('click',e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('.north, #site-nav a[data-nav]');
    if (!link || link.target || link.hasAttribute('download')) return;
    if (link !== north && !views[link.dataset.nav]) {
      // Don't finish an earlier Home/About swap while Work is loading.
      if (leaving) stopFade();
      return;
    }
    if (link.dataset.nav === document.body.dataset.page) {
      if (leaving) fadeContent(false);
      return;
    }
    e.preventDefault();
    // The star toggles, but repeated clicks on a named page keep that destination.
    if (leaving && link !== north) return;
    if (calm.matches) swap();
    else fadeContent(!leaving);
  });
  addEventListener('pagehide',() => {
    stopFade();
    stopOpening();
  });
  addEventListener('popstate',() => {
    stopFade();
    const page = location.pathname === views.about.path ? 'about' : 'home';
    if (page !== document.body.dataset.page) {
      showPage(page);
      fadeContent(false);
    }
  });

  new ResizeObserver(measure).observe(map);
  document.fonts.ready.then(() => { settled = false; measure(); });
  addEventListener('resize',measure);
  addEventListener('scroll',() => {
    if (app.classList.contains('opening')) stopOpening();
    schedule();
  },{passive:true});
  calm.addEventListener('change',() => {
    if (calm.matches) stopOpening();
    settled = false;
    measure();
  });
  addEventListener('hashchange',restore);
  function revealSky() {
    if (app.hidden || pin || calm.matches || scrollY !== 0) return;
    map.animate({opacity:[0,1]},{duration:320,easing:'ease-out'});
  }
  addEventListener('pageshow',e => {
    if (e.persisted && !app.hidden) {
      layoutHome();
      revealSky();
    }
  });
  if (!app.hidden) layoutHome();
  if (document.referrer.startsWith(location.origin + '/')) revealSky();
  else if (!app.hidden && !pin && !calm.matches && scrollY===0) {
    app.classList.add('opening');
    setTimeout(() => {
      if (!app.classList.contains('opening')) return;
      app.classList.remove('opening');
      if (scrollY || pin || document.hidden || north.matches(':hover,:focus,[data-pressed]')) return;
      // One outward and return motion after the last constellation point appears.
      pulse = north.querySelector('.north-halo').animate([{scale:1.12,opacity:.88}], {
        duration:700, iterations:2, direction:'alternate', easing:'ease-in-out'
      });
    },1950);
  }
}
