import type { Page } from '@playwright/test';
import { type BattleWindow, canPick } from './battle-hand';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 雪乃加入：打贏巨蟹、召喚、自我介紹、帶她出戰。
test.describe.configure({ timeout: 150_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Saved { party: string[]; team: number; partners: string[]; pending: string[]; story: string[]; crab: { wins: number; ore: number; core: number } }
type App = { starshore: { nav: { path: string[] }; stage: { stats(): { textures: number; geometries: number } } } };
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null') as Saved, key);
const path = (page: Page) => page.evaluate(() => (window as unknown as App).starshore.nav.path);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const step = (page: Page, to: string) => expect(page.locator('.summon')).toHaveAttribute('data-step', to, { timeout: 40_000 });
const ribbon = async (page: Page, title: string) => { await expect(page.locator('.results-ribbon')).toHaveText(title, { timeout: 30_000 }); await expect(page.locator('.results-card[data-armed]')).toBeVisible(); };
/** 剛打贏巨蟹、還沒播加入演出的存檔。 */
const winner = { version: 26, team: 2, maxTeam: 4, scene: 'port', partners: ['chidori', 'homura', 'yukino'], story: ['prologue', 'before:crab', 'after:crab'], pending: ['join:yukino', 'unlock:stone'], crab: { seen: true, wins: 1, ore: 3, core: 1 } };
const enter = async (page: Page, site: string, save: object = winner) => {
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) { localStorage.setItem(key!, text!); localStorage.setItem('starshore.hunt.results.replay', '1'); } }, [key, JSON.stringify(save)]);
  await page.goto(site);
  await arrived(page, 'title');
  await button(page, '開始冒險').click();
};
const skipIntro = async (page: Page) => {
  await arrived(page, 'story');
  await expect(page.locator('.story[data-story=yukino]')).toBeVisible();
  await button(page, '略過').click();
  await expect(page.locator('.story-recap')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();
};

test('召喚完整演一遍，點一下接自我介紹，帶她出戰就存進隊伍', async ({ page, site }) => {
  await enter(page, site);
  await arrived(page, 'summon');
  await step(page, 'name');
  await expect(page.locator('.summon h2')).toHaveText('雪乃');
  await step(page, 'rest');
  await expect(page.locator('.summon-line')).toContainText('前來報到');
  await page.waitForTimeout(500);
  await page.locator('.summon-tap').click();
  await skipIntro(page);
  await ribbon(page, '夥伴加入！');
  await expect(page.locator('.results-card')).toContainText('手上每張冰牌，多守一張');
  // 還沒按之前都不算看過，關掉可以從頭補播。
  expect((await saved(page)).pending).toEqual(['join:yukino', 'unlock:stone']);
  await button(page, '帶她出戰').click();
  await ribbon(page, '新的討伐！');
  expect(await saved(page)).toMatchObject({ party: ['chidori', 'homura', 'yukino', 'yozuki'], team: 3, pending: ['unlock:stone'], crab: { wins: 1, ore: 3, core: 1 } });
  await button(page, '好！').click();
  await arrived(page, 'port');
  expect(await path(page)).toEqual(['title', 'port']);
});

test('先回港口：不進隊伍，但港口看得到她，點了會說話', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site);
  await arrived(page, 'summon');
  await button(page, '略過').click();
  await skipIntro(page);
  await ribbon(page, '夥伴加入！');
  await button(page, '先回港口').click();
  await ribbon(page, '新的討伐！');
  await button(page, '好！').click();
  await arrived(page, 'port');
  expect(await saved(page)).toMatchObject({ team: 2, partners: ['chidori', 'homura', 'yukino'], pending: [] });
  await expect(page.locator('.port[data-crew=ready]')).toHaveCount(1, { timeout: 20_000 });
  const talk = page.locator('.port-person[data-who=yukino]');
  await talk.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('報告，港口沒有異狀。')).toBeVisible();
});

test('還沒加入：港口和工坊都沒有她', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { ...winner, partners: ['chidori', 'homura'], pending: [], crab: { seen: true, wins: 0, ore: 3, core: 1, owned: true } });
  await arrived(page, 'port');
  await expect(page.locator('.port[data-crew=ready]')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.getByRole('button', { name: /千鳥/ })).not.toHaveCount(0);
  expect(await page.locator('#ui').innerHTML()).not.toContain('雪乃');
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /工坊/ }).click();
  await arrived(page, 'forge');
  expect(await page.locator('#ui').innerHTML()).not.toContain('雪乃');
});

test('演到一半點一下就跳到看清楚是誰，再點一下才往下；四種尺寸都放得下', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '尺寸自己換');
  await enter(page, site);
  await arrived(page, 'summon');
  await page.locator('.summon-tap').click();
  await step(page, 'rest');
  // 連點的第二下不會連這一頁也跳過
  await page.locator('.summon-tap').click();
  expect((await path(page)).at(-1)).toBe('summon');
  for (const [width, height] of [[844, 390], [667, 375], [1280, 720], [568, 320]] as const) {
    await page.setViewportSize({ width, height });
    await expectTidy(page, { ignore: '.summon-tap' });
    const { right, bottom, go } = await page.evaluate(() => { const box = document.querySelector('.summon-name')!.getBoundingClientRect(); return { right: box.right / innerWidth, bottom: box.bottom, go: document.querySelector('.summon-go')!.getBoundingClientRect().top }; });
    // 名字不蓋到右邊的人，也不壓到底下的提示
    expect(right, `${width}×${height}`).toBeLessThan(.6); expect(bottom, `${width}×${height}`).toBeLessThanOrEqual(go + 1);
  }
  await page.locator('.summon-tap').click();
  await arrived(page, 'story');
});

test('減少動態：人直接在，鍵盤也能往下', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site);
  await arrived(page, 'summon');
  await step(page, 'rest');
  await expect(page.locator('.summon-tap')).toHaveAttribute('aria-label', '繼續');
  await page.waitForTimeout(700);
  await page.locator('.summon-tap').focus();
  await page.keyboard.press('Enter');
  await arrived(page, 'story');
});

test('演到一半按返回或關掉頁面，下次從召喚重演，獎勵不重發', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site);
  await arrived(page, 'summon');
  await page.goBack();
  await arrived(page, 'port');
  await page.waitForTimeout(800);
  expect(await path(page)).toEqual(['title', 'port']);
  expect(await saved(page)).toMatchObject(winner);
  await enter(page, site);
  await arrived(page, 'summon');
  await button(page, '略過').click();
  await arrived(page, 'story');
  await enter(page, site);
  await arrived(page, 'summon');
  expect(await saved(page)).toMatchObject(winner);
});

test('演完就釋放，重看不會越用越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const stats = () => page.evaluate(() => { const { textures, geometries } = (window as unknown as App).starshore.stage.stats(); return { textures, geometries }; });
  await enter(page, site);
  await arrived(page, 'summon');
  const first = await stats();
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => (window as unknown as { starshore: { rebuild(): Promise<unknown> } }).starshore.rebuild());
    await arrived(page, 'summon');
    expect(await stats()).toEqual(first);
  }
});
