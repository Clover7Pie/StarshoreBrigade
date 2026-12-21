import { type FrameLocator, type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');

// n 位玩家進同一個房間、全員準備，倒數結束後都進到戰鬥並可以出招。
async function battle(player: () => Promise<Page>, count: number) {
  const pages: Page[] = [];
  for (let i = 0; i < count; i++) pages.push(await player());
  const [host, ...guests] = pages;
  await host.goto('/room.html');
  await host.getByRole('textbox', { name: '玩家 ID' }).fill('房主');
  await host.getByRole('textbox', { name: '房名' }).fill('多人房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption(String(count));
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '多人房' })).toBeVisible();
  for (const [i, guest] of guests.entries()) {
    await guest.goto('/room.html');
    await guest.getByRole('textbox', { name: '玩家 ID' }).fill('客' + (i + 1));
    await guest.getByRole('button', { name: '重整大廳' }).click();
    await guest.getByRole('list', { name: '房間列表' }).getByRole('listitem').getByRole('button', { name: '加入' }).click();
    await expect(guest.getByRole('heading', { name: '多人房' })).toBeVisible();
  }
  await expect(members(host)).toHaveCount(count);
  for (const page of pages) await page.getByRole('button', { name: '準備開始' }).click();
  for (const [seat, page] of pages.entries()) {
    await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 25_000 });
  }
  return pages;
}

const colors = (frame: FrameLocator, seat: number) =>
  frame.locator(`#lane${seat} .card`).evaluateAll(cards => cards.map(card => Number((card as HTMLElement).dataset.c)));

async function pairUp(frame: FrameLocator, seat: number) {
  const row = await colors(frame, seat);
  for (let i = 0; i < row.length; i++) {
    const j = row.findIndex((color, k) => k > i && color === row[i]);
    if (j < 0) continue;
    const cards = frame.locator(`#lane${seat} .card`);
    await cards.nth(i).click();
    await cards.nth(j).click();
    return;
  }
  throw Error('找不到同色的牌');
}

// 畫面上看得到的戰況：首領血量、分數、各席牌陣與資源。
async function snapshot(frame: FrameLocator, seats: number) {
  const text = (selector: string) => frame.locator(selector).first().innerText();
  const lanes: string[] = [];
  for (let seat = 0; seat < seats; seat++) {
    lanes.push([
      (await colors(frame, seat)).join(''),
      await text(`#lane${seat} .hearts`), await text(`#lane${seat} .pairs`), await text(`#lane${seat} .danger`),
      await text(`#lane${seat} .active`),
    ].join('|'));
  }
  return [await text('#dh'), await text('#score'), ...lanes].join('\n');
}
const allSame = async (pages: Page[]) => {
  const all = await Promise.all(pages.map(page => snapshot(field(page), pages.length)));
  return all.every(one => one === all[0]);
};
const waveOf = (page: Page) => page.locator('#battle').getAttribute('data-wave');

// 每個人各自把自己這一席打到這一波結束。
async function playOut(page: Page, seat: number) {
  const frame = field(page);
  const lane = (selector: string) => frame.locator(`#lane${seat} ${selector}`);
  for (let step = 0; step < 14; step++) {
    if (await frame.locator('#advance').isVisible()) return;
    if (await lane('.accept').isVisible()) await lane('.accept').click();
    else {
      try { await pairUp(frame, seat); } catch { if (await lane('.hint').isVisible()) await lane('.hint').click(); }
    }
    await page.waitForTimeout(300);
  }
}

for (const count of [3, 4]) {
  test(`${count} 人從房間進入戰鬥，各自操作自己的席位，戰況一致`, async ({ player }) => {
    test.setTimeout(120_000);
    const pages = await battle(player, count);
    for (const [seat, page] of pages.entries()) {
      for (let other = 0; other < count; other++) {
        const palm = field(page).locator(`#lane${other} .palm`);
        if (other === seat) await expect(palm).not.toHaveClass(/locked/);
        else await expect(palm).toHaveClass(/locked/);
      }
    }
    expect(await allSame(pages)).toBe(true);
    // 每一席同時出招，所有人的畫面最後一致。
    await Promise.all(pages.map((page, seat) => pairUp(field(page), seat)));
    for (const page of pages) {
      for (let seat = 0; seat < count; seat++) await expect(field(page).locator(`#lane${seat} .pairs`)).toHaveText('◆◇');
    }
    await expect.poll(() => allSame(pages), { timeout: 10_000 }).toBe(true);
  });
}

