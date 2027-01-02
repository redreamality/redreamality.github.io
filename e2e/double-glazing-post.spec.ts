import { test, expect, type Page } from '@playwright/test';

// 《双层玻璃里为什么有一长串灯》：正文内嵌 public/assets/double-glazing-ghost-images/demo.html。
// 互动页把状态暴露在 window.lab，断言直接查物理量，不比对像素。
const DEMO = '/assets/double-glazing-ghost-images/demo.html';
const POSTS = [
  { lang: 'zh', path: '/cn/blog/double-glazing-ghost-images/' },
  { lang: 'en', path: '/blog/double-glazing-ghost-images/' },
] as const;
const HAN = /[\u4e00-\u9fff]/;

async function openDemo(page: Page, query: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${DEMO}?${query}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#info')).not.toBeEmpty();
  return errors;
}

const lab = <T>(page: Page, expr: string) => page.evaluate(expr) as Promise<T>;

for (const { lang, path } of POSTS) {
  test(`post embeds the demo in its own language (${lang})`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('article figure svg')).toHaveCount(2);
    await expect(page.locator('article .katex').first()).toBeAttached();
    const iframe = page.locator('article iframe');
    await iframe.scrollIntoViewIfNeeded();
    const info = iframe.contentFrame().locator('#info');
    await expect(info).toContainText(lang === 'zh' ? '颜色 = 入射角' : 'Colour = angle of incidence');
  });

  test(`demo controls work (${lang})`, async ({ page }) => {
    const errors = await openDemo(page, `embed=1&lang=${lang}`);

    // 每条画出来的光线都到达眼睛，角度和文章第一张表一致（厚度为 0）
    await page.locator('#thick').fill('0');
    await expect.poll(() => lab<number[]>(page, 'lab.images.slice(0, 4).map(m => +m.main.th.toFixed(1))')).toEqual([78.3, 72.7, 67.5, 62.5]);
    expect(await lab<boolean>(page, 'lab.images.every(m => m.dots.every(d => Math.hypot(d.pts.at(-1)[0] - lab.S.eye.x, d.pts.at(-1)[1] - lab.S.eye.y) < .01))')).toBe(true);

    // 有厚度时，像 2 分裂成 4 个主要小点
    await page.locator('#thick').fill('14');
    await page.locator('#split').click();
    await expect.poll(() => lab<string[]>(page, 'lab.chosen().map(d => d.th.toFixed(1))')).toEqual(['72.3', '71.9', '71.4', '71.0']);

    // 点黑条里的小点，只高亮那一条光线
    const box = (await page.locator('#view').boundingBox())!;
    const x = await lab<number>(page, 'lab.spots.find(s => s.d.k === 0 && s.d.G === 0).x');
    await page.locator('#view').click({ position: { x: (x * box.width) / 1280, y: (56 * box.width) / 1280 } });
    await expect.poll(() => lab<unknown>(page, 'lab.S.sel')).toEqual({ k: 0, G: 0 });
    if (lang === 'en') expect(await page.locator('#info').innerText()).not.toMatch(HAN);

    // 扫描与停止
    await page.locator('#scan').click();
    await expect.poll(() => lab<boolean>(page, 'lab.S.scan !== null && lab.S.scan < 89')).toBe(true);
    await page.locator('#scan').click();
    expect(await lab<number | null>(page, 'lab.S.scan')).toBeNull();
    expect(errors).toEqual([]);
  });
}

test('english demo shows no Chinese, and the page fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await openDemo(page, 'lang=en');
  expect(await page.locator('body').innerText()).not.toMatch(HAN);
  expect(await lab<number>(page, 'document.documentElement.scrollWidth - innerWidth')).toBeLessThanOrEqual(0);
});
