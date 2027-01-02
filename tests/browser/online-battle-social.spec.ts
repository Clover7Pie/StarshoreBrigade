import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, canPlay, exitRoom, gather, look, mate, pairUp, playOut, start, vote } from './online-field';

test.use({ reducedMotion: 'reduce' });

const cursors = (page: Page) => page.locator('#cursors .cursor');
const toggle = (page: Page) => page.locator('#chatToggle');
const log = (page: Page) => page.getByRole('log', { name: '聊天室訊息' });

// 兩位玩家進房、準備，倒數結束後進到戰鬥。房間裡先留一則訊息，確認戰鬥中看得到房間的聊天紀錄。
async function battle(player: () => Promise<Page>) {
  const [host, guest] = await gather(player, ['小熊', '小狐'], { room: '社交房' });
  await host.getByRole('textbox', { name: '聊天訊息' }).fill('戰前先打聲招呼');
  await host.getByRole('button', { name: '送出' }).click();
  await expect(log(guest)).toContainText('戰前先打聲招呼');
  await start([host, guest]);
  await canPlay(host); await canPlay(guest);
  return { host, guest };
}

test('戰鬥中看不到隊友的牌和游標，改在頭像旁看到名字、顏色、角色、劍和正在做什麼', async ({ player }) => {
  test.setTimeout(120_000);
  const { host, guest } = await battle(player);
  const card = mate(guest, 0);
  await expect(card.locator('.who')).toHaveText('小熊');
  await expect(card.locator('.dot')).toHaveClass(/c\d+/);
  await expect(card.locator('.face-art')).toBeVisible();
  await expect(card.locator('.blade')).toBeVisible();
  await expect(card.locator('.doing')).toHaveText('正在選牌');
  await expect(card).toHaveAttribute('aria-label', /小熊，千鳥・.+・正在選牌，血量 \d+/);
  await expect(guest.locator('.hand:not(.rescue)')).toHaveCount(1);
  // 房間裡的游標不帶進戰鬥，戰鬥中移動滑鼠也不會送出去。
  await expect(cursors(guest)).toHaveCount(0);
  for (let i = 0; i < 30; i++) await host.mouse.move(100 + i * 3, 100 + i);
  // 隊友出招、收招，頭像跟著變。
  await pairUp(host);
  await expect.poll(async () => (await look(guest)).pairs[0]).toBe(1);
  await expect(card.locator('.doing')).toHaveText('正在選牌', { timeout: 20_000 });
  await playOut(host, true);
  await expect(card.locator('.doing')).toHaveText('收招了', { timeout: 20_000 });
  await expect(cursors(guest)).toHaveCount(0);
});

