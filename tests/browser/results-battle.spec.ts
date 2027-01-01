import type { Page } from '@playwright/test';
import { type BattleWindow, canPick } from './battle-hand';
import { arrived, expect, test } from './shell-site';

// 真的打完一場，從最後一擊接到結算、存檔、下一步。結算本身的內容在 results.spec.ts。
test.describe.configure({ timeout: 120_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26', replay = 'starshore.hunt.results.replay';
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null') as { pending: string[]; claims: unknown[]; crab: { wins: number; ore: number; core: number; seen: boolean } } | null, key);
const sheet = (page: Page, how: 'win' | 'lose') => page.locator(`.results.${how}[data-armed]`);

/** 開一場改過血量的戰鬥，登場先跳過。 */
async function open(page: Page, site: string, extra: string, change: object) {
  await page.goto(`${site}&battle=crab&seed=242${extra}`);
  await arrived(page, 'battle');
  await page.evaluate(async change => { const w = window as unknown as BattleWindow; w.battle.rehearse(change); await w.starshore.rebuild(); }, change);
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
}
/** 全部交給電腦，打到首領倒下。 */
const win = async (page: Page) => {
  await page.evaluate(() => {
    const { session } = (window as unknown as BattleWindow).battle;
    session.command({ kind: 'delegate', seat: 0 });
    session.on(() => queueMicrotask(() => { if (session.battle.refusal({ kind: 'keep-aid' }) === null) session.command({ kind: 'keep-aid' }); }));
  });
};
/** 玩家每次都配連數最少的一對，能收招就收招，一定倒下。隊友求援一律保留。 */
const lose = (page: Page) => page.evaluate(() => {
  const { session } = (window as unknown as BattleWindow).battle, { battle } = session;
  const timer = setInterval(() => {
    if (session.shown.phase !== 'play') return clearInterval(timer);
    for (const kind of ['keep-aid', 'finish', 'settle'] as const) if (battle.refusal({ kind, seat: 0 } as never) === null) return void session.command({ kind, seat: 0 });
    if (battle.refusal({ kind: 'pair', seat: 0, indices: [] } as never) !== 'pick-two') return;
    let worst: number[] | null = null, least = 99;
    battle.state().rows[0]!.hand.forEach((_, i) => { for (const { index, chain } of battle.previewPartners(0, i)) if (chain < least) { least = chain; worst = [i, index]; } });
    if (worst) session.command({ kind: 'pair', seat: 0, indices: worst });
  }, 30);
});

test('打贏：報酬記進存檔，演完最後一擊才蓋上結算，再接戰後對話', async ({ page, site }) => {
  await open(page, site, '&save', { boss: 12 });
  // 出發就記下看過這隻首領。
  expect((await saved(page))!.crab).toMatchObject({ seen: true, wins: 0 });
  await win(page);
  await page.waitForFunction(() => (window as unknown as BattleWindow).battle.session.shown.boss === 0, null, { timeout: 60_000 });
  await expect(page.locator('.results')).toHaveCount(0);
  await expect(sheet(page, 'win')).toBeVisible({ timeout: 30_000 });
  // 停在結算時已經存好，關掉頁面也接得回來。
  const save = (await saved(page))!;
  expect(save.crab).toMatchObject({ wins: 1, core: 1 }); expect(save.pending[0]).toBe('after:crab');
  expect(await page.evaluate(key => localStorage.getItem(key), replay)).toBe('1');
  await expect(page.locator('.results .results-item strong').first()).toHaveText('×' + save.crab.ore);
  // 只有一個「討伐成功」，戰鬥的按鈕都按不到。
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.battle .title, .battle button:not(.results *)')].filter(el => el.checkVisibility({ visibilityProperty: true })).length)).toBe(0);
  await page.locator('.results-main').click();
  await arrived(page, 'story');
  expect((await saved(page))!.crab.wins).toBe(1);
});

test('倒下：重試沿用同一場，打贏只領一次；鍵盤也按得到', async ({ page, site }) => {
  await open(page, site, '&save', { seats: { 0: { health: 1, ward: false } } });
  await lose(page);
  await expect(sheet(page, 'lose')).toBeVisible({ timeout: 60_000 });
  const first = (await saved(page))!;
  expect(first.crab.wins).toBe(0); expect(first.claims).toHaveLength(1);
  await expect(page.locator('.results-crew .down')).toHaveCount(1);
  await expect(page.locator('.next-go')).toHaveCount(0);
  // 方向鍵和 Enter 歸結算，不會動到底下的手牌。
  await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => (window as unknown as BattleWindow).battle.hand.picker.pick)).toBe(null);
  await page.keyboard.press('Enter');
  await expect(page.locator('.results')).toHaveCount(0);
  await canPick(page);
  expect(await page.evaluate(() => (window as unknown as BattleWindow).battle.session.shown.wave)).toBe(1);
  await lose(page);
  await expect(sheet(page, 'lose')).toBeVisible({ timeout: 60_000 });
  const again = (await saved(page))!;
  expect(again.claims).toHaveLength(1);
  expect(again.crab.ore).toBe(first.crab.ore);
  // 同一波倒下第二次：殘血再重試可能怎麼打都贏不了，主按鈕改成從頭再打，血量回滿、從第一波開始。
  await expect(page.locator('.results-actions button')).toHaveText(['回港口', '重試這波', '從頭再打']);
  await expect(page.locator('.results-main')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.results')).toHaveCount(0);
  await canPick(page);
  expect(await page.evaluate(() => { const { shown } = (window as unknown as BattleWindow).battle.session; return [shown.wave, shown.rows[0]!.health]; })).toEqual([1, 12]);
});

test('停在結算時按返回：回到上一頁，存檔已經記好；練習場完全不動存檔', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await open(page, site, '&save', { boss: 12 });
  await win(page);
  await expect(sheet(page, 'win')).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
  await expect(page.locator('.battle, .results')).toHaveCount(0);
  expect((await saved(page))!.crab.wins).toBe(1);
  await page.evaluate(() => localStorage.clear());
  await open(page, site, '', { boss: 12 });
  await win(page);
  await expect(sheet(page, 'win')).toBeVisible({ timeout: 60_000 });
  expect(await saved(page)).toBe(null);
  expect(await page.evaluate(key => localStorage.getItem(key), replay)).toBe(null);
});

