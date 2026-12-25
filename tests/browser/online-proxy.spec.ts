import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, comeBack, entered, fight, look, mate, rejoin, vote } from './online-field';

test.use({ reducedMotion: 'reduce' });

// 3 位玩家進同一場戰鬥：房主、客1、客2。
const battle = (player: () => Promise<Page>) => fight(player, ['房主', '客1', '客2'], { room: '代理房' });
const lane = async (page: Page, seat: number) => { const { hands, pairs, health } = await look(page); return JSON.stringify([hands[seat], pairs[seat], health[seat]]); };

test('每個斷線席位有自己的投票；所有在線真人都選 AI 代理才成立，之後由 AI 出招，原玩家仍可接回', async ({ player }) => {
  test.setTimeout(240_000);
  const [host, one, two] = await battle(player);
  const start = await lane(host, 2);
  await two.close();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await expect(host.locator('#votes li')).toHaveCount(1);
  await expect(host.locator('#votes')).toContainText('客2');
  // 只有房主選 AI：還差一個人，仍然暫停；不是房主的人沒有強制按鈕。
  await vote(host, 'AI 代理', '客2').click();
  await expect(host.locator('#votes .tally')).toContainText('1／2');
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await expect(host.getByRole('button', { name: '強制 AI 代理（客2）' })).toBeVisible();
  await expect(one.getByRole('button', { name: /強制/ })).toHaveCount(0);
  // 選了等待或改選都立即重算。
  await vote(one, '等待', '客2').click();
  await expect(host.locator('#votes .tally')).toContainText('1／2');
  await vote(one, 'AI 代理', '客2').click();
  // 全員同意：倒數後戰鬥繼續，由 AI 替客2 出招。
  await expect(host.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(one.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(host.locator('#proxyNote')).toContainText('客2');
  // 代理中的席位保留原玩家的 ID，頭像牌加上 AI；不只房主看得到。
  for (const page of [host, one]) {
    await expect(mate(page, 2).locator('.who')).toHaveText('客2');
    await expect(mate(page, 2).locator('.ai')).toBeVisible();
    await expect(mate(page, 2).locator('.ai')).toHaveText('AI');
  }
  await expect(mate(host, 1).locator('.who')).toHaveText('客1');
  await expect(mate(host, 1).locator('.ai')).toBeHidden();
  await expect.poll(() => lane(host, 2), { timeout: 30_000 }).not.toBe(start);
  await agree([host, one]);
  // AI 代理期間原玩家用憑證回來，馬上接回自己的席位。
  const back = await comeBack(two, '客2');
  await rejoin(back).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 25_000 });
  // AI 可能已替這個席位收招，手牌鎖著是正常的；只要牌出現、戰況一致。
  await entered(back);
  await expect(host.locator('#proxyNote')).toBeHidden();
  await expect(mate(host, 2).locator('.who')).toHaveText('客2');
  await expect(mate(host, 2).locator('.ai')).toBeHidden();
  await agree([host, one, back]);
});

test('房主強制 AI 代理，不管別人選了什麼', async ({ player }) => {
  test.setTimeout(180_000);
  const [host, one, two] = await battle(player);
  await two.close();
  await expect(one.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await vote(one, '等待', '客2').click();
  await host.getByRole('button', { name: '強制 AI 代理（客2）' }).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(one.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(one.locator('#proxyNote')).toContainText('客2');
});