test('戰鬥中聊天預設摺疊成圖示，不遮住牌陣；展開後可以收發訊息', async ({ player }) => {
  const { host, guest } = await battle(player);
  for (const page of [host, guest]) {
    await expect(toggle(page)).toBeVisible();
    await expect(page.locator('#chatPanel')).toBeHidden();
    // 摺疊的圖示很小（介面以 844×390 為準等比放大，換算回同一把尺），也不壓在任何一張牌或按鈕上。
    const icon = (await toggle(page).boundingBox())!, unit = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')));
    expect(icon.width / unit).toBeLessThanOrEqual(48);
    const cards = await page.locator('.battle .hc, .battle button:visible').evaluateAll(nodes => nodes.map(node => {
      const box = node.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    }));
    expect(cards.length).toBeGreaterThan(18);
    for (const card of cards) {
      const overlap = icon.x < card.x + card.width && icon.x + icon.width > card.x && icon.y < card.y + card.height && icon.y + icon.height > card.y;
      expect(overlap, '聊天圖示不應壓在牌或按鈕上').toBe(false);
    }
  }
  await toggle(guest).click();
  await expect(log(guest)).toContainText('戰前先打聲招呼');
  await guest.getByRole('textbox', { name: '聊天訊息' }).fill('戰鬥中的訊息');
  await guest.getByRole('button', { name: '送出' }).click();
  await expect(log(guest)).toContainText('戰鬥中的訊息');
  await toggle(host).click();
  await expect(log(host)).toContainText('戰鬥中的訊息');
  // 按 Esc 收起聊天，不會打開戰鬥選單。
  await host.keyboard.press('Escape');
  await expect(host.locator('#chatPanel')).toBeHidden();
  await expect(host.locator('.pause-sheet')).toHaveCount(0);
  // 收合後鍵盤焦點回到戰鬥畫面，快捷鍵才能繼續使用。
  await expect.poll(() => host.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  await host.keyboard.press('ArrowRight');
  await expect.poll(() => host.evaluate(() => !!document.activeElement?.closest('.hc'))).toBe(true);
});

test('摺疊時收到新訊息圖示閃爍，展開後停止；自己的訊息不閃', async ({ player }) => {
  const { host, guest } = await battle(player);
  await expect(toggle(host)).not.toHaveClass(/flash/);
  await toggle(guest).click();
  await guest.getByRole('textbox', { name: '聊天訊息' }).fill('有人在嗎');
  await guest.getByRole('button', { name: '送出' }).click();
  await expect(toggle(host)).toHaveClass(/flash/);
  await expect(toggle(guest)).not.toHaveClass(/flash/);
  await toggle(host).click();
  await expect(toggle(host)).not.toHaveClass(/flash/);
  await expect(log(host)).toContainText('有人在嗎');
  // 展開時再來新訊息不閃；收合後再來才閃。
  await toggle(host).click();
  await guest.getByRole('textbox', { name: '聊天訊息' }).fill('第二則');
  await guest.getByRole('button', { name: '送出' }).click();
  await expect(toggle(host)).toHaveClass(/flash/);
});

test('在聊天輸入框打字不會觸發戰鬥快捷鍵', async ({ player }) => {
  const { host } = await battle(player);
  const before = await look(host), picked = () => host.locator('.hc[aria-pressed=true]').count();
  await toggle(host).click();
  const input = host.getByRole('textbox', { name: '聊天訊息' });
  await expect(input).toBeFocused();
  await input.pressSequentially('adjklfhg 1234 ');
  await host.keyboard.press('ArrowRight'); await host.keyboard.press('ArrowLeft');
  await host.keyboard.press('Enter');
  await expect(log(host)).toContainText('adjklfhg 1234');
  expect((await look(host)).rules).toBe(before.rules);
  expect(await picked()).toBe(0);
  await expect(input).toBeFocused();
});

for (const [width, height] of [[844, 390], [667, 375]] as const) {
  test(`${width}×${height}：聊天和斷線投票好按，不擋手牌和主要按鈕`, async ({ player }) => {
    test.setTimeout(120_000);
    const { host, guest } = await battle(player);
    await host.setViewportSize({ width, height });
    await agree([host, guest]);
    // 解析度改變後，等原尺寸的手牌移到新位置，再打開面板逐一檢查。
    await host.evaluate(async () => {
      const frame = () => new Promise<void>(done => requestAnimationFrame(() => done()));
      await frame(); await frame();
      const moves = [...document.querySelectorAll('.hand .hc')].flatMap(card => card.getAnimations())
        .filter(a => a instanceof CSSTransition && a.transitionProperty === 'translate');
      await Promise.all(moves.map(move => move.finished.catch(() => {})));
    });
    // 這幾塊的外框不能碰到任何一張手牌、主動技和援護斬；裡面的按鈕至少 44。
    const check = (selector: string) => host.evaluate(selector => {
      const box = (node: Element) => node.getBoundingClientRect(), problems: string[] = [], panel = document.querySelector(selector)!, area = box(panel);
      if (area.left < 0 || area.top < 0 || area.right > innerWidth || area.bottom > innerHeight) problems.push(selector + ' 超出畫面');
      for (const other of document.querySelectorAll('.hand .hc, .act-main > *, .act-aid > *')) {
        const at = box(other);
        if (at.width && area.left < at.right - 1 && area.right > at.left + 1 && area.top < at.bottom - 1 && area.bottom > at.top + 1) problems.push(`${selector} 蓋到 ${other.className}`);
      }
      for (const button of panel.querySelectorAll('button, input')) {
        const at = box(button);
        if (at.width < 44 || at.height < 43.9) problems.push(`${button.textContent} 太小 ${at.width}×${at.height}`);
        if (button.scrollWidth > button.clientWidth + 1) problems.push(`${button.textContent} 被切掉`);
        if (document.elementFromPoint(at.x + at.width / 2, at.y + at.height / 2)?.closest('button, input') !== button) problems.push(`${button.textContent} 點不到`);
      }
      return problems;
    }, selector);
    await toggle(host).click();
    await expect(host.locator('#chatPanel')).toBeVisible();
    expect(await check('#chatPanel')).toEqual([]);
    await toggle(host).click();
    await exitRoom(guest);
    await expect(vote(host, '等待', '小狐')).toBeVisible({ timeout: 20_000 });
    await expect(mate(host, 1).locator('.doing')).toHaveText('斷線中');
    expect(await check('#votes')).toEqual([]);
    // 暫停時聊天和選單照樣按得到。
    await toggle(host).click();
    await expect(host.locator('#chatPanel')).toBeVisible();
    await toggle(host).click();
    await host.getByRole('button', { name: '選單', exact: true }).click();
    await expect(host.locator('.pause-sheet')).toBeVisible();
  });
}
