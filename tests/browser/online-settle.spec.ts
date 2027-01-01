import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, bossOf, canPlay, fight, look, mate, members, playOut, playToDefeat, record, results, start, weaken } from './online-field';
import { hunt, veteran } from './online-lobby';

test.use({ reducedMotion: 'reduce' });

const log = (page: Page) => page.getByRole('log', { name: '聊天室訊息' });
const enterBattle = (player: () => Promise<Page>) => fight(player, ['小熊', '小狐'], { room: '再戰房' });
/** 把首領打倒，等兩邊的結算蓋上。 */
async function win(pages: Page[]) {
  await weaken(pages, 1);
  await playOut(pages[0]!);
  for (const page of pages) await expect(results(page)).toBeVisible({ timeout: 30_000 });
}

test('打完一場後房主帶全員回原房間，只清除準備，戰鬥中的聊天仍在，房主可換委託再戰', async ({ player }) => {
  test.setTimeout(300_000);
  // 換首領要兩個人都解鎖了別隻。
  const [host, guest] = await fight(player, ['小熊', '小狐'], { room: '再戰房', save: veteran });
  const boss = await bossOf(host);
  // 場上隊友牌的顏色：0 號席位看訪客的畫面，1 號看房主的。
  const colorsBefore = [await mate(guest, 0).locator('.dot').getAttribute('class'), await mate(host, 1).locator('.dot').getAttribute('class')];
  await host.locator('#chatToggle').click();
  await host.getByRole('textbox', { name: '聊天訊息' }).fill('打完了再來一場');
  await host.getByRole('button', { name: '送出' }).click();
  await expect(log(host)).toContainText('打完了再來一場');
  await host.locator('#chatToggle').click();
  await playToDefeat([host, guest]);
  await expect(results(guest)).toBeVisible({ timeout: 20_000 });
  // 場上寫「誰倒下了」用的是玩家自己打的名字，只能當文字顯示，不能變成網頁的一部分。
  expect(await guest.evaluate(() => {
    const { words } = (window as unknown as { battle: { actors: { words: { lost(who: string, places: []): void } } } }).battle.actors;
    words.lost('<u id=x>狐倒下了', []);
    return [document.querySelectorAll('#x').length, [...document.querySelectorAll('.fallen')].at(-1)!.textContent];
  })).toEqual([0, '<u id=x>狐倒下了']);
  // 結算看得到每個人的名字。只有房主能按「回房間」，訪客是灰色的等待房主。
  for (const page of [host, guest]) await expect(results(page).locator('.results-crew small')).toHaveText(['小熊', '小狐']);
  await expect(results(guest).locator('.results-main')).toBeDisabled();
  await expect(results(guest).locator('.results-main')).toHaveText('等待房主');
  await expect(results(guest).getByRole('button', { name: '回房間' })).toHaveCount(0);
  await expect(results(host).getByRole('button', { name: '回房間' })).toBeEnabled();
  await results(host).getByRole('button', { name: '回房間' }).click();
  for (const page of [host, guest]) {
    await expect(page.locator('.battle')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '再戰房' })).toBeVisible();
    await expect(members(page)).toHaveCount(2);
    await expect(page.getByRole('button', { name: '準備開始' })).toBeVisible();
    await expect(page.locator('#members .state.on')).toHaveCount(0);
    await expect(log(page)).toContainText('打完了再來一場');
    // 配裝選單回到房間，沒有被戰鬥清掉。
    await expect(page.locator('#kit [data-pick]').first()).toBeEnabled();
  }
  for (const page of [host, guest]) expect(await page.locator('#members .dot').evaluateAll(dots => dots.map(dot => dot.className))).toEqual(colorsBefore);
  // 兩人各自的存檔都記下這份委託出戰過。
  for (const page of [host, guest]) expect((await record(page, boss))?.seen).toBe(true);
  // 房主換一隻首領再戰，所有人進入新的戰鬥。
  const other = boss === 'crab' ? 'stone' : 'crab';
  await hunt(host, other);
  await start([host, guest]);
  for (const page of [host, guest]) await expect.poll(() => bossOf(page), { timeout: 40_000 }).toBe(other);
  for (const page of [host, guest]) await canPlay(page);
  await agree([host, guest]);
});

test('兩位玩家各自把獎勵寫進自己的存檔，結果與單機結算相同且互不影響', async ({ player }) => {
  test.setTimeout(120_000);
  const [host, guest] = await enterBattle(player);
  const boss = await bossOf(host);
  await win([host, guest]);
  const { best, wave } = await agree([host, guest]).catch(() => look(host));
  const won = { ore: 3, core: 1, wins: 1, best, fastest: wave, flawless: 1, seen: true };
  for (const page of [host, guest]) expect(await record(page, boss)).toMatchObject(won);
  // 同一場重複回報不會重複發放。
  await host.evaluate(() => { const { match, session } = (window as unknown as { battle: { match: { missed(entry: object): void }; session: { battle: { report(event: string): object } } } }).battle; match.missed({ report: session.battle.report('progress') }); });
  for (const page of [host, guest]) expect(await record(page, boss)).toMatchObject(won);
  // 房主按回房間後，兩邊都回到房間，存檔維持。
  await results(host).getByRole('button', { name: '回房間' }).click();
  for (const page of [host, guest]) await expect(page.getByRole('button', { name: '準備開始' })).toBeVisible();
  expect((await record(host, boss))?.ore).toBe(3);
  await expect(host.locator('#saveState')).toHaveText('本機共用存檔');
});

test('存檔寫入失敗時和單機說同一句：這次的進度存不起來', async ({ player }) => {
  test.setTimeout(120_000);
  const [host, guest] = await enterBattle(player);
  await guest.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.includes('hunt.port')) throw new Error('quota');
      return write.call(this, key, value);
    };
  });
  await win([host, guest]);
  await expect(results(guest)).toContainText('這次的進度存不起來');
  await expect(results(host)).not.toContainText('存不起來');
  await results(host).getByRole('button', { name: '回房間' }).click();
  await expect(guest.getByRole('button', { name: '準備開始' })).toBeVisible();
  await expect(guest.locator('#saveState')).toHaveText('這次的進度存不起來');
  await expect(guest.locator('#saveState')).toHaveClass(/error/);
  await expect(host.locator('#saveState')).toHaveText('本機共用存檔');
});
