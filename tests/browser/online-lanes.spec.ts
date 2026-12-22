// 戰鬥畫面上的玩家 ID、顏色與「自己排第一列」。接手與 AI 代理時的 ID 更新在 online-seat-open 與 online-proxy。
import { type FrameLocator, type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');

async function battle(player: () => Promise<Page>, names: string[], tints: string[] = []) {
  const pages: Page[] = [];
  for (const [i, name] of names.entries()) {
    const page = await player();
    pages.push(page);
    await page.goto('/room.html');
    await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
    if (tints[i]) await page.locator(`#colors [title="${tints[i]}"]`).click();
    if (i === 0) {
      await page.getByRole('combobox', { name: '人數上限' }).selectOption(String(names.length));
      await page.getByRole('textbox', { name: '房名' }).fill('排列房');
      await page.getByRole('button', { name: '建立房間' }).click();
    } else {
      await page.getByRole('button', { name: '重整大廳' }).click();
      await page.getByRole('list', { name: '房間列表' }).getByRole('button', { name: '加入' }).click();
    }
    await expect(page.getByRole('heading', { name: '排列房' })).toBeVisible();
  }
  await expect(members(pages[0]!)).toHaveCount(names.length);
  for (const page of pages) await page.getByRole('button', { name: '準備開始' }).click();
  for (const [seat, page] of pages.entries()) {
    // 發牌前手牌區還沒有鎖定標記，要先等牌出現，再等可以操作。
    await expect(field(page).locator(`#lane${seat} .card`).first()).toBeVisible({ timeout: 30_000 });
    await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 30_000 });
  }
  return pages;
}
const ids = (frame: FrameLocator, selector: string) => frame.locator(selector).evaluateAll(nodes => nodes.map(node => node.id));
const cursorAt = (frame: FrameLocator, seat: number) =>
  frame.locator(`#lane${seat} .card`).evaluateAll(cards => cards.findIndex(card => card.classList.contains('keypick')));

test('自己的手牌列與血條排第一，隊友依席位順序；名字是完整 ID，不顯示編號與手動電腦', async ({ player }) => {
  test.setTimeout(120_000);
  const names = ['星岸最強破魔師王', '小狐', '<b>x</b>', '小狐'];
  const pages = await battle(player, names, ['紅', '金藍', '綠', '黃']);
  const shown = ['星岸最強破魔師王', '小狐', '<b>x</b>', '小狐2P'];
  const order = [[0, 1, 2, 3], [1, 0, 2, 3], [2, 0, 1, 3], [3, 0, 1, 2]];
  for (const [me, page] of pages.entries()) {
    const frame = field(page);
    expect(await ids(frame, '.lane')).toEqual(order[me]!.map(seat => 'lane' + seat));
    expect(await ids(frame, '.party .meter')).toEqual(order[me]!.map(seat => 'meter' + seat));
    for (const [seat, name] of shown.entries()) {
      await expect(frame.locator(`#lane${seat} .who`)).toHaveText(name);
      await expect(frame.locator(`#meter${seat}`)).toContainText(name);
      await expect(frame.locator(`#lane${seat} .job`)).not.toHaveText('');
    }
    // 真正的版面位置也是自己在最上面，不只是節點順序。
    const tops = await frame.locator('.lane').evaluateAll(lanes => lanes.map(lane => lane.getBoundingClientRect().top));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    await expect(frame.locator('.lane').first()).not.toContainText(/手動|電腦/);
  }
  // 四個人看到的席位顏色一致，名牌是房間的原色。
  for (const page of pages) {
    const plate = (seat: number) => field(page).locator(`#lane${seat} .who`).evaluate(node => getComputedStyle(node));
    expect((await plate(0)).backgroundColor).toBe('rgb(214, 64, 63)');
    expect((await plate(1)).backgroundImage).toContain('gradient');
    expect((await plate(2)).backgroundColor).toBe('rgb(58, 161, 90)');
  }
});

