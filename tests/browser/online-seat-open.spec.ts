import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, bossOf, canPlay, comeBack, fight, look, mate, playOut, record, rejoin, results, roomPage, rows, vote, weaken } from './online-field';

test.use({ reducedMotion: 'reduce' });

// 3 位玩家進同一場戰鬥：房主、客1、客2。
const battle = (player: () => Promise<Page>) => fight(player, ['房主', '客1', '客2'], { room: '開放房' });

test('所有在線真人選開放席位：席位顯示已開放，新玩家免密碼接手並接上戰況，原玩家的舊憑證失效', async ({ player }) => {
  test.setTimeout(240_000);
  const [host, one, two] = await battle(player);
  await two.close();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  // 沒有開放之前，路人看不到進行中的房間。
  const stranger = await player();
  await stranger.goto(roomPage);
  await stranger.getByRole('textbox', { name: '玩家 ID' }).fill('新人');
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rows(stranger)).toHaveCount(0);
  // 只有一個人選開放：還差一個人。
  await vote(host, '開放席位', '客2').click();
  await expect(host.locator('#votes .tally')).toContainText('開放席位 1／2');
  await expect(rows(stranger)).toHaveCount(0);
  await vote(one, '開放席位', '客2').click();
  // 已開放：選項消失，只剩說明。
  await expect(host.locator('#votes')).toContainText('已開放');
  await expect(host.getByRole('button', { name: '開放席位（客2）', exact: true })).toHaveCount(0);
  await expect(host.getByRole('button', { name: /強制/ })).toHaveCount(0);
  // 大廳顯示開放席位，免密碼加入。
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rows(stranger)).toHaveCount(1);
  await expect(rows(stranger)).toContainText('開放席位');
  await expect(rows(stranger).locator('input')).toHaveCount(0);
  const before = await look(host), colors = await mate(host, 2).locator('.dot').getAttribute('class');
  await rows(stranger).getByRole('button', { name: '接手席位' }).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 40_000 });
  await canPlay(stranger);
  // 隊友的畫面都立刻換成新玩家的 ID，席位與顏色不變；新玩家操作的就是這一席。
  for (const page of [host, one]) {
    await expect(mate(page, 2).locator('.who')).toHaveText('新人');
    await expect(mate(page, 2)).toHaveAttribute('aria-label', /^新人，/);
    await expect(mate(page, 2).locator('.dot')).toHaveClass(colors!);
  }
  await expect(mate(stranger, 2)).toHaveCount(0);
  await expect(mate(stranger, 0).locator('.who')).toHaveText('房主');
  // 新玩家接手時，戰況與暫停前一致，而且之後兩端仍一致。
  expect((await look(stranger)).rules).toBe(before.rules);
  await agree([host, one, stranger]);
  // 接手的新玩家用自己的存檔結算：這份委託記為出戰過，獲勝的獎勵寫進他的存檔，不影響別人原本的紀錄。
  const boss = await bossOf(stranger);
  expect((await record(stranger, boss))?.seen).toBe(true);
  expect((await record(one, boss))?.wins ?? 0).toBe(0);
  await weaken([host, one, stranger], 1);
  await playOut(stranger);
  await expect(results(stranger)).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => (await record(stranger, boss))?.wins).toBe(1);
  expect(await record(stranger, boss)).toMatchObject({ ore: 3, core: 1, wins: 1 });
  // 原玩家再回來：被拒絕並說明席位已被接手，憑證也被清掉。
  const back = await comeBack(two, '客2');
  await rejoin(back).click();
  await expect(back.locator('#alert')).toContainText('已被新玩家接手');
  expect((await record(back, boss))?.wins ?? 0).toBe(0);
  await back.getByRole('button', { name: '重整大廳' }).click();
  await expect(rows(back)).toHaveCount(0);
});

test('房主強制開放席位；原玩家在新玩家接手前仍可用憑證回來並取消開放', async ({ player }) => {
  test.setTimeout(180_000);
  const [host, one, two] = await battle(player);
  await two.close();
  await expect(one.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await vote(one, '等待', '客2').click();
  await host.getByRole('button', { name: '強制開放席位（客2）' }).click();
  await expect(one.locator('#votes')).toContainText('已開放');
  const back = await comeBack(two, '客2');
  await rejoin(back).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await canPlay(back);
  await agree([host, one, back]);
  // 開放已取消：路人看不到這個房間。
  const stranger = await player();
  await stranger.goto(roomPage);
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rows(stranger)).toHaveCount(0);
});
