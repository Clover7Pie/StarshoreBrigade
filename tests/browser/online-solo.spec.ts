import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { canPlay, create, look, pairUp, playToDefeat, results, start } from './online-field';
import { hunt, seed, turnTo, veteran } from './online-lobby';

test.use({ reducedMotion: 'reduce' });

const open = (host: Page) => create(host, '小熊', { room: '單人房' });
const begin = async (host: Page) => { await start([host]); await canPlay(host); };

test('一位真人也能進入戰鬥：只有自己一排，沒有隊友與援護的介面', async ({ player }) => {
  const host = await player();
  await open(host);
  await begin(host);
  expect((await look(host)).hands).toHaveLength(1);
  await expect(host.locator('.mate-card')).toHaveCount(0);
  await expect(host.locator('.act-aid button')).toHaveCount(0);
  await expect(host.locator('.actors .fx .mate-hit')).toHaveCount(0);
  // 自己出招，戰況會變。
  await pairUp(host);
  await expect.poll(async () => (await look(host)).pairs[0]).toBe(1);
});

test('一個人打到全隊倒下，房主按回房間後回到房間，可以再開一場', async ({ player }) => {
  test.setTimeout(180_000);
  const host = await player();
  await open(host);
  await begin(host);
  await playToDefeat([host]);
  await expect(results(host).getByRole('button', { name: '重試這波' })).toBeEnabled();
  await results(host).getByRole('button', { name: '回房間' }).click();
  await expect(host.locator('.battle')).toHaveCount(0);
  await expect(host.getByRole('button', { name: '準備開始' })).toBeVisible();
  // 房間的按鈕、色票和聊天沒有被戰鬥的樣式蓋掉，也都還在畫面裡。
  await turnTo(host, '名牌');
  expect(await host.locator('#colors .swatch i').evaluateAll(all => all.filter(one => { const { backgroundColor, backgroundImage, borderRadius } = getComputedStyle(one); return borderRadius !== '50%' || backgroundImage === 'none' && backgroundColor === 'rgba(0, 0, 0, 0)'; }).length)).toBe(0);
  await expect(host.locator('#chatBar')).toBeHidden();
  for (const part of ['#ready', '#chatForm', '#kit']) await expect(host.locator(part)).toBeInViewport({ ratio: .99 });
  await begin(host);
  expect((await look(host)).wave).toBe(1);
});

test('一個人打蛛后：蛛絲兩端都在自己這一排', async ({ player }) => {
  const host = await player();
  await seed(host, veteran);
  await open(host);
  await hunt(host, 'silk');
  await begin(host);
  const linked = await host.evaluate(() => (window as unknown as { battle: { session: { battle: { state(): { rows: { hand: { id: number; mark: { link?: number } | null }[] }[] } } } } }).battle.session.battle.state().rows[0]!.hand.filter(card => card.mark?.link === 1).map(card => card.id));
  expect(linked).toHaveLength(2);
  for (const id of linked) await expect(host.locator(`.hand .hc[data-id="${id}"]`)).toBeVisible();
});

test('十隻首領都能一個人開場，畫面沒有錯誤並能出第一招', async ({ player }) => {
  test.setTimeout(420_000);
  const probe = await player();
  await seed(probe, veteran);
  await open(probe);
  await probe.locator('#target').click();
  const foes = probe.locator('.rm-foes [data-boss]:not([aria-disabled=true])');
  await expect(foes).toHaveCount(10);
  const bosses = await foes.evaluateAll(all => all.map(one => (one as HTMLElement).dataset.boss!));
  await probe.close();
  for (const boss of bosses) {
    const host = await player();
    const errors: string[] = [];
    host.on('pageerror', error => errors.push(boss + '：' + error.message));
    await seed(host, veteran);
    await open(host);
    await hunt(host, boss);
    await begin(host);
    await pairUp(host);
    await expect.poll(async () => (await look(host)).pairs[0]).toBe(1);
    await expect.poll(async () => (await look(host)).drawn, { timeout: 15_000 }).toBe(true);
    expect(errors).toEqual([]);
    await host.close();
  }
});