test('第二席用第一組按鍵與方向鍵操作自己的列；其他組按鍵沒有作用', async ({ player }) => {
  const [, guest] = await battle(player, ['小熊', '小狐']) as [Page, Page];
  const frame = field(guest);
  await expect(frame.locator('#keys')).toContainText('數字 1 出招');
  await expect(frame.locator('#keys')).not.toContainText('2P');
  await guest.keyboard.press('KeyJ');
  await guest.keyboard.press('KeyL');
  expect(await cursorAt(frame, 1)).toBe(-1);
  await guest.keyboard.press('KeyD');
  await expect.poll(() => cursorAt(frame, 1)).toBe(0);
  await guest.keyboard.press('ArrowRight');
  await expect.poll(() => cursorAt(frame, 1)).toBe(1);
  await guest.keyboard.press('KeyA');
  await expect.poll(() => cursorAt(frame, 1)).toBe(0);
  await guest.keyboard.press('Space');
  await expect(frame.locator('#lane1 .card').first()).toHaveAttribute('aria-pressed', 'true');
  expect(await cursorAt(frame, 0)).toBe(-1);
});

test('玩家 ID 裡的標籤只當文字顯示，演出與戰報都不會變成 HTML', async ({ player }) => {
  const [host, guest] = await battle(player, ['<i>壞</i>', '小狐']) as [Page, Page];
  const seen = await field(host).locator('#callout').evaluateHandle(call => {
    const log = { text: '', tags: 0 };
    new MutationObserver(() => {
      log.text += call.textContent;
      log.tags += call.querySelectorAll('i').length;
    }).observe(call, { childList: true, characterData: true, subtree: true });
    return log;
  });
  const row = await field(host).locator('#lane0 .card').evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.c));
  const from = row.findIndex((color, i) => row.indexOf(color, i + 1) > 0);
  await field(host).locator('#lane0 .card').nth(from).click();
  await field(host).locator('#lane0 .card').nth(row.indexOf(row[from], from + 1)).click();
  await expect.poll(async () => (await seen.jsonValue()).text).toContain('<i>壞</i>');
  expect((await seen.jsonValue()).tags).toBe(0);
  await expect(field(host).locator('#book')).toBeEnabled();
  await field(host).locator('#book').click();
  await expect(field(host).locator('#report')).toContainText('<i>壞</i>');
  await expect(field(host).locator('#report i', { hasText: '壞' })).toHaveCount(0);
  await expect(field(guest).locator('#lane0 .who')).toHaveText('<i>壞</i>');
});

test('戰報裡援護斬與破月的人名同樣只當文字顯示，席位換人後跟著換成新 ID', async ({ player }) => {
  // 援護與破月要靠牌運才湊得出來：在戰鬥程式結尾加一個測試用入口，直接放進打完後的紀錄。
  const probe = async () => {
    const page = await player();
    await page.route(/src\/hunt\/battle\.js/, async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + `
        ;globalThis.probe=()=>{
          landed.set(0,'4 連');brokenBy=named();
          players[1].moves.push({name:players[0].name+' 援護斬',aidedBy:0,hits:[],power:3});
        };` });
    });
    return page;
  };
  const [host] = await battle(probe, ['<i>壞</i>', '小狐']) as [Page, Page];
  const frame = host.frames().find(item => item !== host.mainFrame())!;
  await frame.evaluate(() => (globalThis as unknown as { probe(): void }).probe());
  const report = field(host).locator('#report');
  await field(host).locator('#book').click();
  await expect(report).toContainText('<i>壞</i> 援護斬');
  await expect(report).toContainText('<i>壞</i>打斷咆哮');
  await expect(report.locator('i', { hasText: '壞' })).toHaveCount(0);
  await host.keyboard.press('Escape');
  // 房間頁通知席位換人。
  await host.evaluate(() => {
    const target = document.querySelector<HTMLIFrameElement>('#battle iframe')!.contentWindow!;
    target.postMessage({ type: 'online-seats', seats: [{ name: '新人', color: 0, ai: false }, { name: '小狐', color: 1, ai: false }] }, location.origin);
  });
  await expect(field(host).locator('#lane0 .who')).toHaveText('新人');
  await field(host).locator('#book').click();
  await expect(report).toContainText('新人 援護斬');
  await expect(report).toContainText('新人打斷咆哮');
  await expect(report).not.toContainText('壞');
});

