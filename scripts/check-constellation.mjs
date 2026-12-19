// Run with the local site running on port 4397. Use the same Chromium
// installation as the adjacent playground's browser tests.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const playground = createRequire(new URL('../../linear-algebra-playground/package.json', import.meta.url));
const { chromium } = playground('playwright-core');
const browser = await chromium.launch({channel: process.env.GITHUB_ACTIONS ? 'chrome' : undefined});
try {
  for (const [width, height] of [[320,568], [390,844], [446,880], [768,1024], [821,760], [1024,768], [1440,900]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion:'no-preference' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:4397/');
    // Keep scroll parallax enabled, but inspect the settled text immediately.
    await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
    const count = await page.evaluate(async () => {
      await document.fonts.ready;
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      // Allow the scroll event and the map's scheduled repaint to finish.
      async function settle() { await frame(); await frame(); }
      await settle();
      const nodes = [...document.querySelectorAll('.node')];
      const sky = JSON.parse(document.querySelector('#sky-data').textContent);
      const overlaps = (a,b,gap) => a.left < b.right+gap && a.right+gap > b.left &&
        a.top < b.bottom+gap && a.bottom+gap > b.top;
      if (nodes.length !== Object.keys(sky.stars).length) throw Error('Star count mismatch');
      // Include hidden captions so a newly revealed neighbour is compared
      // with its own resting position, even on the first interaction.
      const offsets = () => nodes.map(node => {
        const point = node.querySelector('.point').getBoundingClientRect();
        return ['label','.more'].flatMap(selector => {
          const box = node.querySelector(selector).getBoundingClientRect();
          return [box.x-point.x,box.y-point.y,box.width,box.height];
        });
      });
      const resting = offsets();
      function checkPositions(action) {
        offsets().forEach((values,i) => {
          if (values.some((v,j) => Math.abs(v-resting[i][j]) > .1)) {
            throw Error(nodes[i].dataset.key+' moved during '+action);
          }
        });
      }
      const points = () => nodes.map(n => n.querySelector('.point').getBoundingClientRect());
      function checkPoints(before, action) {
        points().forEach((p,i) => {
          if (Math.hypot(p.x-before[i].x,p.y-before[i].y) > .1) {
            throw Error(nodes[i].dataset.key+' shifted during '+action);
          }
        });
      }
      // Balanced captions can be much wider than their longest rendered line.
      // Check the actual cutouts after scrolling, including dates and links.
      function checkMask(node,selected) {
        const key = node.dataset.key;
        const mask = document.getElementById('caption-lines-'+key);
        const details = mask.lastElementChild;
        if (mask.getAttribute('display') === 'none' ||
            (details.getAttribute('display') !== 'none') !== selected) {
          throw Error('Wrong mask visibility for '+key);
        }
        for (const [part,group] of [[node.querySelector('label'),mask.firstElementChild],
                                    [node.querySelector('.more'),details]]) {
          if (group === details && !selected) continue;
          const text = document.createTreeWalker(part,NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          let i = 0;
          while (text.nextNode()) {
            if (!text.currentNode.data.trim()) continue;
            range.selectNodeContents(text.currentNode);
            for (const line of range.getClientRects()) {
              if (!line.width || !line.height) continue;
              const rect = group.children[i++];
              const box = rect.getBBox();
              const corner = new DOMPoint(box.x,box.y).matrixTransform(rect.getScreenCTM());
              const margins = [line.left-corner.x, line.top-corner.y,
                corner.x+box.width-line.right, corner.y+box.height-line.bottom];
              if (margins.some(gap => gap < 4.5 || gap > 6.5)) throw Error('Loose or clipped mask for '+key+': '+margins);
            }
          }
          if (i !== group.children.length) throw Error('Extra mask for '+key);
        }
      }
      // Compare rendered path endpoints to the actual buttons, including
      // edges between two moving stars. Ignore the previous fading group.
      function checkLines(source, group, dots) {
        const targets = new Set(group);
        targets.delete(source);
        const center = key => {
          const r = dots[nodes.findIndex(n => n.dataset.key === key)];
          return new DOMPoint(r.x+r.width/2,r.y+r.height/2);
        };
        for (const path of document.querySelectorAll('.connections g:not(.leaving) path')) {
          const screen = path.getScreenCTM();
          const start = path.getPointAtLength(0).matrixTransform(screen);
          const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(screen);
          const near = (a,b) => Math.hypot(a.x-b.x,a.y-b.y) < .5;
          if (!near(start,center(source))) throw Error('Detached line at '+source);
          const target = [...targets].find(key => near(end,center(key)));
          if (!target) throw Error('Detached destination from '+source);
          targets.delete(target);
        }
        if (targets.size) throw Error('Missing lines from '+source+' to '+[...targets]);
      }
      for (const node of nodes) {
        const key = node.dataset.key;
        const button = node.querySelector('.point');
        button.scrollIntoView({block:'center'});
        await settle();
        const initial = scrollY;
        const before = points();
        const low = initial-innerHeight/4, high = initial+innerHeight/4;
        scrollTo(0,low);
        await settle();
        const lowScroll = scrollY;
        const idle = points();
        node.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
        await frame();
        checkPoints(idle,'hover on '+key);
        scrollTo(0,initial);
        await settle();
        checkPoints(before,'scrolling while hovering on '+key);
        checkPositions('hover on '+key);
        node.querySelector('label').click();
        await frame();
        if (scrollY !== initial) throw Error('Selection scrolled the map at ' + key);
        checkPoints(before,'selection of '+key);
        const group = new Set([key, ...sky.connections.filter(edge => edge.includes(key)).flat()]);
        for (const y of [initial,low,high]) {
          scrollTo(0,y);
          await settle();
          if (y === low) checkPoints(idle,'scrolling with '+key+' selected');
          checkPositions('selection of '+key);
          const boxes = [];
          const dots = points();
          checkLines(key,group,dots);
          for (const item of nodes) {
            const name = item.dataset.key;
            if (group.has(name) && !item.matches('.lit.visible')) throw Error(key+' lost '+name);
            if (!item.matches('.visible')) continue;
            checkMask(item,name===key);
            const parts = [item.querySelector('label')];
            if (name === key) parts.push(item.querySelector('.more'));
            for (const part of parts) {
              const box = part.getBoundingClientRect();
              if (box.left < 6 || box.right > innerWidth-6) throw Error(key+' clips '+name);
              const dot = dots.findIndex(d => overlaps(d,box,0));
              if (dot >= 0) throw Error(key+' places '+name+' over '+nodes[dot].dataset.key);
              for (const prev of boxes) {
                if (prev.name !== name && overlaps(prev.box,box,8)) throw Error(key+' overlaps '+prev.name+' and '+name);
              }
              boxes.push({name,box});
            }
          }
        }
        // Measure motion relative to the document, excluding ordinary scrolling.
        // At the ends of the page the browser can clamp the scroll range.
        const pinned = points();
        const distance = scrollY-lowScroll;
        if (node.matches('.satellite') && distance >= innerHeight*.48) {
          const i = nodes.indexOf(node);
          const drift = pinned[i].y-idle[i].y+distance;
          const minimum = innerWidth <= 820 ? 18 : 32;
          if (drift < minimum) throw Error(key+' lost parallax while selected at '+innerWidth);
        }
        button.click();
        await frame();
        checkPoints(pinned,'deselection of '+key);
        checkPositions('deselection of '+key);
      }
      return nodes.length;
    });
    assert.deepEqual(errors, []);
    console.log(`Checked ${count} stars at ${width} × ${height}`);
    await page.close();
  }

  // Watch the interval between releasing a real touch and finishing the page
  // change. Checking only the final position misses a jump back to Home.
  const phone = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true});
  await phone.goto('http://127.0.0.1:4397/');
  const touch = await phone.context().newCDPSession(phone);
  const about = phone.locator('#nav-about');
  const {x,y,width,height} = await about.boundingBox();
  const point = {x:x+width/2,y:y+height/2};
  for (const type of ['touchCancel','touchEnd']) {
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await phone.waitForSelector('#nav-about[data-highlight]');
    if (type === 'touchEnd') await about.evaluate(link => {
      window.lostHighlight = false;
      new MutationObserver(() => { window.lostHighlight = true; })
        .observe(link,{attributes:true,attributeFilter:['data-highlight']});
    });
    await touch.send('Input.dispatchTouchEvent',{type,touchPoints:[]});
    if (type === 'touchCancel') {
      await phone.waitForSelector('[data-nav=home][data-highlight]');
    } else {
      await phone.waitForSelector('#nav-about[aria-current][data-highlight]');
      assert.equal(await phone.evaluate(() => window.lostHighlight), false, 'Navbar bounced on touch release');
    }
  }
  // Hold Work in flight while a second tap switches About to Home in place.
  const work = await phone.locator('[data-nav=work]').boundingBox();
  const home = await phone.locator('[data-nav=home]').boundingBox();
  const isWork = req => req.isNavigationRequest() && new URL(req.url()).pathname === '/work/';
  await phone.route('**/work/', route => {
    if (!isWork(route.request())) return route.continue();
    // Leave the document request paused until the browser cancels it.
  });
  const started = phone.waitForRequest(isWork, {timeout:5000});
  await phone.touchscreen.tap(work.x+work.width/2,point.y);
  await started;
  const cancelled = phone.waitForEvent('requestfailed', {predicate:isWork, timeout:5000});
  await phone.touchscreen.tap(home.x+home.width/2,point.y);
  await cancelled;
  await phone.waitForSelector('[data-nav=home][aria-current][data-highlight]');
  assert.equal(new URL(phone.url()).pathname, '/', 'An earlier request replaced the last tap');
  await phone.close();
  console.log('Checked mobile navigation on tap, cancellation and rapid retargeting');
} finally {
  await browser.close();
}
