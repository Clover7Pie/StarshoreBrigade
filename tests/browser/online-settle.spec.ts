import { type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const saveKey = 'starshore.hunt.port.25';
const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');
const log = (page: Page) => page.getByRole('log', { name: '聊天室訊息' });

async function enterBattle(player: () => Promise<Page>) {
  const host = await player(), guest = await player();
  await host.goto('/room.html');
  await host.getByRole('textbox', { name: '玩家 ID' }).fill('小熊');
  await host.getByRole('textbox', { name: '房名' }).fill('再戰房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption('2');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '再戰房' })).toBeVisible();
  await guest.goto('/room.html');
  await guest.getByRole('textbox', { name: '玩家 ID' }).fill('小狐');
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await guest.getByRole('list', { name: '房間列表' }).getByRole('listitem').getByRole('button', { name: '加入' }).click();
  await expect(members(host)).toHaveCount(2);
  await start(host, guest);
  return { host, guest };
}
async function start(host: Page, guest: Page) {
  await host.getByRole('button', { name: '準備開始' }).click();
  await guest.getByRole('button', { name: '準備開始' }).click();
  await expect(field(host).locator('#lane0 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
  await expect(field(guest).locator('#lane1 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
}

const colors = (page: Page, seat: number) =>
  field(page).locator(`#lane${seat} .card`).evaluateAll(cards => cards.map(card => Number((card as HTMLElement).dataset.c)));
async function pairUp(page: Page, seat: number) {
  const row = await colors(page, seat);
  for (let i = 0; i < row.length; i++) {
    const j = row.findIndex((color, k) => k > i && color === row[i]);
    if (j < 0) continue;
    const cards = field(page).locator(`#lane${seat} .card`);
    await cards.nth(i).click({ timeout: 2000 });
    await cards.nth(j).click({ timeout: 2000 });
    return;
  }
}
// 每一波各出一招就收招；兩波內全隊倒下，戰鬥結束。
async function playToDefeat(host: Page, guest: Page) {
  const pages = [host, guest];
  for (let wave = 0; wave < 8; wave++) {
    await Promise.all(pages.map(async (page, seat) => {
      for (let step = 0; step < 14; step++) {
        const frame = field(page);
        if (await frame.locator('#advance').isVisible()) return;
        const accept = frame.locator(`#lane${seat} .accept`);
        // 演出中牌是停用的；那一輪略過，下一輪再試。
        try {
          if (await accept.isVisible()) await accept.click({ timeout: 2000 });
          else await pairUp(page, seat);
        } catch { /* 等演出結束 */ }
        await page.waitForTimeout(300);
      }
    }));
    await expect(field(host).locator('#advance')).toBeVisible({ timeout: 30_000 });
    if ((await field(host).locator('#advance').innerText()) === '回房間') return;
    await field(host).locator('#advance').click();
    for (const [seat, page] of pages.entries()) {
      await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 20_000 });
    }
  }
  throw Error('戰鬥沒有結束');
}

const record = (page: Page, boss: string) => page.evaluate(([key, id]) => {
  const save = JSON.parse(localStorage.getItem(key) ?? '{}');
  return save[id] ?? null;
}, [saveKey, boss]);
const bossOf = (page: Page) => page.evaluate(() =>
  new URLSearchParams((document.querySelector('#battle iframe') as HTMLIFrameElement).dataset.options).get('boss')!);
// 模擬戰鬥畫面回報「獲勝」：與單機共鬥回報給港口的訊息格式相同。
const reportWin = (page: Page, boss: string, extra: Record<string, unknown> = {}) =>
  page.frames().find(frame => frame !== page.mainFrame())!.evaluate(([id, more]) => {
    parent.postMessage({ event: 'progress', boss: id, paid: 3, won: true, peak: 7, wave: 2, flawless: true, skip: false, dead: false, ...(more as object) }, '*');
    parent.postMessage({ type: 'online-over', over: true }, '*');
  }, [boss, extra] as const);

test('打完一場後房主帶全員回原房間，只清除準備，戰鬥中的聊天仍在，房主可換委託再戰', async ({ player }) => {
  test.setTimeout(180_000);
  const { host, guest } = await enterBattle(player);
  const boss = await bossOf(host);
  await host.locator('#chatToggle').click();
  await host.getByRole('textbox', { name: '聊天訊息' }).fill('打完了再來一場');
  await host.getByRole('button', { name: '送出' }).click();
  await expect(log(host)).toContainText('打完了再來一場');
  await playToDefeat(host, guest);
  // 只有房主能按「回房間」，訪客是灰色的等待房主。
  await expect(field(guest).locator('#advance')).toBeDisabled();
  await expect(field(guest).locator('#advance')).toHaveText('等待房主');
  await expect(field(host).locator('#advance')).toBeEnabled();
  await expect(field(host).locator('#advance')).toHaveText('回房間');
  const colorsBefore = await host.locator('#members .dot').evaluateAll(dots => dots.map(dot => dot.className));
  await field(host).locator('#advance').click();
  for (const page of [host, guest]) {
    await expect(page.locator('#battle')).toBeHidden();
    await expect(page.getByRole('heading', { name: '再戰房' })).toBeVisible();
    await expect(members(page)).toHaveCount(2);
    await expect(page.getByRole('button', { name: '準備開始' })).toBeVisible();
    await expect(page.locator('#members .state.on')).toHaveCount(0);
    await expect(log(page)).toContainText('打完了再來一場');
    // 配裝選單回到房間，沒有被戰鬥清掉。
    await expect(page.locator('#hero')).toBeEnabled();
  }
  expect(await host.locator('#members .dot').evaluateAll(dots => dots.map(dot => dot.className))).toEqual(colorsBefore);
  // 兩人各自的存檔都記下這份委託出戰過。
  for (const page of [host, guest]) expect((await record(page, boss))?.seen).toBe(true);
  // 房主換一隻首領再戰，所有人進入新的戰鬥。
  const other = await host.locator('#boss option').evaluateAll((options, current) =>
    (options as HTMLOptionElement[]).map(option => option.value).find(value => value !== current), boss);
  await host.locator('#boss').selectOption(other!);
  await start(host, guest);
  expect(await bossOf(host)).toBe(other);
  expect(await bossOf(guest)).toBe(other);
});

test('兩位玩家各自把獎勵寫進自己的存檔，結果與單機結算相同且互不影響', async ({ player }) => {
  const { host, guest } = await enterBattle(player);
  const boss = await bossOf(host);
  await reportWin(host, boss, { peak: 7, wave: 2, flawless: true });
  await reportWin(guest, boss, { peak: 4, wave: 3, flawless: false });
  // 同一場重複回報不會重複發放。
  await reportWin(host, boss, { peak: 7, wave: 2, flawless: true });
  const one = await record(host, boss), two = await record(guest, boss);
  expect(one).toMatchObject({ ore: 3, core: 1, wins: 1, best: 7, fastest: 2, flawless: 1, seen: true });
  expect(two).toMatchObject({ ore: 3, core: 1, wins: 1, best: 4, fastest: 3, flawless: 0, seen: true });
  // 房主按回房間後，兩邊都回到房間，存檔維持。
  await host.frames().find(frame => frame !== host.mainFrame())!.evaluate(() => parent.postMessage({ type: 'online-finish' }, '*'));
  for (const page of [host, guest]) await expect(page.getByRole('button', { name: '準備開始' })).toBeVisible();
  expect((await record(host, boss))?.ore).toBe(3);
  await expect(host.locator('#saveState')).toHaveText('本機共用存檔');
});

test('存檔寫入失敗時沿用單機的「僅本次有效」提示', async ({ player }) => {
  const { host, guest } = await enterBattle(player);
  const boss = await bossOf(guest);
  await guest.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.includes('hunt.port')) throw new Error('quota');
      return write.call(this, key, value);
    };
  });
  await reportWin(guest, boss);
  await host.frames().find(frame => frame !== host.mainFrame())!.evaluate(() => parent.postMessage({ type: 'online-finish' }, '*'));
  await expect(guest.getByRole('button', { name: '準備開始' })).toBeVisible();
  await expect(guest.locator('#saveState')).toHaveText('無法存檔，僅本次有效');
  await expect(guest.locator('#saveState')).toHaveClass(/error/);
  await expect(host.locator('#saveState')).toHaveText('本機共用存檔');
});
