// 戰鬥畫面上的玩家 ID、顏色與隊友牌的排列。接手與 AI 代理時的 ID 更新在 online-seat-open 與 online-proxy。
import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, canPlay, fight, look, mate, pairUp, playToDefeat, results } from './online-field';

test.use({ reducedMotion: 'reduce' });

const battle = (player: () => Promise<Page>, names: string[], tints: string[] = []) => fight(player, names, { room: '排列房', tints });

test('自己的手牌在下面，隊友依席位順序排在左邊；名字是完整 ID，不顯示編號與手動電腦', async ({ player }) => {
  test.setTimeout(150_000);
  const names = ['星岸最強破魔師王', '小狐', '<b>x</b>', '小狐'];
  const pages = await battle(player, names, ['紅', '金藍', '綠', '黃']);
  const shown = ['星岸最強破魔師王', '小狐', '<b>x</b>', '小狐2P'];
  const order = [[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]];
  for (const [me, page] of pages.entries()) {
    const cards = page.locator('.crewmates .mate-card');
    expect(await cards.evaluateAll(nodes => nodes.map(node => Number((node as HTMLElement).dataset.seat)))).toEqual(order[me]);
    for (const seat of order[me]!) {
      await expect(mate(page, seat).locator('.who')).toHaveText(shown[seat]!);
      // 朗讀的文字有名字、角色和劍。
      expect((await mate(page, seat).getAttribute('aria-label'))!.startsWith(shown[seat]! + '，千鳥・')).toBe(true);
      // 完整顯示，沒有被切掉。
      expect(await mate(page, seat).locator('.who').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    // 真正的版面位置也照席位由上往下，不只是節點順序；自己的手牌在所有隊友下面。
    const tops = await cards.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect((await page.locator('.hand:not(.rescue)').boundingBox())!.y).toBeGreaterThan(tops.at(-1)!);
    await expect(page.locator('.crewmates')).not.toContainText(/手動|電腦/);
  }
  // 四個人看到的席位顏色一致，是房間的原色。
  for (const [me, page] of pages.entries()) {
    const dot = (seat: number) => mate(page, seat).locator('.dot').evaluate(node => { const { backgroundColor, backgroundImage } = getComputedStyle(node); return { backgroundColor, backgroundImage }; });
    if (me !== 0) expect((await dot(0)).backgroundColor).toBe('rgb(214, 64, 63)');
    if (me !== 1) expect((await dot(1)).backgroundImage).toContain('gradient');
    if (me !== 2) expect((await dot(2)).backgroundColor).toBe('rgb(58, 161, 90)');
  }
});

test('第二席用方向鍵操作自己的牌，其他按鍵沒有作用', async ({ player }) => {
  const [, guest] = await battle(player, ['小熊', '小狐']);
  const { hands } = await look(guest);
  const at = () => guest.evaluate(() => {
    const id = Number(document.activeElement?.closest<HTMLElement>('.hc')?.dataset.id ?? -1);
    return (window as unknown as { battle: { session: { battle: { state(): { rows: { hand: { id: number }[] }[] } } } } }).battle.session.battle.state().rows[1]!.hand.findIndex(card => card.id === id);
  });
  await guest.keyboard.press('KeyJ');
  await guest.keyboard.press('KeyL');
  expect(await at()).toBe(-1);
  await guest.keyboard.press('ArrowRight');
  await expect.poll(at).toBe(0);
  await guest.keyboard.press('ArrowRight');
  await expect.poll(at).toBe(1);
  await guest.keyboard.press('ArrowLeft');
  await expect.poll(at).toBe(0);
  await guest.keyboard.press('Space');
  await expect(guest.locator('.hand .hc[aria-pressed=true]')).toHaveCount(1);
  // 選起來的就是游標停著的第一張。
  expect(await guest.evaluate(() => document.activeElement?.closest('.hc')?.getAttribute('aria-pressed'))).toBe('true');
  expect(await at()).toBe(0);
  expect((await look(guest)).hands).toEqual(hands);
});

test('玩家 ID 裡的標籤只當文字顯示，隊友牌、說明和結算都不會變成 HTML', async ({ player }) => {
  test.setTimeout(180_000);
  const [host, guest] = await battle(player, ['<i>壞</i>', '小狐']);
  await expect(mate(guest, 0).locator('.who')).toHaveText('<i>壞</i>');
  await mate(guest, 0).click();
  await expect(guest.locator('.told')).toContainText('<i>壞</i>');
  await expect(guest.locator('.battle i', { hasText: '壞' })).toHaveCount(0);
  await playToDefeat([host, guest]);
  for (const page of [host, guest]) {
    await expect(results(page).locator('.results-crew small')).toHaveText(['<i>壞</i>', '小狐']);
    await expect(page.locator('.battle i', { hasText: '壞' })).toHaveCount(0);
  }
});

test('援護斬的提示同樣只當文字顯示，席位換人後跟著換成新 ID', async ({ player }) => {
  const [, guest] = await battle(player, ['<i>壞</i>', '小狐']);
  // 援護要靠牌運才湊得出來：直接送一則「1 號席位幫 2 號席位斬了一張」給戰鬥畫面。
  const aid = () => guest.evaluate(() => {
    const { session } = (window as unknown as { battle: { session: { tell(cue: object): void } } }).battle;
    session.tell({ kind: 'act', entry: { type: 'move', at: 0, length: 0, seat: 1, by: 0, act: 'aid', indices: [0], name: '援護斬', art: null, steps: [] } });
  });
  await aid();
  await expect(guest.locator('.toast')).toHaveText('<i>壞</i>幫小狐斬了一張');
  await expect(guest.locator('.battle i', { hasText: '壞' })).toHaveCount(0);
  // 房間通知席位換人（接手的完整流程在 online-seat-open）。
  await guest.evaluate(() => (window as unknown as { battle: { crew: { set(mates: object[]): void } } }).battle.crew.set([{ name: '新人', color: 0, ai: false, away: false }, { name: '小狐', color: 1, ai: false, away: false }]));
  await expect(mate(guest, 0).locator('.who')).toHaveText('新人');
  await aid();
  await expect(guest.locator('.toast')).toHaveText('新人幫小狐斬了一張');
});

test('誰出招，每個人的畫面上就只有那一席的頭像變，不受排列順序影響', async ({ player }) => {
  test.setTimeout(120_000);
  const pages = await battle(player, ['小熊', '小狐', '小鹿']);
  for (const [seat, page] of pages.entries()) {
    const others = pages.filter(other => other !== page);
    // 記下別人畫面上出現過「出招中」的席位。
    for (const other of others) await other.evaluate(() => {
      const seen = (window as unknown as { seen: Set<string> }).seen = new Set<string>();
      const read = () => { for (const card of document.querySelectorAll<HTMLElement>('.mate-card')) if (card.querySelector('.doing')!.textContent === '出招中') seen.add(card.dataset.seat!); };
      new MutationObserver(read).observe(document.querySelector('.crewmates')!, { subtree: true, childList: true, characterData: true });
    });
    await pairUp(page);
    for (const other of others) {
      await expect.poll(() => other.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]), { timeout: 20_000 }).toEqual([String(seat)]);
      await expect(mate(other, seat).locator('.doing')).not.toHaveText('出招中', { timeout: 20_000 });
    }
  }
  await agree(pages);
});

