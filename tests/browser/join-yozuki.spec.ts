import type { Page } from '@playwright/test';
import { type BattleWindow, canPick } from './battle-hand';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 夜月加入：打贏玄龜之後的召喚、自我介紹、帶她出戰，以及場上的血月和吸血。
// 玄龜戰後的對話在 boss-stone.spec.ts，這裡的存檔從「打贏玄龜、等她加入」開始。
test.describe.configure({ timeout: 150_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
let broken: string[];
test.beforeEach(({ page }) => { broken = []; page.on('pageerror', error => broken.push(error.message)); });
test.afterEach(() => expect(broken, '不能有沒接住的錯誤').toEqual([]));
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null') as { party: string[]; team: number; partners: string[]; pending: string[] }, key);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const step = (page: Page, to: string) => expect(page.locator('.summon')).toHaveAttribute('data-step', to, { timeout: 40_000 });
const ribbon = async (page: Page, title: string) => { await expect(page.locator('.results-ribbon')).toHaveText(title, { timeout: 30_000 }); await expect(page.locator('.results-card[data-armed]')).toBeVisible(); };
const everyone = ['chidori', 'homura', 'yukino', 'yozuki'];
const winner = { version: 26, team: 3, maxTeam: 4, scene: 'port', partners: everyone, story: ['prologue', 'before:crab', 'after:crab', 'join:yukino'], pending: ['join:yozuki', 'unlock:forest'], crab: { seen: true, wins: 1 }, stone: { seen: true, wins: 1 } };
const put = (page: Page, save: object, replay = true) => page.addInitScript(([key, text, replay]) => { if (localStorage.getItem(key!)) return; localStorage.setItem(key!, text!); if (replay) localStorage.setItem('starshore.hunt.results.replay', '1'); }, [key, JSON.stringify(save), replay ? '1' : ''] as const);
const enter = async (page: Page, site: string, save: object = winner, replay = true) => {
  await put(page, save, replay);
  await page.goto(site);
  await arrived(page, 'title');
  await button(page, '開始冒險').click();
};
const skipIntro = async (page: Page) => {
  await expect(page.locator('.story[data-story=yozuki]')).toBeVisible({ timeout: 30_000 });
  await button(page, '略過').click();
  await expect(page.locator('.story-recap')).toContainText('不肯說');
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();
};
const shooter = (page: Page, width: number) => async (name: string) => { if (process.env.YOZUKI_SHOTS) await page.screenshot({ path: `${process.env.YOZUKI_SHOTS}/${width}-${name}.png` }); };

test('召喚、自我介紹、帶她出戰：第四席是她，港口也看得到她', async ({ page, site }, info) => {
  const shot = shooter(page, info.project.use.viewport!.width);
  await enter(page, site);
  await arrived(page, 'summon');
  await step(page, 'rest');
  await expect(page.locator('.summon h2')).toHaveText('夜月');
  await expect(page.locator('.summon-line')).toContainText('不用歡迎');
  await expectTidy(page, { ignore: '.summon-tap' });
  await shot('1-召喚');
  await page.waitForTimeout(500);
  await page.locator('.summon-tap').click();
  await arrived(page, 'story');
  const story = page.locator('.story[data-story=yozuki]');
  await expect(story).toBeVisible();
  await page.waitForTimeout(1500);
  await shot('2-自我介紹');
  await skipIntro(page);
  await ribbon(page, '夥伴加入！');
  await expect(page.locator('.results-card')).toContainText('夜月');
  await shot('3-加入');
  await button(page, '帶她出戰').click();
  await ribbon(page, '新的討伐！');
  expect(await saved(page)).toMatchObject({ party: everyone, team: 4, pending: ['unlock:forest'] });
  await button(page, '好！').click();
  await arrived(page, 'port');
  await expect(page.locator('.port[data-crew=ready]')).toHaveCount(1, { timeout: 20_000 });
  const talk = page.locator('.port-person[data-who=yozuki]');
  await talk.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('……看什麼。')).toBeVisible();
  await shot('4-港口');
});

test('減少動態：人直接在，鍵盤也能往下', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site);
  await arrived(page, 'summon');
  await step(page, 'rest');
  await page.waitForTimeout(700);
  await page.locator('.summon-tap').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.story[data-story=yozuki]')).toBeVisible({ timeout: 30_000 });
});

