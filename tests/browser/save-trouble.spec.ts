import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectReadable, expectTidy } from './shell-audit';
import { arrived, expect, settled, test } from './shell-site';

// 存檔壞掉、寫不進去、被別的分頁蓋掉時，玩家看得到說明。文字本身的規則在 tests/unit/save-trouble.test.ts。
test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26', fine = { team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'] };
const card = (page: Page) => page.getByRole('alertdialog');
/** 第一次開頁時放好這些內容，重新整理不再放。 */
const put = (page: Page, items: Record<string, string>) => page.addInitScript(items => {
  if (sessionStorage.getItem('put')) return;
  sessionStorage.setItem('put', '1');
  for (const [name, text] of Object.entries(items)) localStorage.setItem(name, text);
}, items);
/** 從現在起進度都寫不進去。 */
const fill = (page: Page) => page.evaluate(() => {
  const write = Storage.prototype.setItem;
  Storage.prototype.setItem = function (name: string, text: string) { if (name.includes('hunt.port')) throw new DOMException('滿了', 'QuotaExceededError'); return write.call(this, name, text); };
});

test('存檔壞掉：標題說一次，按掉就不再跳；可以直接去進度轉移', async ({ page, site }) => {
  await put(page, { [key]: '{壞掉' });
  await page.goto(site);
  await arrived(page, 'title');
  await expect(card(page)).toContainText('進度壞掉了');
  await expect(card(page)).toContainText('另外留著');
  await expect(card(page)).toContainText('匯入');
  for (const [width, height] of [[667, 375], [844, 390], [568, 320]] as const) { await page.setViewportSize({ width, height }); await expectTidy(page); }
  await expectReadable(page);
  // 說明開著時按不到底下的標題。
  await expect(card(page).getByRole('button', { name: '知道了' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.closest('.title') === null)).toBe(true);
  await card(page).getByRole('button', { name: '去進度轉移' }).click();
  await arrived(page, 'transfer');
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
  await page.waitForTimeout(400);
  await expect(card(page)).toHaveCount(0);
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await page.goBack();
  await arrived(page, 'title');
  await page.waitForTimeout(400);
  await expect(card(page)).toHaveCount(0);
  // 原檔沒有被動過。
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe('{壞掉');
});

test('有備份就接回來；還沒看就走開的，到港口再說', async ({ page, site }) => {
  await put(page, { [key]: '{壞掉', [key + '.backup']: whole(fine) });
  await page.goto(site);
  await arrived(page, 'title');
  await expect(card(page)).toContainText('進度接回來了');
  await page.evaluate(() => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open('port'));
  await arrived(page, 'port');
  await expect(card(page)).toContainText('進度接回來了');
  await page.keyboard.press('Escape');
  await expect(card(page)).toHaveCount(0);
  await page.goBack();
  await arrived(page, 'title');
  await page.waitForTimeout(400);
  await expect(card(page)).toHaveCount(0);
});

test('好好的存檔不說話；編成寫不進去當場說，回到港口再說清楚', async ({ page, site }) => {
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await page.waitForTimeout(400);
  await expect(card(page)).toHaveCount(0);
  await startButton(page).click();
  await arrived(page, 'port');
  await fill(page);
  await page.evaluate(() => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open('formation'));
  await arrived(page, 'formation');
  await page.getByRole('group', { name: '要換什麼' }).getByRole('button', { name: '風格' }).click();
  await page.locator('.fm-page button:not([aria-pressed=true])').first().click();
  await expect(page.locator('.fm-toast')).toContainText('這次的進度存不起來');
  await page.goBack();
  await arrived(page, 'port');
  await expect(card(page)).toContainText('進度存不起來');
  await expect(card(page)).toContainText('空間');
  await card(page).getByRole('button', { name: '知道了' }).click();
  await expect(card(page)).toHaveCount(0);
});

test('看完劇情寫不進去，回到港口會說', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await put(page, { [key]: whole({ ...fine, story: ['prologue'] }) });
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await fill(page);
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await arrived(page, 'story');
  await page.getByRole('button', { name: '略過' }).click();
  await expect(page.locator('.story-recap')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();
  // 正要開打，不插嘴。
  await arrived(page, 'battle');
  await page.waitForTimeout(400);
  await expect(card(page)).toHaveCount(0);
  await page.goBack();
  await arrived(page, 'port');
  await expect(card(page)).toContainText('這次的進度存不起來');
});

test('另一個分頁改過：當場說，按重新整理接上最新的進度', async ({ page, site }) => {
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await page.evaluate(() => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open('formation'));
  await arrived(page, 'formation');
  // 先有一次寫不進去，接著別的分頁寫了新的內容。
  await page.evaluate(() => { const hold = Storage.prototype.setItem; Object.assign(window, { hold }); Storage.prototype.setItem = () => { throw Error('滿了'); }; });
  const styles = page.locator('.fm-page button:not([aria-pressed=true])');
  await page.getByRole('group', { name: '要換什麼' }).getByRole('button', { name: '風格' }).click();
  await styles.first().click();
  await expect(page.locator('.fm-toast')).toContainText('存不起來');
  await page.evaluate(([key, text]) => { Storage.prototype.setItem = (window as unknown as { hold: Storage['setItem'] }).hold; localStorage.setItem(key!, text!); }, [key, whole({ ...fine, hints: ['別的分頁'] })]);
  await styles.first().click();
  await expect(card(page)).toContainText('另一個分頁改過進度');
  await expectTidy(page);
  await card(page).getByRole('button', { name: '重新整理' }).click();
  await arrived(page, 'port');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).hints, key)).toContain('別的分頁');
  await expect(card(page)).toHaveCount(0);
});