test('每波開始時全員都持有同一份波初狀態，房主換波後更新', async ({ player }) => {
  test.setTimeout(150_000);
  const pages = await battle(player, 3);
  const [host, ...guests] = pages;
  await expect.poll(async () => (await Promise.all(pages.map(waveOf))).every(Boolean)).toBe(true);
  const first = await waveOf(host);
  expect(JSON.parse(first!).wave).toBe(1);
  for (const page of pages) expect(await waveOf(page)).toBe(first);
  // 訪客另外把房主給的波初狀態與自己算出來的核對，內容相同。
  for (const guest of guests) {
    await expect.poll(() => guest.evaluate(() => (document.querySelector('#battle iframe') as HTMLIFrameElement)
      .contentDocument!.documentElement.dataset.waveCheck)).toBe('ok');
  }
  await Promise.all(pages.map((page, seat) => playOut(page, seat)));
  for (const page of pages) await expect(field(page).locator('#advance')).toBeVisible({ timeout: 30_000 });
  // 只有房主能進下一波；其他人看到灰色的「等待房主」，按了沒有作用。
  for (const guest of guests) {
    await expect(field(guest).locator('#advance')).toBeDisabled();
    await expect(field(guest).locator('#advance')).toHaveText('等待房主');
    await field(guest).locator('#advance').click({ force: true, trial: false }).catch(() => {});
  }
  await host.waitForTimeout(500);
  expect(await waveOf(host)).toBe(first);
  await expect(field(host).locator('#advance')).toBeEnabled();
  await field(host).locator('#advance').click();
  await expect.poll(async () => JSON.parse((await waveOf(host)) ?? '{}').wave, { timeout: 15_000 }).toBe(2);
  const second = await waveOf(host);
  expect(second).not.toBe(first);
  for (const page of pages) await expect.poll(() => waveOf(page), { timeout: 15_000 }).toBe(second);
  for (const guest of guests) {
    await expect.poll(() => guest.evaluate(() => (document.querySelector('#battle iframe') as HTMLIFrameElement)
      .contentDocument!.documentElement.dataset.waveCheck)).toBe('ok');
  }
  for (const [seat, page] of pages.entries()) {
    await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 20_000 });
  }
  await expect.poll(() => allSame(pages), { timeout: 10_000 }).toBe(true);
});

test('房主重試這一波，所有人回到波初狀態；其他人的重試按鈕灰色並顯示等待房主', async ({ player }) => {
  test.setTimeout(120_000);
  const pages = await battle(player, 3);
  const [host, ...guests] = pages;
  const start = await snapshot(field(host), 3);
  await Promise.all(pages.map((page, seat) => pairUp(field(page), seat)));
  await expect.poll(async () => (await snapshot(field(host), 3)) !== start).toBe(true);
  await expect.poll(() => allSame(pages), { timeout: 10_000 }).toBe(true);
  for (const guest of guests) {
    await expect(field(guest).locator('#retry')).toBeDisabled();
    await expect(field(guest).locator('#retry')).toHaveText('等待房主');
  }
  await expect(field(host).locator('#retry')).toBeEnabled();
  await field(host).locator('#retry').click();
  for (const page of pages) await expect.poll(() => snapshot(field(page), 3), { timeout: 15_000 }).toBe(start);
  for (const [seat, page] of pages.entries()) {
    await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 20_000 });
  }
  // 重試後大家還能繼續出招，且仍然一致。
  await Promise.all(pages.map((page, seat) => pairUp(field(page), seat)));
  await expect.poll(() => allSame(pages), { timeout: 10_000 }).toBe(true);
  expect(await allSame(pages)).toBe(true);
});