test('還沒打贏玄龜：港口沒有她', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await enter(page, site, { ...winner, partners: everyone.slice(0, 3), pending: [], stone: { seen: true, wins: 0 } }, false);
  await arrived(page, 'port');
  await expect(page.locator('.port[data-crew=ready]')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('.port-person')).toHaveCount(3);
  expect(await page.locator('#ui').innerHTML()).not.toContain('夜月');
});

type Blood = { raging: boolean; root: { children: { visible: boolean }[] }; drink(from: unknown, healed: number, show: () => void): void };
type Show = { battle: { actors: { fighters: unknown[]; bloods: (Blood | null)[] } }; healed: number };
for (const calm of [false, true]) test(`四人同場：付血後血月升起來掛著，吸到血血珠飛回來${calm ? '（減少動態）' : ''}`, async ({ page, site }, info) => {
  test.setTimeout(240_000);
  if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
  const shot = shooter(page, info.project.use.viewport!.width), tail = calm ? '-減少動態' : '';
  await put(page, { ...winner, team: 4, pending: [], story: [...winner.story, 'join:yozuki'] }, false);
  await page.goto(`${site}&battle=crab&seed=7&save`);
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
  await shot('5-四人同場' + tail);
  // 她的大招充好、少幾滴血、吸血快滿：開大和補血都交給電腦自己演出來。
  await page.evaluate(async () => { const w = window as unknown as BattleWindow; w.battle.rehearse({ seats: { 3: { charge: 20, health: 8, chances: 12, progress: 12 } } } as never); await w.starshore.rebuild(); });
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
  expect(await page.evaluate(() => { const { fighters, bloods } = (window as unknown as Show).battle.actors; return [fighters.length, bloods.map(Boolean), bloods[3]!.raging]; })).toEqual([4, [false, false, false, true], false]);
  await page.evaluate(() => {
    const w = window as unknown as BattleWindow & Show, { session } = w.battle, blood = w.battle.actors.bloods[3]!, drink = blood.drink.bind(blood);
    w.healed = 0;
    blood.drink = (from, healed, show) => drink(from, healed, () => { w.healed += healed; show(); });
    session.command({ kind: 'delegate', seat: 0 });
    session.on(() => queueMicrotask(() => { if (session.battle.refusal({ kind: 'keep-aid' }) === null) session.command({ kind: 'keep-aid' }); }));
  });
  await page.waitForFunction(() => { const blood = (window as unknown as Show).battle.actors.bloods[3]!; return blood.raging && blood.root.children[0]!.visible; }, null, { timeout: 90_000 });
  await page.waitForTimeout(700);
  await shot('6-狂暴' + tail);
  await page.waitForFunction(() => (window as unknown as Show).healed > 0, null, { timeout: 90_000 });
  await shot('7-吸血' + tail);
});

test('圖鑑館重看：召喚接自我介紹，存檔的隊伍不變', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { ...winner, pending: [], story: [...winner.story, 'before:stone', 'after:stone', 'join:yozuki'] }, false);
  await arrived(page, 'port');
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /圖鑑館/ }).click();
  await arrived(page, 'codex');
  await button(page, '劇情回顧').click();
  await page.locator('button[data-tale=yozuki]').click();
  await arrived(page, 'summon');
  await button(page, '略過').click();
  await skipIntro(page);
  await arrived(page, 'codex');
  expect(await saved(page)).toMatchObject({ team: 3, pending: [] });
});