for (const [kind, title] of [['forge', '討伐成功'], ['lose', '有人倒下了']] as const) test(`結算寫不進去：${title}時照實說，不叫人去鍛造`, async ({ page, site }) => {
  await put(page, { [key]: whole(fine) });
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name: string, text: string) { if (name === 'starshore.hunt.port.26' && sessionStorage.getItem('put') && document.readyState !== 'loading') throw Error('滿了'); return write.call(this, name, text); };
  });
  await page.goto(`${site}&results=${kind}&save`);
  const sheet = page.getByRole('dialog', { name: title });
  await expect(sheet).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.results[data-armed]')).toBeVisible();
  await expect(sheet.getByRole('alert')).toHaveText('這次的進度存不起來');
  await expect(sheet).not.toContainText('已經收好');
  await expect(sheet.getByRole('button', { name: '去鍛造' })).toHaveCount(0);
  for (const [width, height] of [[667, 375], [844, 390], [568, 320]] as const) { await page.setViewportSize({ width, height }); await expectTidy(page, { ignore: '.battle > :not(.results)' }); }
  await sheet.getByRole('button', { name: '回港口' }).click();
  await arrived(page, kind === 'forge' ? 'story' : 'port');
});

test('打贏時別的分頁先存了：結算給「重新整理」，按了接上最新的進度', async ({ page, site }) => {
  await put(page, { [key]: whole(fine) });
  // 第一次寫入時，別的分頁剛好先存了一份
  await page.addInitScript(([key, other]) => {
    const write = Storage.prototype.setItem;
    let first = true;
    Storage.prototype.setItem = function (name: string, text: string) {
      if (name !== key || document.readyState === 'loading') return write.call(this, name, text);
      if (first) { first = false; write.call(this, name, other!); }
      throw Error('滿了');
    };
  }, [key, whole({ ...fine, hints: ['別頁'] })]);
  await page.goto(`${site}&results=forge&save`);
  const sheet = page.getByRole('dialog', { name: '討伐成功' });
  await expect(page.locator('.results[data-armed]')).toBeVisible({ timeout: 60_000 });
  await expect(sheet.getByRole('alert')).toContainText('這次的進度存不起來');
  for (const [width, height] of [[667, 375], [844, 390], [568, 320]] as const) { await page.setViewportSize({ width, height }); await expectTidy(page, { ignore: '.battle > :not(.results)' }); }
  await sheet.getByRole('button', { name: '重新整理' }).click();
  await expect.poll(() => page.evaluate(() => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).type).catch(() => '')).toBe('reload');
  expect(await page.evaluate(key => (JSON.parse(localStorage.getItem(key)!) as { hints: string[] }).hints, key)).toContain('別頁');
});
