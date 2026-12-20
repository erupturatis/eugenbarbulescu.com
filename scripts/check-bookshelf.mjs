import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const playground = createRequire(new URL('../../linear-algebra-playground/package.json', import.meta.url));
const { chromium } = playground('playwright-core');
const browser = await chromium.launch({channel: process.env.GITHUB_ACTIONS ? 'chrome' : undefined});
try {
  for (const [width, height] of [[1280, 900], [1100, 560], [390, 844]]) {
    const page = await browser.newPage({viewport: {width, height}, reducedMotion: 'reduce'});
    await page.goto(new URL('/bookshelf/', process.env.SITE_PREVIEW || 'http://127.0.0.1:4397').href);
    await page.locator('input[type=search]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const back = page.locator('.back-link');
    const shelf = page.locator('.spines');
    const before = await back.boundingBox();
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const after = await back.boundingBox();
    assert(after.y >= 0 && after.y + after.height < height);
    if (width > 780) {
      assert.equal(after.y, before.y, 'The return link moved with the list');
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 2));
      const listTop = await page.evaluate(() => scrollY);
      assert(listTop > height);
      const overflow = await shelf.evaluate(el => el.scrollHeight - el.clientHeight);
      if (height === 560) assert(overflow > 0, 'Expected a separate scroll area on short screens');
      if (overflow > 0) {
        await shelf.hover();
        await page.mouse.wheel(0, overflow + 100);
        await page.waitForFunction(() => document.querySelector('.spines').scrollTop > 0);
        assert.equal(await page.evaluate(() => scrollY), listTop);
        assert.deepEqual(await back.boundingBox(), before);
        const offset = await shelf.evaluate(el => el.scrollTop);
        await page.evaluate(() => scrollBy(0, 250));
        assert.equal(await shelf.evaluate(el => el.scrollTop), offset);
      }
    } else {
      await page.locator('.jump').click();
    }
    const spine = shelf.locator('a').first();
    await spine.click();
    const target = page.locator(await spine.getAttribute('href'));
    assert(await target.evaluate(el => el.matches(':target')));
    const row = await target.boundingBox();
    assert(row.y >= (await back.boundingBox()).y + after.height && row.y + row.height <= height);
    await back.click();
    await page.waitForURL('**/about/');
    await page.close();
    console.log('Checked bookshelf navigation at', width, height);
  }
} finally {
  await browser.close();
}