for (const [width, height] of [[360, 740], [390, 844]] as const) {
  test(`直拿手機 ${width}×${height}：請玩家轉橫，隊友不用等；轉回來四個最長 ID 完整顯示，互不擠壓`, async ({ player }) => {
    test.setTimeout(180_000);
    const names = ['星岸最強破魔師王', '星岸最強破魔師王', '月下無雙大劍豪甲', 'StarshoreBrigade'];
    const pages = await battle(player, names), page = pages[1]!, gate = page.locator('#rotate');
    await page.setViewportSize({ width, height });
    await expect(gate).toBeVisible();
    await expect(gate).toContainText('請把手機轉橫');
    // 直拿時戰況照樣同步。
    await pairUp(pages[0]!);
    await expect.poll(async () => (await look(page)).pairs[0], { timeout: 20_000 }).toBe(1);
    await page.setViewportSize({ width: height, height: width });
    await expect(gate).toBeHidden();
    await canPlay(page);
    await agree(pages);
    const report = await page.evaluate(() => {
      const box = (node: Element) => node.getBoundingClientRect(), problems: string[] = [];
      const cards = [...document.querySelectorAll('.crewmates .mate-card')], hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      for (const [i, card] of cards.entries()) {
        for (const other of cards.slice(i + 1)) if (hit(box(card), box(other))) problems.push('隊友牌疊在一起');
        for (const name of ['.foe-bar', '.foe-next', '.rail', '.hand', '.tools:not(.aux)', '#chatToggle']) if (hit(box(card), box(document.querySelector(name)!))) problems.push('隊友牌碰到 ' + name);
        const who = card.querySelector<HTMLElement>('.who')!, vital = box(card.querySelector('.vital')!), doing = card.querySelector('.doing')!;
        if (who.scrollWidth > who.clientWidth) problems.push(who.textContent + ' 被切掉');
        if (box(doing).right > box(card).right - 2) problems.push(doing.textContent + ' 超出隊友牌');
        if (hit(vital, box(doing)) || hit(vital, box(who)) || hit(box(who), box(doing))) problems.push('隊友牌裡的字互壓');
        if (box(card).height < 44) problems.push('隊友牌太小');
      }
      if (hit(box(document.querySelector('#chatToggle')!), box(document.querySelector('.foe-bar')!))) problems.push('聊天鈕壓到首領血條');
      return problems;
    });
    expect(report).toEqual([]);
    await expect(mate(page, 0).locator('.who')).toHaveText('星岸最強破魔師王');
    await expect(mate(pages[0]!, 1).locator('.who')).toHaveText('星岸最強破魔師王2P');
    expect(await mate(pages[0]!, 1).locator('.who').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  });
}