test('等結算時點一下就提早出來', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await open(page, site, '', { seats: { 0: { health: 1, ward: false } } });
  await page.evaluate(() => {
    const w = window as unknown as BattleWindow & { waited: number }, { session } = w.battle;
    session.on(cue => { if (cue.kind !== 'end') return; const at = performance.now(); setTimeout(() => document.querySelector('.battle')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), 200);
      new MutationObserver((_, watch) => { if (!document.querySelector('.results')) return; watch.disconnect(); w.waited = performance.now() - at; }).observe(document.querySelector('.battle')!, { childList: true }); });
  });
  await lose(page);
  await page.waitForFunction(() => (window as unknown as { waited?: number }).waited, null, { timeout: 60_000 });
  // 至少讓人看到是誰倒下；沒點的話要 1.7 秒。電腦忙時第一格會把之前的時間也算進去，下限放寬。
  const waited = await page.evaluate(() => (window as unknown as { waited: number }).waited);
  expect(waited).toBeGreaterThan(300); expect(waited).toBeLessThan(1500);
});

test('倒下後點開首領的牌陣：關掉才蓋上結算，重試不會卡住；按住 Enter 不會按掉結算', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await open(page, site, '', { seats: { 0: { health: 1, ward: false } } });
  await lose(page);
  await page.waitForFunction(() => (document.querySelector('.battle') as HTMLElement).dataset.state === 'end', null, { timeout: 60_000 });
  await page.getByRole('button', { name: /首領的牌陣/ }).click();
  await expect(page.getByRole('dialog', { name: '首領的牌陣' })).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(page.locator('.results')).toHaveCount(0);
  await page.getByRole('button', { name: '關閉' }).click();
  // 從結算出現前就一直按著。焦點先離開牌陣的按鈕，不然 Enter 會再打開它。
  // 電腦慢的時候結算可能已經出現、拿走焦點了，那就不動它。
  await page.evaluate(() => { const on = document.activeElement as HTMLElement | null; if (!on?.closest('.results')) on?.blur(); });
  await page.keyboard.down('Enter');
  await expect(page.locator('.results')).toHaveCount(1);
  for (let i = 0; i < 40; i++) { await page.keyboard.down('Enter'); await page.waitForTimeout(60); }
  await expect(sheet(page, 'lose')).toBeVisible();
  await page.keyboard.up('Enter');
  await expect(page.locator('.results[data-armed]')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('Enter');
  await expect(page.locator('.results')).toHaveCount(0);
  await canPick(page);
  await expect(page.getByRole('dialog', { name: '首領的牌陣' })).toBeHidden();
  const time = () => page.evaluate(() => (window as unknown as BattleWindow).battle.session.battle.time), before = await time();
  await expect.poll(time).toBeGreaterThan(before);
});
