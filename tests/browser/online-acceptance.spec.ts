// 連線共鬥的整合驗收：四個瀏覽器從大廳進房打到結算再戰，以及倒數中、同時兩席斷線的情境。
// 單一情境（訪客重連、AI 代理、開放席位、房主轉移）各有專屬測試：
// online-reconnect、online-proxy、online-seat-open、online-transfer。這裡不依賴任何外部網路，配對與大廳都是本機模擬。
import { type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const saveKey = 'starshore.hunt.port.25';
const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');
const countdown = (page: Page) => page.locator('#countdown');
const names = ['房主', '客1', '客2', '客3'];

// 四位玩家進同一個房間：房主建房，其他人從大廳加入。
async function gather(player: () => Promise<Page>, count = 4) {
  const pages: Page[] = [];
  for (let i = 0; i < count; i++) pages.push(await player());
  const [host, ...guests] = pages;
  await host.goto('/room.html');
  await host.getByRole('textbox', { name: '玩家 ID' }).fill(names[0]);
  await host.getByRole('textbox', { name: '房名' }).fill('四人房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption(String(count));
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '四人房' })).toBeVisible();
  for (const [i, guest] of guests.entries()) {
    await guest.goto('/room.html');
    await guest.getByRole('textbox', { name: '玩家 ID' }).fill(names[i + 1]);
    await guest.getByRole('button', { name: '重整大廳' }).click();
    await rooms(guest).getByRole('button', { name: '加入' }).click();
    await expect(guest.getByRole('heading', { name: '四人房' })).toBeVisible();
  }
  await expect(members(host)).toHaveCount(count);
  return pages;
}
async function startBattle(pages: Page[]) {
  for (const page of pages) await page.getByRole('button', { name: '準備開始' }).click();
  for (const [seat, page] of pages.entries()) {
    await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 30_000 });
  }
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
// 每一波各出一招就收招，直到有人倒下、出現「回房間」。
async function playToDefeat(pages: Page[]) {
  const host = pages[0];
  for (let wave = 0; wave < 10; wave++) {
    await Promise.all(pages.map(async (page, seat) => {
      for (let step = 0; step < 14; step++) {
        const frame = field(page);
        if (await frame.locator('#advance').isVisible()) return;
        const accept = frame.locator(`#lane${seat} .accept`);
        try {
          if (await accept.isVisible()) await accept.click({ timeout: 2000 });
          else await pairUp(page, seat);
        } catch { /* 演出中牌是停用的，下一輪再試 */ }
        await page.waitForTimeout(300);
      }
    }));
    await expect(field(host).locator('#advance')).toBeVisible({ timeout: 40_000 });
    if ((await field(host).locator('#advance').innerText()) === '回房間') return;
    await field(host).locator('#advance').click();
    for (const [seat, page] of pages.entries()) {
      await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 25_000 });
    }
  }
  throw Error('戰鬥沒有結束');
}

const lane = async (page: Page, seat: number) => {
  const frame = field(page);
  const cards = await frame.locator(`#lane${seat} .card`).evaluateAll(list => list.map(card => (card as HTMLElement).dataset.c).join(''));
  return [cards, await frame.locator(`#lane${seat} .pairs`).first().innerText(), await frame.locator(`#lane${seat} .hearts`).first().innerText()].join('|');
};
const snapshot = async (page: Page, seats = 4) => {
  const rows: string[] = [];
  for (let seat = 0; seat < seats; seat++) rows.push(await lane(page, seat));
  return [...rows, await field(page).locator('#dh').first().innerText()].join('\n');
};
const same = async (...pages: Page[]) => {
  const shots: string[] = [];
  for (const page of pages) shots.push(await snapshot(page));
  return shots.every(shot => shot === shots[0]);
};
const record = (page: Page, boss: string) => page.evaluate(([key, id]) => {
  const save = JSON.parse(localStorage.getItem(key) ?? '{}');
  return save[id] ?? null;
}, [saveKey, boss]);
const bossOf = (page: Page) => page.evaluate(() =>
  new URLSearchParams((document.querySelector('#battle iframe') as HTMLIFrameElement).dataset.options).get('boss')!);
const vote = (page: Page, choice: string, who: string) => page.getByRole('button', { name: `${choice}（${who}）`, exact: true });
const rejoin = (page: Page) => rooms(page).getByRole('button', { name: '重新連線' });
// 同一個瀏覽器（同一份憑證）開新頁回到大廳，點「重新連線」。
async function comeBack(page: Page, name: string) {
  const back = await page.context().newPage();
  back.setDefaultTimeout(10_000);
  await back.goto('/room.html');
  await back.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await back.getByRole('button', { name: '重整大廳' }).click();
  return back;
}

