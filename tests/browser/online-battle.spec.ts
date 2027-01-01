import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, canPlay, card, fight, type FieldWindow, gather, look, mate, nextButton, pairUp, playOut, results, start, waveOver } from './online-field';
import { hunt, veteran } from './online-lobby';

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

test('白龍：誰打中月亮，每個人畫面上他的隊友牌都掛上月亮，也唸得出來', async ({ player }) => {
  const [host, guest] = await gather(player, ['小熊', '小狐'], { save: veteran });
  await hunt(host, 'dragon'); await start([host, guest]);
  for (const page of [host, guest]) await canPlay(page);
  // 首領剩四成五是滿月咆哮。房間的種子每次不同，手牌也就不同：照固定的算法換花色，換到房主手上打得出 4 連為止，兩邊用同一副開始。
  const jump = (page: Page, from: number, to: number) => page.evaluate(([from, to]) => {
    const { match, session } = (window as unknown as FieldWindow).battle;
    const start = session.battle.waveStart() as { progress: { boss: number }; rivalCards: number[] };
    for (let turn = from!; turn <= to!; turn++) {
      const rivalCards = start.rivalCards.map((color, i) => (color + (Math.imul((i + 1) * turn, 0x9E3779B1) >>> 30)) % 4);
      if (!match.restore({ snapshot: { ...start, wave: 2, rivalCards, progress: { ...start.progress, boss: 174 } }, round: match.round, log: [] })) return null;
      const { hand } = session.battle.state().rows[0]!;
      for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) {
        if (session.battle.refusal({ kind: 'pair', seat: 0, indices: [a, b] })) continue;
        if ((session.battle.previewPair(0, a, b) as { moon?: object } | null)?.moon) return { turn, pair: [hand[a]!.id, hand[b]!.id] };
      }
    }
    return null;
  }, [from, to]);
  const found = await jump(host, 0, 60); expect(found).not.toBeNull();
  expect(await jump(guest, found!.turn, found!.turn)).toEqual(found);
  for (const page of [host, guest]) await canPlay(page);
  await agree([host, guest]);
  await expect(mate(guest, 0).locator('.struck')).toBeHidden();
  for (const id of found!.pair) await card(host, id).click();
  await expect(mate(guest, 0).locator('.struck')).toBeVisible({ timeout: 20_000 });
  await expect(mate(guest, 0)).toHaveAttribute('aria-label', /打中月亮了/);
  // 名字和血量照樣看得清楚
  const clear = await mate(guest, 0).evaluate(el => { const box = (css: string) => el.querySelector(css)!.getBoundingClientRect(), mark = box('.struck'), heart = box('.vital'); return mark.bottom <= heart.top + 1 || mark.left >= heart.right - 1 || mark.right <= heart.left + 1; });
  expect(clear).toBe(true);
  await expect(mate(host, 1).locator('.struck')).toBeHidden();
  if (process.env.DRAGON_SHOTS) await guest.screenshot({ path: `${process.env.DRAGON_SHOTS}/連線-${guest.viewportSize()!.width}.png` });
});

test('魔狼：每個人畫面上的天象都一樣，加強的牌各自套光框；按下一波，兩邊一起換成月蝕', async ({ player }) => {
  test.setTimeout(150_000);
  const [host, guest] = await gather(player, ['小熊', '小狐'], { save: veteran });
  await hunt(host, 'eclipse'); await start([host, guest]);
  for (const page of [host, guest]) await canPlay(page);
  const check = async (sky: 'sun' | 'moon', colors: readonly number[]) => {
    for (const page of [host, guest]) {
      await expect(page.locator('.sky-bar')).toHaveAttribute('data-sky', sky);
      await expect.poll(() => page.locator('.hand .hc:not(.burst)').evaluateAll(list => list.filter(el => !!el.querySelector('.shine')).map(el => Number((el as HTMLElement).dataset.id)).sort((a, b) => a - b))).toEqual(
        await page.evaluate(colors => { const { session, seat } = (window as unknown as FieldWindow).battle; return session.battle.state().rows[seat]!.hand.filter(({ color }) => colors.includes(color)).map(({ id }) => id).sort((a, b) => a - b); }, colors));
    }
  };
  await agree([host, guest]); await check('sun', [0, 2]);
  await Promise.all([playOut(host), playOut(guest)]); await waveOver(host);
  await nextButton(host).click();
  for (const page of [host, guest]) { await expect.poll(async () => (await look(page)).wave, { timeout: 30_000 }).toBe(2); await canPlay(page); }
  await agree([host, guest]); await check('moon', [1, 3]);
  if (process.env.WOLF_SHOTS) await guest.screenshot({ path: `${process.env.WOLF_SHOTS}/連線-${guest.viewportSize()!.width}.png` });
});
