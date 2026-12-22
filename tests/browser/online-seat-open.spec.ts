import { type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');
const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');

// 3 位玩家進同一場戰鬥：房主、客1、客2。
async function battle(player: () => Promise<Page>) {
  const pages: Page[] = [];
  for (let i = 0; i < 3; i++) pages.push(await player());
  const [host, ...guests] = pages;
  await host.goto('/room.html');
  await host.getByRole('textbox', { name: '玩家 ID' }).fill('房主');
  await host.getByRole('textbox', { name: '房名' }).fill('開放房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption('3');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '開放房' })).toBeVisible();
  for (const [i, guest] of guests.entries()) {
    await guest.goto('/room.html');
    await guest.getByRole('textbox', { name: '玩家 ID' }).fill('客' + (i + 1));
    await guest.getByRole('button', { name: '重整大廳' }).click();
    await rooms(guest).getByRole('button', { name: '加入' }).click();
    await expect(guest.getByRole('heading', { name: '開放房' })).toBeVisible();
  }
  await expect(members(host)).toHaveCount(3);
  for (const page of pages) await page.getByRole('button', { name: '準備開始' }).click();
  for (const [seat, page] of pages.entries()) {
    await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 25_000 });
  }
  return pages;
}

const lane = async (page: Page, seat: number) => {
  const frame = field(page);
  const cards = await frame.locator(`#lane${seat} .card`).evaluateAll(list => list.map(card => (card as HTMLElement).dataset.c).join(''));
  return [cards, await frame.locator(`#lane${seat} .pairs`).first().innerText(), await frame.locator(`#lane${seat} .hearts`).first().innerText()].join('|');
};
const snapshot = async (page: Page) => [await lane(page, 0), await lane(page, 1), await lane(page, 2), await field(page).locator('#dh').first().innerText()].join('\n');
const vote = (page: Page, choice: string, who: string) => page.getByRole('button', { name: `${choice}（${who}）`, exact: true });
const saveKey = 'starshore.hunt.port.25';
const record = (page: Page, boss: string) => page.evaluate(([key, id]) => {
  const save = JSON.parse(localStorage.getItem(key) ?? '{}');
  return save[id] ?? null;
}, [saveKey, boss]);
const bossOf = (page: Page) => page.evaluate(() =>
  new URLSearchParams((document.querySelector('#battle iframe') as HTMLIFrameElement).dataset.options).get('boss')!);
const rejoin = (page: Page) => rooms(page).getByRole('button', { name: '重新連線' });

test('所有在線真人選開放席位：席位顯示已開放，新玩家免密碼接手並接上戰況，原玩家的舊憑證失效', async ({ player }) => {
  test.setTimeout(180_000);
  const [host, one, two] = await battle(player);
  const context = two.context();
  await two.close();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  // 沒有開放之前，路人看不到進行中的房間。
  const stranger = await player();
  await stranger.goto('/room.html');
  await stranger.getByRole('textbox', { name: '玩家 ID' }).fill('新人');
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(stranger)).toHaveCount(0);
  // 只有一個人選開放：還差一個人。
  await vote(host, '開放席位', '客2').click();
  await expect(host.locator('#votes .tally')).toContainText('開放席位 1／2');
  await expect(rooms(stranger)).toHaveCount(0);
  await vote(one, '開放席位', '客2').click();
  // 已開放：選項消失，只剩說明。
  await expect(host.locator('#votes')).toContainText('已開放');
  await expect(host.getByRole('button', { name: '開放席位（客2）', exact: true })).toHaveCount(0);
  await expect(host.getByRole('button', { name: /強制/ })).toHaveCount(0);
  // 大廳顯示開放席位，免密碼加入。
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(stranger)).toHaveCount(1);
  await expect(rooms(stranger)).toContainText('開放席位');
  await expect(rooms(stranger).locator('input')).toHaveCount(0);
  const before = await snapshot(host);
  await rooms(stranger).getByRole('button', { name: '接手席位' }).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(field(stranger).locator('#lane2 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
  // 三個人的畫面都立刻換成新玩家的 ID，席位與顏色不變；新玩家自己排第一列。
  for (const page of [host, one, stranger]) {
    await expect(field(page).locator('#lane2 .who')).toHaveText('新人');
    await expect(field(page).locator('#meter2')).toContainText('新人');
  }
  await expect(field(stranger).locator('.lane').first()).toHaveAttribute('id', 'lane2');
  // 新玩家接手時，戰況與暫停前一致，而且之後兩端仍一致。
  expect(await snapshot(stranger)).toBe(before);
  await expect.poll(async () => (await snapshot(host)) === (await snapshot(stranger)), { timeout: 15_000 }).toBe(true);
  // 接手的新玩家用自己的存檔結算：這份委託記為出戰過，獲勝的獎勵寫進他的存檔，不影響別人。
  const boss = await bossOf(stranger);
  expect((await record(stranger, boss))?.seen).toBe(true);
  await stranger.frames().find(frame => frame !== stranger.mainFrame())!.evaluate(id => {
    parent.postMessage({ event: 'progress', boss: id, paid: 3, won: true, peak: 5, wave: 2, flawless: false, skip: false, dead: false }, '*');
  }, boss);
  await expect.poll(async () => (await record(stranger, boss))?.wins).toBe(1);
  expect(await record(stranger, boss)).toMatchObject({ ore: 3, core: 1, wins: 1 });
  expect((await record(one, boss))?.wins ?? 0).toBe(0);
  // 原玩家再回來：被拒絕並說明席位已被接手，憑證也被清掉。
  const back = await context.newPage();
  await back.goto('/room.html');
  await back.getByRole('textbox', { name: '玩家 ID' }).fill('客2');
  await back.getByRole('button', { name: '重整大廳' }).click();
  await rejoin(back).click();
  await expect(back.locator('#alert')).toContainText('已被新玩家接手');
  await back.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(back)).toHaveCount(0);
});

test('房主強制開放席位；原玩家在新玩家接手前仍可用憑證回來並取消開放', async ({ player }) => {
  test.setTimeout(180_000);
  const [host, one, two] = await battle(player);
  const context = two.context();
  await two.close();
  await expect(one.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await vote(one, '等待', '客2').click();
  await host.getByRole('button', { name: '強制開放席位（客2）' }).click();
  await expect(one.locator('#votes')).toContainText('已開放');
  const back = await context.newPage();
  back.setDefaultTimeout(8000);
  await back.goto('/room.html');
  await back.getByRole('textbox', { name: '玩家 ID' }).fill('客2');
  await back.getByRole('button', { name: '重整大廳' }).click();
  await rejoin(back).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(field(back).locator('#lane2 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
  // 開放已取消：路人看不到這個房間。
  const stranger = await player();
  await stranger.goto('/room.html');
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(stranger)).toHaveCount(0);
});
