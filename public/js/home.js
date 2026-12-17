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
    const hole = svg('rect', holes);
    hole.setAttribute('rx',6);
    const detailHole = holes.appendChild(hole.cloneNode());
    return {
      el,key,hole,detailHole,position:el.dataset.pos.split(',').map(Number),
      main:el.classList.contains('chapter'),
      button:el.querySelector('button'), caption:el.querySelector('.caption'),
      title:el.querySelector('label'), more:el.querySelector('.more'),
      link:el.querySelector('a'), neighbors:[], gap:0, shiftX:0, shiftY:0
    };
  });
  const byKey = new Map(stars.map(s => [s.key,s]));
  const chapters = stars.filter(s => s.main);
  for (const [a,b] of sky.connections) {
    byKey.get(a).neighbors.push(byKey.get(b));
    byKey.get(b).neighbors.push(byKey.get(a));
  }
  let width, leftEdge, top, height, pin = null, hover = null, focus = null;
  let frame = 0, pending, branch = null, pointer = null, reveal = false;
  const fading = new Set();
  let settled = false;
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function measure() {
    if (app.hidden) return;
    // A height-only viewport change (e.g. hiding the phone browser bar)
    // should not reroute the constellation during a scroll.
    if (width !== map.clientWidth) settled = false;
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
      s.depth = depth * (narrow.matches ? .84 : 1.45);
    }
    height = chapters.at(-1).base + 150;
    for (const s of stars) s.el.style.setProperty('--delay',clamp(.36+s.base/1050,.1,1.3)+'s');
    schedule();
  }

  function illuminate(next) {
    if (next === focus) return;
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
    [-.025,.32,.5,.22], [-.06,.32,.28,.42], [.28,.42,-.06,.32]
  ];
  // Choose a bend during layout, then follow both stars without switching
  // to a different bend in the middle of a scroll or fade.
  function handles(a,b,[u,v,w,z],sign) {
    const dx = b.x-a.x, dy = b.y-a.y;
    const scale = sign*Math.min(1,520/Math.hypot(dx,dy));
    return {
      x1:a.x+dx*u-dy*v*scale, y1:a.y+dy*u+dx*v*scale,
      x2:b.x-dx*w-dy*z*scale, y2:b.y-dy*w+dx*z*scale
    };
  }
  function trace({source:a,arcs}) {
    for (const {target:b,line,shape,sign} of arcs) {
      if (!shape) continue;
      const {x1,y1,x2,y2} = handles(a,b,shape,sign);
      attr(line,'d',`M${a.x} ${a.y} C${x1} ${y1} ${x2} ${y2} ${b.x} ${b.y}`);
    }
  }
  function route(a,arc,placed) {
    const b = arc.target, dx = b.x-a.x, dy = b.y-a.y;
    const length = Math.hypot(dx,dy);
    const steps = clamp(Math.ceil(length/8),16,96);
    let best;
    for (const shape of shapes) for (const sign of [-1,1]) {
      const [,v,,z] = shape;
      const {x1,y1,x2,y2} = handles(a,b,shape,sign);
      const points = [];
      let cost = 18*(Math.abs(v)+Math.abs(z));
      for (let i=1;i<steps;i++) {
        const t = i/steps, q = 1-t;
        const x = q**3*a.x + 3*q*t*(q*x1+t*x2) + t**3*b.x;
        const y = q**3*a.y + 3*q*t*(q*y1+t*y2) + t**3*b.y;
        if (x<6 || x>width-6 || y < -135) cost += 50;
        for (const r of textBounds) {
          if (x>r.x-10 && x<r.x+r.w+10 && y>r.y-7 && y<r.y+r.h+7) cost += 18;
        }
        // Penalize crossings and nearly parallel lines sharing a long stem.
        if ((x-a.x)**2+(y-a.y)**2 > 18**2) {
          for (const p of placed) {
            const d2 = (p.x-x)**2+(p.y-y)**2;
            if (d2 < 15**2) cost += p.spine ? .15 : d2<7**2 ? 10 : 2;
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
    attr(future,'d','M'+(width*.5)+' -112 Q'+last.x+' -56 '+last.x+' '+last.y);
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

  // Fit the text around real stars. Prefer the side facing away from the
  // trail. Reject a neighboring label before allowing two labels to collide.
  const occupied = [], textBounds = [];
  function maskText(hole,x,y,w,h) {
    textBounds.push({x,y,w,h});
    attr(hole,'x',x-8); attr(hole,'y',y-4);
    attr(hole,'width',w+16); attr(hole,'height',h+8);
  }
  function touches(box, dot) {
    return dot.x > box.x-23 && dot.x < box.x+box.w+23 &&
           dot.y > box.y-23 && dot.y < box.y+box.h+23;
  }
  // With a long description on a small screen, a secondary star can still
  // graze the text. Leave its complete 44px target clear of the words.
  function openSlot(box,s) {
    const spaces = [
      [box.x-29,s.y], [box.x+box.w+29,s.y],
      [s.x,box.y-29], [s.x,box.y+box.h+29]
    ];
    for (const y of [box.y-29,box.y+box.h+29]) {
      for (let x=32;x<=width-24;x+=48) spaces.push([x,y]);
    }
    // Prefer the previous opening so a moving caption can't send a
    // neighbor across the whole text block as it passes the midpoint.
    const fromX = s.x+s.shiftX, fromY = s.y+s.shiftY;
    const distance = ([x,y]) => Math.hypot(x-fromX,y-fromY);
    return spaces.filter(([x,y]) => x>=24 && x<=width-24 && y>=-122 &&
      !stars.some(o => o!==s && Math.abs(o.x-x)<48 && Math.abs(o.y-y)<48))
      .sort((a,b)=>distance(a)-distance(b))[0];
  }
  // Ease only the correction for text collisions, never the scroll drift.
  function makeRoom(s,box) {
    const slot = box && touches(box,s) && openSlot(box,s);
    const dx = slot ? slot[0]-s.x : 0, dy = slot ? slot[1]-s.y : 0;
    const distance = Math.hypot(dx-s.shiftX,dy-s.shiftY);
    if (!calm.matches && reveal !== 'instant' && distance>.5) {
      const step = Math.min(.25,6/distance);
      s.shiftX += (dx-s.shiftX)*step;
      s.shiftY += (dy-s.shiftY)*step;
      schedule();
    } else {
      s.shiftX = dx;
      s.shiftY = dy;
    }
    s.x += s.shiftX;
    s.y += s.shiftY;
  }
  function placement(s,w,h,full) {
    // Keep an open description on the same side as its star drifts.
    if (full && settled) return s.placement;
    const side = narrow.matches ? s.x > width*.5 :
      s.main ? ['grad','msft','navi'].includes(s.key) : s.x > width*.5;
    const candidates = [];
    const away = focus && !full && !s.main ? s.x < focus.x : side;
    for (const right of [away,!away]) {
      const x = right ? s.x-23-w : s.x+23;
      if (x>=10 && x+w<=width-10) {
        candidates.push({x,y:s.y-11,right});
        // A project title should stay put as the rest of the text appears.
        if (full && s.main) break;
      }
    }
    const x = clamp(side ? s.x-w : s.x,12,width-w-12);
    if (!full || !s.main || !candidates.length) {
      candidates.push({x,y:s.y+24,right:side},{x,y:s.y-24-h,right:side});
      const centered = clamp(s.x-w/2,12,width-w-12);
      candidates.push({x:centered,y:s.y+26,right:side},{x:centered,y:s.y-26-h,right:side});
    }
    let best, score = Infinity;
    // Keep satellite captions out of the direct line to their neighbors.
    const peers = !s.main && focus ? (full ? s.neighbors : [focus]) : [];
    for (const c of candidates) {
      const {x,y} = c;
      const overlaps = r => x < r.x+r.w+9 && x+w+9 > r.x && y < r.y+r.h+6 && y+h+6 > r.y;
      const box = {x,y,w,h};
      let cost = occupied.some(overlaps) || y < -129 ? 100 : 0;
      for (const other of stars) {
        if (other !== s && touches(box,other)) cost += other.main ? 5 : 1;
      }
      if (peers.some(peer => {
        const dx = peer.x-s.x, dy = peer.y-s.y;
        const t = Math.min(1,36/Math.hypot(dx,dy));
        return Math.abs(s.x+dx*t-x-w/2)<w/2+8 && Math.abs(s.y+dy*t-y-h/2)<h/2+8;
      })) cost += .5;
      if (cost < score) {best = c; score = cost;}
      if (!score) break;
    }
    if (score >= 1 && !full) return;
    return {dx:best.x-s.x,dy:best.y-s.y,right:best.right};
  }
  function show(s, alpha, full = false) {
    const w = full ? s.fullW : s.w, h = full ? s.fullH : s.h;
    const pos = placement(s,w,h,full);
    if (!pos) return;
    if (full) s.placement = pos;
    const {right} = pos;
    const left = s.x+pos.dx, y = s.y+pos.dy;
    const dx = pos.dx + (right ? w-s.w : 0);
    s.caption.classList.toggle('right',right);
    s.caption.style.transform = 'translate('+dx+'px,'+pos.dy+'px)';
    s.caption.style.setProperty('--visibility',alpha.toFixed(2));
    s.label = {x:left,y,w,h};
    occupied.push(s.label);
    // Keep the empty space beside a short title open for the lines.
    maskText(s.hole,s.x+dx,y,s.w,s.h);
    if (full && h>s.h) maskText(s.detailHole,right ? left+w-s.moreW : left,y+s.h,s.moreW,h-s.h);
    else attr(s.detailHole,'width',0);
  }
  function paint() {
    frame = 0;
    if (app.hidden) return;
    const screen = scrollY - top;
    const center = screen + innerHeight/2;
    // More relative motion near the center, bounded at both edges.
    const falloff = Math.max(320,innerHeight*.45);
    const tight = narrow.matches;
    const extra = tight && pin ? pin.fullH+8 : 0;
    let moving = false;
    for (const s of stars) {
      const target = extra && s.base>pin.base+40 ? extra : 0;
      if (calm.matches || reveal === 'instant' || Math.abs(target-s.gap)<.5) s.gap = target;
      else {s.gap += (target-s.gap)*.24; moving = true;}
      const drift = calm.matches ? 0 : s.depth*Math.tanh((center-s.base-s.gap)/falloff);
      s.y = Math.round((s.base+s.gap+drift)*10)/10;
      s.x = s.baseX;
      s.label = null;
    }
    if (moving) schedule();
    map.style.height = (height+extra)+'px';
    occupied.length = textBounds.length = 0;
    if (focus) {
      // If the previous description nudged this star, keep that offset
      // under the pointer until it is selected or the preview ends.
      if (pin || calm.matches) makeRoom(focus,null);
      else {
        focus.x += focus.shiftX;
        focus.y += focus.shiftY;
      }
      show(focus,1,true);
    }
    for (const s of stars) if (s !== focus) makeRoom(s,focus?.label);
    if (focus) for (const n of focus.neighbors) show(n,.96);
    if (hover && hover !== focus && !hover.label) show(hover,.95);
    let near = null, distance = 105;
    if (pointer && !focus) for (const s of stars) {
      if (s.main) continue;
      const delta = Math.hypot(s.x-pointer.x,s.y-screen-pointer.y);
      if (delta<distance) {near=s;distance=delta;}
    }
    if (near) show(near,clamp((105-distance)/60,0,1));
    for (const s of chapters) {
      if (s.label) continue;
      const p = (s.y-screen)/innerHeight;
      const fade = clamp(Math.min((p-.11)/.17,(1-p)/.2),0,1);
      const wake = s === chapters[0] ? 1 : clamp((scrollY-12-s.base*.12)/130,0,1);
      const opacity = fade*wake*(focus ? .32 : 1);
      if (opacity>.08) show(s,opacity);
    }
    draw();
    settled = !moving;
    for (const s of stars) {
      s.el.style.transform = 'translate('+s.x+'px,'+s.y+'px)';
      s.el.classList.toggle('visible',!!s.label);
      s.el.classList.toggle('near',s===near);
      if (!s.label) {
        attr(s.hole,'width',0);
        attr(s.detailHole,'width',0);
      }
    }
    if (reveal && pin && !moving) {
      const start = Math.min(pin.y-22,pin.label.y);
      const end = Math.max(pin.y+22,pin.label.y+pin.label.h);
      if (reveal === 'instant' || start-screen<85 || end-screen>innerHeight-35) {
        scrollTo({top:top+start-Math.max(88,(innerHeight-end+start)/2),
          behavior:calm.matches || reveal==='instant' ? 'instant' : 'smooth'});
      }
      reveal = false;
    }
  }
  function select(star,restore=false) {
    clearTimeout(pending);
    hover = pointer = null;
    if (pin) {
      pin.button.setAttribute('aria-pressed','false');
      if (pin.link) pin.link.tabIndex = -1;
    }
    if (pin !== star && narrow.matches) settled = false;
    pin = star;
    if (pin) {
      pin.button.setAttribute('aria-pressed','true');
      if (pin.link) pin.link.tabIndex = 0;
    }
    reveal = pin && (restore ? 'instant' : 'auto');
    if (!restore) {
      const url = new URL(location.href);
      url.hash = pin ? 'star-'+pin.key : '';
      history.replaceState(history.state,'',url);
    }
    illuminate(pin);
    schedule();
  }
  function restore() {
    select(location.hash.startsWith('#star-') ? byKey.get(location.hash.slice(6)) || null : null,true);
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
    if (app.hidden || e.key!=='Escape' || document.documentElement.classList.contains('menu-open')) return;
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
    // The phone menu closes through its own cross-document transition.
    if (document.documentElement.classList.contains('menu-open')) return;
    if (link !== north && !views[link.dataset.nav]) return;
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
  document.fonts.ready.then(measure);
  addEventListener('resize',measure);
  addEventListener('scroll',schedule,{passive:true});
  calm.addEventListener('change',() => {
    if (calm.matches) stopOpening();
    settled = false;
    schedule();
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
