import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, canPlay, fight, look, mate, nextButton, pairUp, playOut, results, waveOver } from './online-field';

test.use({ reducedMotion: 'reduce' });

const battle = (player: () => Promise<Page>) => fight(player, ['小熊', '小狐']);

test('兩人進同一場戰鬥，各自只能操作自己的席位', async ({ player }) => {
  const [host, guest] = await battle(player);
  // 兩邊的開局一樣：同一副牌、同一個首領血量。
  const start = await agree([host, guest]);
  for (const [seat, page] of [host, guest].entries()) {
    // 大牌只有自己的一手；隊友只有一張頭像牌，點了只是說明，不能接手。
    await expect(page.locator('.hand .hc')).toHaveCount(start.hands[seat]!.length);
    await expect(page.locator('.crewmates .mate-card')).toHaveCount(1);
    await mate(page, 1 - seat).click();
    await expect(page.locator('.told')).toContainText(['小狐', '小熊'][seat]!);
    expect(await page.evaluate(() => (window as unknown as { battle: { seat: number } }).battle.seat)).toBe(seat);
    // 替別人的席位下指令不成立。
    expect(await page.evaluate(other => (window as unknown as { battle: { match: { play(move: object): boolean } } }).battle.match.play({ kind: 'pair', seat: other, indices: [0, 1] }), 1 - seat)).toBe(false);
  }
  expect((await agree([host, guest])).rules).toBe(start.rules);
});

test('各出數招後，兩邊的首領血量與各席牌陣逐項一致', async ({ player }) => {
  const [host, guest] = await battle(player);
  const before = (await look(host)).boss;
  await pairUp(host);
  for (const page of [host, guest]) await expect.poll(async () => (await look(page)).pairs[0]).toBe(1);
  await pairUp(guest);
  for (const page of [host, guest]) await expect.poll(async () => (await look(page)).pairs[1]).toBe(1);
  expect((await agree([host, guest])).boss).toBeLessThan(before);
});

test('兩席同時出招，結果以房主收到的順序為準，兩邊一致', async ({ player }) => {
  const [host, guest] = await battle(player);
  await Promise.all([pairUp(host), pairUp(guest)]);
  for (const page of [host, guest]) await expect.poll(async () => (await look(page)).pairs).toEqual([1, 1]);
  await agree([host, guest]);
});

test('打完一波後，兩邊顯示相同的結果', async ({ player }) => {
  test.setTimeout(120_000);
  const [host, guest] = await battle(player);
  await Promise.all([playOut(host), playOut(guest)]);
  await waveOver(host); await waveOver(guest);
  const end = await agree([host, guest]);
  expect(end.phase).toBe('end');
  // 朗讀的結果（第幾波、守住或受傷、首領剩多少）也一樣，受傷的數字是各人自己的。
  const told = (page: Page) => page.locator('.battle > .sr').innerText().then(text => text.replace(/，[^。]*。/, '。'));
  expect(await told(guest)).toBe(await told(host));
  expect(await told(host)).toContain(`首領剩 ${end.boss} 血`);
});

test('各人自己選速度和演出設定，不影響別人和結果', async ({ player }) => {
  test.setTimeout(150_000);
  const [host, guest] = await battle(player);
  await guest.getByRole('button', { name: '兩倍速' }).click();
  await expect(guest.getByRole('button', { name: '兩倍速' })).toHaveAttribute('aria-pressed', 'true');
  await expect(host.getByRole('button', { name: '兩倍速' })).toHaveAttribute('aria-pressed', 'false');
  // 自動戰鬥和教學只屬於單人。
  for (const page of [host, guest]) { await expect(page.locator('[data-act=auto]')).toBeHidden(); await expect(page.locator('.coach')).toHaveCount(0); }
  await Promise.all([playOut(host), playOut(guest)]);
  await waveOver(host); await waveOver(guest);
  await agree([host, guest]);
  if (await results(host).isVisible()) return;
  await nextButton(host).click();
  for (const page of [host, guest]) await canPlay(page);
  expect((await agree([host, guest])).wave).toBe(2);
  // 一個人開著選單，戰鬥不停，隊友照樣出招。
  await guest.getByRole('button', { name: '選單', exact: true }).click();
  await expect(guest.locator('.pause-sheet')).toContainText('戰鬥還在進行');
  await expect(guest.getByRole('button', { name: '重試這波' })).toBeHidden();
  await pairUp(host);
  await expect.poll(async () => (await look(guest)).pairs[0]).toBe(1);
  await guest.getByRole('button', { name: '繼續' }).click();
  await agree([host, guest]);
});
