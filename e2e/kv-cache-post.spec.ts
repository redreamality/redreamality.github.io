import { test, expect, type Page } from '@playwright/test';

// 《KV Cache 从零讲透》：MDX 正文 + <KvFig> 交互图 + public/kv-cache/kv-cache.<lang>.js。
// 断言只看结构和数字，不看文案，中英两版共用。
const POSTS = [
  { lang: 'zh', path: '/cn/blog/kv-cache-step-by-step/' },
  { lang: 'en', path: '/blog/kv-cache-step-by-step/' },
] as const;

async function open(page: Page, path: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  // 脚本是 defer 的，等最后一张图（figStream）画出来再继续
  await expect(page.locator('#streamSvg > *').first()).toBeAttached();
  return errors;
}

const num = async (page: Page, sel: string) => Number((await page.locator(sel).textContent())?.replace(/[^\d.]/g, ''));

for (const { lang, path } of POSTS) {
  test.describe(`kv-cache post (${lang})`, () => {
    test('renders every figure and runs the script without errors', async ({ page }) => {
      const errors = await open(page, path);
      const figs = page.locator('.kvc[data-kvc]');
      expect(await figs.count()).toBeGreaterThanOrEqual(30);
      // fig1 进入视野才开始播放：先滚过去，不依赖它离页顶多远
      await page.locator('#fig1').scrollIntoViewIfNeeded();
      // 由脚本填充的容器都不能是空的
      for (const sel of ['#ar', '#embTable', '#qkv', '#attnSvg', '#tfSide', '#streamSvg', '#sqBars', '#exBody', '#cubeSvg', '#gA', '#gB', '#lgBar', '#lgList']) {
        await expect(page.locator(sel).locator('> *').first(), sel).toBeAttached();
      }
      // 正文标题进了文章目录：10 步 + 回顾
      expect(await page.locator('article h2').count()).toBeGreaterThanOrEqual(11);
      await expect(page.locator('body')).not.toContainText('192.168.');
      expect(errors).toEqual([]);
    });

    test('cache vs no-cache counters diverge step by step', async ({ page }) => {
      await open(page, path);
      await page.locator('#fig6').scrollIntoViewIfNeeded();
      expect([await num(page, '#mA'), await num(page, '#mB')]).toEqual([3, 3]);
      await page.locator('#cNext').click();
      await page.locator('#cNext').click();
      await page.locator('#cNext').click();
      // 不用缓存累计 3+4+5+6，用缓存 3+1+1+1
      expect([await num(page, '#mA'), await num(page, '#mB')]).toEqual([18, 6]);
      await expect(page.locator('#cNext')).toBeDisabled();
      await page.locator('#cPrev').click();
      expect(await num(page, '#mA')).toBe(12);
    });

    test('residual-stream view switches between cached and uncached', async ({ page }) => {
      await open(page, path);
      await page.locator('#figStream').scrollIntoViewIfNeeded();
      expect(await num(page, '#stRun')).toBe(1);
      await page.locator('#stMode button[data-m="0"]').click();
      expect(await num(page, '#stRun')).toBe(4);
      await page.locator('#stNext').click();
      expect(await num(page, '#stRun')).toBe(5);
      await page.locator('#stMode button[data-m="1"]').click();
      expect(await num(page, '#stRun')).toBe(1);
      await page.locator('#stNext').click();
      await expect(page.locator('#stNext')).toBeDisabled();
    });

    test('sqrt(d) slider and transformer part picker respond', async ({ page }) => {
      await open(page, path);
      const slider = page.locator('#sqSlider');
      await slider.scrollIntoViewIfNeeded();
      await slider.fill('5');
      await expect(page.locator('#sqD')).toHaveText('4096');
      await slider.fill('0');
      await expect(page.locator('#sqD')).toHaveText('4');

      const side = page.locator('#tfSide h4');
      await page.locator('#figTf [data-k="ffn"]').click();
      const ffn = await side.textContent();
      await page.locator('#figTf [data-k="kv"]').click();
      await expect(side).not.toHaveText(ffn ?? '');
    });

    test('memory ledger moves KV share when batch size changes', async ({ page }) => {
      await open(page, path);
      await page.locator('#lgBtns').scrollIntoViewIfNeeded();
      const kvRow = page.locator('#lgList .hl .v');
      await expect(kvRow).toHaveText('3.30 GiB');
      await page.locator('#lgBtns .btn[data-m="8192"]').click();
      await expect(kvRow).toHaveText('2.12 GiB');
      await expect(page.locator('#lgBtns .btn[data-m="8192"]')).toHaveClass(/\bon\b/);
    });

    test('figures do not widen the page on desktop or phone', async ({ page }) => {
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await open(page, path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `viewport ${width}`).toBeLessThanOrEqual(0);
      }
    });
  });
}
