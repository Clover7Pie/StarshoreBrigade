import type { Page } from '@playwright/test';
import { type BattleWindow, canPick, enter, rehearse } from './battle-hand';
import { expect, test } from './shell-site';

type SoundWindow = BattleWindow & { heard: string[]; audio: { play(name: string, options?: object): void; status(): { wanted: string | null } } };
/** 記下遊戲要求播的每個聲音，照樣播出去。 */
const listen = (page: Page) => page.evaluate(() => {
  const w = window as unknown as SoundWindow, play = w.audio.play.bind(w.audio);
  w.heard = [];
  w.audio.play = (name, options) => { w.heard.push(name); play(name, options); };
});
const heard = (page: Page) => page.evaluate(() => (window as unknown as SoundWindow).heard);
const music = (page: Page) => page.evaluate(() => (window as unknown as SoundWindow).audio.status().wanted);
const strike = (page: Page) => page.evaluate(() => {
  const { session, book, seat } = (window as unknown as SoundWindow).battle;
  return session.command({ kind: 'pair', seat, indices: book.best() });
});

test('進戰鬥換戰鬥音樂；選牌、揮劍、連消都有聲音', async ({ page, site }) => {
  await enter(page, site);
  await canPick(page);
  expect(await music(page)).toBe('music-battle');
  await listen(page);
  const first = page.locator('.battle [data-id]').first();
  await first.click();
  // 隊友可能同時出招，夾著他們的聲音。
  await expect.poll(() => heard(page)).toContain('select');
  await expect.poll(() => page.evaluate(() => (window as unknown as SoundWindow).battle.book.best() ?? null)).not.toBeNull();
  expect(await strike(page)).toBe(true);
  await expect.poll(() => heard(page)).toEqual(expect.arrayContaining(['slash', 'match']));
});

test('打倒首領換成勝利的音樂', async ({ page, site }) => {
  await enter(page, site);
  await rehearse(page, { boss: 1 });
  await canPick(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as SoundWindow).battle.book.best() ?? null)).not.toBeNull();
  await strike(page);
  await expect.poll(() => music(page), { timeout: 20_000 }).toBe('music-victory');
});

test('首領出招打下來有自己的聲音', async ({ page, site }) => {
  test.setTimeout(90_000);
  await enter(page, site);
  await canPick(page);
  await listen(page);
  // 全部交給電腦，打到這一波結束、首領出招。
  await page.evaluate(() => {
    const { session } = (window as unknown as SoundWindow).battle;
    session.command({ kind: 'delegate', seat: 0 });
    session.on(() => queueMicrotask(() => session.command({ kind: 'keep-aid' })));
  });
  await expect.poll(() => heard(page), { timeout: 60_000 }).toEqual(expect.arrayContaining(['chitter', 'rock']));
});

test('白龍有自己的戰鬥音樂', async ({ page, site }) => {
  await enter(page, site, 7, 'dragon');
  await canPick(page);
  expect(await music(page)).toBe('music-battle-dragon');
});