test('隊友的游標指著哪一席的牌，在我的畫面上就落在同一席，不受列順序影響', async ({ player }) => {
  const [host, guest] = await battle(player, ['小熊', '小狐']) as [Page, Page];
  for (const seat of [0, 1]) {
    const from = (await field(host).locator(`#lane${seat} .palm`).boundingBox())!;
    await host.mouse.move(from.x + from.width / 2, from.y + from.height / 2 - 4);
    await host.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await expect.poll(async () => {
      const to = (await field(guest).locator(`#lane${seat}`).boundingBox())!;
      const tip = (await guest.locator('#cursors .cursor').boundingBox())!;
      return tip.y > to.y && tip.y < to.y + to.height;
    }).toBe(true);
  }
});

for (const [width, height] of [[360, 740], [390, 844]] as const) {
  test(`直向手機 ${width}×${height}：四個最長 ID 完整顯示，按鈕、血條與波次框不互相擠壓`, async ({ player }) => {
    test.setTimeout(120_000);
    const names = ['星岸最強破魔師王', '星岸最強破魔師王', '月下無雙大劍豪甲', 'StarshoreBrigade'];
    const pages = await battle(player, names);
    const page = pages[1]!;
    await page.setViewportSize({ width, height });
    const report = await field(page).locator('#duo').evaluate(duo => {
      const box = (node: Element) => node.getBoundingClientRect();
      const problems: string[] = [];
      // 按鈕最多、字最長的時候也要放得下。
      for (const lane of duo.querySelectorAll('.lane')) {
        const get = (name: string) => lane.querySelector<HTMLElement>('.' + name)!;
        get('hint').hidden = true;
        get('charm').textContent = '護符追擊';
        for (const [name, text] of [['continue', '繼續配對'], ['accept', '立即追擊']] as const) {
          get(name).hidden = false;
          get(name).textContent = text;
        }
        const right = box(lane).right;
        for (const name of ['who', 'active', 'charm', 'continue', 'accept', 'danger']) {
          const node = get(name);
          if (box(node).right > right + 1) problems.push(lane.id + ' ' + name + ' 超出右邊');
          if (node.scrollWidth > node.clientWidth + 1) problems.push(`${lane.id} ${name} 被切掉 ${node.scrollWidth}/${node.clientWidth}`);
        }
        if (box(get('who')).top < box(get('active')).bottom - 2) problems.push(lane.id + ' ID 不在第二行');
      }
      const party = box(document.querySelector('.party')!), round = box(document.querySelector('#round')!), stage = box(document.querySelector('#stage')!);
      if (party.right > round.left) problems.push('血條碰到波次框');
      if (party.bottom > stage.bottom) problems.push('血條超出戰場');
      for (const meter of document.querySelectorAll('.party .meter')) if (meter.scrollWidth > meter.clientWidth + 1) problems.push(meter.id + ' 被切掉');
      return problems;
    });
    expect(report).toEqual([]);
    // 提示變成兩行時，手牌不會往下跳。
    const top = () => field(page).locator('.lane').first().evaluate(lane => lane.getBoundingClientRect().top);
    const tip = (text: string) => field(page).locator('#tip').evaluate((node, value) => { node.textContent = value; }, text);
    await tip('短提示');
    const short = await top();
    await tip('星岸最強破魔師王、星岸最強破魔師王2P、月下無雙大劍豪甲 可求援');
    expect(await top()).toBe(short);
    await expect(field(page).locator('#lane1 .who')).toHaveText('星岸最強破魔師王2P');
  });
}
