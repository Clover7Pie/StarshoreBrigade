import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, canPlay, comeBack, entered, fight, look, mate, pairUp, rejoin, vote } from './online-field';

test.use({ reducedMotion: 'reduce' });

// 3 位玩家進同一場戰鬥：房主、客1、客2。
const battle = (player: () => Promise<Page>) => fight(player, ['房主', '客1', '客2'], { room: '轉移房' });
const note = (page: Page) => page.locator('#transferNote');
/** 這一位手上這一場的場次。同一場的收穫只領一次，靠它認。 */
const trip = (page: Page): Promise<string> => page.evaluate(() => {
  const key = Object.keys(localStorage).find(key => key.startsWith('starshore-online-seat:'))!;
  return JSON.parse(localStorage.getItem(key)!).trip.id;
});
const rules = async (page: Page) => (await look(page)).rules;

test('房主關閉頁面：順位第二的玩家接手，戰況回到本波開頭；連續兩位房主斷線仍能轉移，原房主憑證回來是一般成員', async ({ player }) => {
  test.setTimeout(300_000);
  const [host, one, two] = await battle(player);
  const start = (await agree([host, one, two])).rules;
  const trips = [await trip(one), await trip(two)];
  expect(trips[0]).toBeTruthy();
  // 這一波先打出一些進度，轉移後這些進度要作廢。
  await pairUp(one);
  await expect.poll(async () => (await rules(one)) !== start, { timeout: 10_000 }).toBe(true);
  await agree([one, two]);

  await host.close();
  for (const page of [one, two]) {
    await expect(note(page)).toContainText('房主 房主 斷線了，由 客1 接手房主', { timeout: 40_000 });
    await expect(note(page)).toContainText('回到本波開頭');
    // 原房主的席位視為斷線席位，戰鬥暫停；投票照常運作。
    await expect(page.locator('#pause')).toBeVisible();
    await expect(page.locator('#votes')).toContainText('房主');
  }
  await expect.poll(() => rules(one), { timeout: 30_000 }).toBe(start);
  await expect.poll(() => rules(two), { timeout: 30_000 }).toBe(start);
  // 接手房主或跟著換房主，都還是同一場。
  expect([await trip(one), await trip(two)]).toEqual(trips);
  // 只有新房主有強制按鈕。
  await expect(one.getByRole('button', { name: /強制/ }).first()).toBeVisible();
  await expect(two.getByRole('button', { name: /強制/ })).toHaveCount(0);
  await vote(one, 'AI 代理', '房主').click();
  await vote(two, 'AI 代理', '房主').click();
  await expect(one.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(two.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await agree([one, two]);
  await canPlay(two);

  // 第二位房主也斷線：最後剩下的人再接手。
  await one.close();
  await expect(note(two)).toContainText('由 客2 接手房主', { timeout: 40_000 });
  await expect(two.locator('#pause')).toBeVisible();
  await expect(two.locator('#votes')).toContainText('客1');
  await vote(two, 'AI 代理', '客1').click();
  await expect(two.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(two.locator('#proxyNote')).toContainText('房主');
  await expect(two.locator('#proxyNote')).toContainText('客1');

  // 原房主用憑證回到大廳的「等待重連」，進的是現在的房主（客2）。他只是一般成員，不能奪回房主。
  const back = await comeBack(host, '房主');
  await rejoin(back).click();
  await expect(back.locator('#pause')).toBeHidden({ timeout: 40_000 });
  // AI 可能已替這個席位收招，手牌鎖著是正常的；只要牌出現、席位還是自己的、戰況一致。
  await entered(back);
  await expect(mate(back, 0)).toHaveCount(0);
  await expect(mate(back, 2).locator('.who')).toHaveText('客2');
  await expect(back.getByRole('button', { name: /強制/ })).toHaveCount(0);
  await agree([back, two]);
});
