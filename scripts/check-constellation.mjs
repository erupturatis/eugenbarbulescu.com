// Run with the local site running on port 4397. Use the same Chromium
// installation as the adjacent playground's browser tests.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const playground = createRequire(new URL('../../linear-algebra-playground/package.json', import.meta.url));
const { chromium } = playground('playwright-core');
const browser = await chromium.launch();
try {
  for (const [width, height] of [[320,568], [390,844], [446,880], [768,1024], [821,760], [1024,768], [1440,900]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:4397/');
    // Keep scroll parallax enabled, but inspect the settled text immediately.
    await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
    const count = await page.evaluate(async () => {
      await document.fonts.ready;
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      await frame();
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
      for (const node of nodes) {
        const key = node.dataset.key;
        const button = node.querySelector('.point');
        button.scrollIntoView({block:'center'});
        const initial = scrollY;
        node.dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));
        await frame();
        checkPositions('hover on '+key);
        node.querySelector('label').click();
        await frame();
        if (scrollY !== initial) throw Error('Selection scrolled the map at ' + key);
        const group = new Set([key, ...sky.connections.filter(edge => edge.includes(key)).flat()]);
        for (const delta of [0, -innerHeight/4, innerHeight/4]) {
          scrollTo(0,initial+delta);
          await frame();
          checkPositions('selection of '+key);
          const boxes = [];
          const dots = nodes.map(n => n.querySelector('.point').getBoundingClientRect());
          for (const item of nodes) {
            const name = item.dataset.key;
            if (group.has(name) && !item.matches('.lit.visible')) throw Error(key+' lost '+name);
            if (!item.matches('.visible')) continue;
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
        button.click();
        await frame();
        checkPositions('deselection of '+key);
      }
      return nodes.length;
    });
    assert.deepEqual(errors, []);
    console.log(`Checked ${count} stars at ${width} × ${height}`);
    await page.close();
  }
} finally {
  await browser.close();
}