test('四人從大廳進房、準備倒數、戰鬥打到結算，房主帶大家回房間再戰一場', async ({ player }) => {
  test.setTimeout(300_000);
  const pages = await gather(player);
  const host = pages[0];
  // 四個人都準備之後倒數，所有人看到同樣的倒數。
  for (const page of pages.slice(0, 3)) await page.getByRole('button', { name: '準備開始' }).click();
  await expect(countdown(host)).toHaveText('');
  await pages[3].getByRole('button', { name: '準備開始' }).click();
  for (const page of pages) await expect(countdown(page)).toHaveText('3');
  for (const [seat, page] of pages.entries()) {
    await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 30_000 });
  }
  const boss = await bossOf(host);
  await expect.poll(() => same(...pages), { timeout: 15_000 }).toBe(true);
  await playToDefeat(pages);
  // 結算：只有房主能回房間；四個人的存檔都記下這場出戰。
  for (const page of pages.slice(1)) await expect(field(page).locator('#advance')).toBeDisabled();
  await field(host).locator('#advance').click();
  for (const page of pages) {
    await expect(page.locator('#battle')).toBeHidden({ timeout: 20_000 });
    await expect(members(page)).toHaveCount(4);
    await expect(page.getByRole('button', { name: '準備開始' })).toBeVisible();
    await expect(page.locator('#members .state.on')).toHaveCount(0);
    expect((await record(page, boss))?.seen).toBe(true);
  }
  // 再戰：全員再準備，第二場照樣開打、四端一致。
  await startBattle(pages);
  await expect.poll(() => same(...pages), { timeout: 15_000 }).toBe(true);
});

test('倒數中有人斷線：倒數取消，剩下的人回到未準備', async ({ player }) => {
  test.setTimeout(120_000);
  const pages = await gather(player);
  const [host, one, two, three] = pages;
  for (const page of pages) await page.getByRole('button', { name: '準備開始' }).click();
  for (const page of pages) await expect(countdown(page)).toHaveText('3');
  await three.close();
  for (const page of [host, one, two]) {
    await expect(members(page)).toHaveCount(3, { timeout: 20_000 });
    await expect(page.locator('#members .state.on')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '準備開始' })).toBeVisible();
    await expect(page.locator('#battle')).toBeHidden();
  }
  // 沒有人被丟進戰鬥；剩下三人重新準備後正常開打。
  await startBattle([host, one, two]);
});

test('兩個席位同時斷線：各自投票，一個 AI 代理、一個開放給新玩家，原玩家回來接回代理的席位', async ({ player }) => {
  test.setTimeout(360_000);
  const pages = await gather(player);
  await startBattle(pages);
  const [host, one, two, three] = pages;
  await two.close();
  await three.close();
  // 兩個斷線席位各有一列投票；在線的只剩房主與客1。
  for (const page of [host, one]) {
    await expect(page.locator('#pause')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#votes li')).toHaveCount(2);
  }
  // 客2：兩人都選 AI 代理；客3：兩人都選開放席位。互不影響。
  for (const page of [host, one]) await vote(page, 'AI 代理', '客2').click();
  for (const page of [host, one]) await vote(page, '開放席位', '客3').click();
  await expect(host.locator('#votes')).toContainText('已開放');
  await expect(host.locator('#proxyNote')).toContainText('客2');
  // 客3 的席位開放前戰鬥一直暫停；路人免密碼接手。
  await expect(host.locator('#pause')).toBeVisible();
  const stranger = await player();
  await stranger.goto('/room.html');
  await stranger.getByRole('textbox', { name: '玩家 ID' }).fill('新人');
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(stranger)).toContainText('開放席位');
  await rooms(stranger).getByRole('button', { name: '接手席位' }).click();
  for (const page of [host, one, stranger]) await expect(page.locator('#pause')).toBeHidden({ timeout: 30_000 });
  await expect(field(stranger).locator('#lane3 .palm')).not.toHaveClass(/locked/, { timeout: 30_000 });
  await expect.poll(() => same(host, one, stranger), { timeout: 20_000 }).toBe(true);
  // 原來的客3 用舊憑證回來：被拒絕並說明席位已被接手。
  const old = await comeBack(three, '客3');
  await rejoin(old).click();
  await expect(old.locator('#alert')).toContainText('已被新玩家接手');
  // 客2 在 AI 代理期間回來，接回自己的席位，戰況與大家一致。
  const back = await comeBack(two, '客2');
  await rejoin(back).click();
  // AI 可能已替這個席位收招，手牌鎖著是正常的；只要牌出現、戰況一致。
  await expect(field(back).locator('#lane2 .card').first()).toBeVisible({ timeout: 40_000 });
  await expect(host.locator('#proxyNote')).toBeHidden({ timeout: 20_000 });
  await expect(host.locator('#pause')).toBeHidden({ timeout: 20_000 });
  await expect.poll(() => same(host, one, stranger, back), { timeout: 20_000 }).toBe(true);
});
