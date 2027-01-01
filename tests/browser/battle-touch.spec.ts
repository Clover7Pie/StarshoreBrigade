import type { Page } from '@playwright/test';
import { arrived, expect, test } from './puppet-site';

// 選到有標記的牌：第一次夥伴說這張會怎樣，之後只有短標籤，都不擋操作；巨蟹第四階提醒潮牌。
test.describe.configure({ timeout: 180_000 });
interface Play {
  battle: {
    seat: number; rehearse(change: object): void;
    session: { shown: { rows: { hand: { id: number; color: number; mark?: { icon: string } | null }[] }[] } };
    book: { partners(first: number): readonly number[] }; hand: { picker: { clear(): void } };
  };
  starshore: { rebuild(): Promise<unknown> };
}
const view = <T, A = undefined>(page: Page, run: (window: Play, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
/** known 是之前說過的話。 */
async function fight(page: Page, site: string, boss: string, known: string[], change?: object) {
  await page.addInitScript(hints => { if (!localStorage.getItem('starshore.hunt.port.26')) localStorage.setItem('starshore.hunt.port.26', JSON.stringify({ version: 26, team: 4, maxTeam: 4, scene: 'port', story: ['prologue'], hints })); }, known);
  await page.goto(`${site.replace('&puppet=chidori', '')}&battle=${boss}&seed=7`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await page.waitForSelector('.battle[data-state=pick]:not(.deaf)', { timeout: 60_000 });
}
/** 有標記、也配得到的一張，和它的對象；另一張沒有標記的。 */
const cards = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { hand } = session.shown.rows[seat]!, at = hand.findIndex(({ mark }, i) => mark && book.partners(i).length > 0);
  return { bomb: hand[at]!.id, mate: hand[book.partners(at)[0]!]!.id, plain: hand.find(({ mark }) => !mark)!.id, count: hand.length };
});
const card = (page: Page, id: number) => page.locator(`.hand:not(.rescue) .hc[data-id="${id}"]`);

test('第一次選到炸彈牌：夥伴說一句，說著的時候照樣能配；之後只有短標籤，換牌就收掉', async ({ page, site }) => {
  await fight(page, site, 'lava', ['boss:lava:bomb']);
  const words = page.locator('.whisper .note'), tag = page.locator('.note.touch'), { bomb, mate, plain, count } = await cards(page);
  await expect(tag).toBeHidden();
  await card(page, bomb).click();
  await expect(words).toBeVisible({ timeout: 10_000 }); await expect(words).toContainText('炸彈');
  await expect(tag).toBeHidden();
  // 看夠久就算說過；放下再選，只剩短標籤
  await page.waitForTimeout(2500);
  await view(page, w => w.battle.hand.picker.clear());
  await expect(page.locator('.whisper')).toBeHidden({ timeout: 10_000 });
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('starshore.hunt.port.26')!) as { hints: string[] }).hints)).toContain('boss:lava:touch-bomb');
  await card(page, bomb).click();
  await expect(tag).toBeVisible(); await expect(tag).toHaveText('配掉就不會爆'); await expect(page.locator('.whisper')).toBeHidden();
  const at = (await tag.boundingBox())!, rail = (await page.locator('.rail').boundingBox())!;
  expect(at.x).toBeGreaterThanOrEqual(0); expect(at.y + at.height).toBeLessThanOrEqual(rail.y);
  // 沒有標記的牌不寫
  await view(page, w => w.battle.hand.picker.clear());
  await expect(tag).toBeHidden();
  await card(page, plain).click(); await expect(tag).toBeHidden();
  await view(page, w => w.battle.hand.picker.clear());
  // 標籤亮著時照樣配得掉
  await card(page, bomb).click(); await expect(tag).toBeVisible(); await card(page, mate).click();
  await expect.poll(() => view(page, w => w.battle.session.shown.rows[w.battle.seat]!.hand.length), { timeout: 30_000 }).toBeLessThan(count);
  await expect(tag).toBeHidden();
});

test('巨蟹第四階：夥伴提醒潮牌', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '和視窗大小無關，手機放得下就好');
  await fight(page, site, 'crab', [], { boss: 100 });
  const words = page.locator('.whisper .note');
  await expect(words).toContainText('潮牌', { timeout: 40_000 });
  const { left, right } = await words.evaluate(el => { const { left, right } = el.getBoundingClientRect(); return { left, right }; });
  expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(page.viewportSize()!.width);
});
