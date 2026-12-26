import type { Page } from '@playwright/test';
import { type BattleWindow, canPick } from './battle-hand';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 雪乃加入：打贏巨蟹、召喚、自我介紹、帶她出戰。
test.describe.configure({ timeout: 150_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
let broken: string[];
test.beforeEach(({ page }) => { broken = []; page.on('pageerror', error => broken.push(error.message)); });
test.afterEach(() => expect(broken, '不能有沒接住的錯誤').toEqual([]));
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
const skipTalk = async (page: Page, id: string) => {
  await arrived(page, 'story');
  await expect(page.locator(`.story[data-story=${id}]`)).toBeVisible();
  await button(page, '略過').click();
  await expect(page.locator('.story-recap')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();
};
const skipIntro = (page: Page) => skipTalk(page, 'yukino');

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
  // 連點的第二下不會連這一頁也跳過。兩下一起按，電腦再忙也算連點。
  await page.locator('.summon-tap').evaluate((tap: HTMLElement) => { tap.click(); tap.click(); });
  await step(page, 'rest');
  expect((await path(page)).at(-1)).toBe('summon');
  for (const [width, height] of [[844, 390], [667, 375], [1280, 720], [568, 320]] as const) {
    await page.setViewportSize({ width, height });
    await expectTidy(page, { ignore: '.summon-tap' });
    const { right, bottom, go } = await page.evaluate(() => { const box = document.querySelector('.summon-name')!.getBoundingClientRect(); return { right: box.right / innerWidth, bottom: box.bottom, go: document.querySelector('.summon-go')!.getBoundingClientRect().top }; });
    // 名字不蓋到右邊的人，也不壓到底下的提示
    expect(right, `${width}×${height}`).toBeLessThan(.6); expect(bottom, `${width}×${height}`).toBeLessThanOrEqual(go + 1);
  }
  // 剛跳到最後的那一下（350 毫秒內）故意不算，等過了再點。
  await page.waitForTimeout(700);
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
  // 換好畫面時第一格可能還沒畫，圖和模型還沒上顯示卡：等人站定、數字一秒沒變才算。
  const stats = async () => {
    await arrived(page, 'summon');
    await step(page, 'rest');
    return page.evaluate(async () => {
      const read = () => { const { textures, geometries } = (window as unknown as App).starshore.stage.stats(); return { textures, geometries }; };
      let last = read();
      for (let still = 0; still < 10;) {
        await new Promise(resolve => setTimeout(resolve, 100));
        const now = read();
        still = now.textures > 0 && now.textures === last.textures && now.geometries === last.geometries ? still + 1 : 0;
        last = now;
      }
      return last;
    });
  };
  await enter(page, site);
  const first = await stats();
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => (window as unknown as { starshore: { rebuild(): Promise<unknown> } }).starshore.rebuild());
    expect(await stats()).toEqual(first);
  }
});

test('從打贏巨蟹到帶她出戰：召喚、自我介紹、港口，下一場真的在場上放出冰晶護盾', async ({ page, site }, info) => {
  test.setTimeout(360_000);
  const shot = async (name: string) => { if (process.env.YUKINO_SHOTS) await page.screenshot({ path: `${process.env.YUKINO_SHOTS}/${info.project.use.viewport!.width}-${name}.png` }); };
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); }, [key, JSON.stringify({ version: 26, team: 2, maxTeam: 2, scene: 'port', partners: ['chidori', 'homura'], story: ['prologue', 'before:crab'], crab: { seen: true } })]);
  // 巨蟹剩一點血，剩下的交給電腦。
  await page.goto(`${site}&battle=crab&seed=242&save`);
  await arrived(page, 'battle');
  const rehearse = async (change: object) => { await page.evaluate(async change => { const w = window as unknown as BattleWindow; w.battle.rehearse(change); await w.starshore.rebuild(); }, change); await arrived(page, 'battle'); };
  const delegate = () => page.evaluate(() => {
    const { session } = (window as unknown as BattleWindow).battle;
    session.command({ kind: 'delegate', seat: 0 });
    session.on(() => queueMicrotask(() => { if (session.battle.refusal({ kind: 'keep-aid' }) === null) session.command({ kind: 'keep-aid' }); }));
  });
  await rehearse({ boss: 12 });
  await page.mouse.click(300, 60);
  await canPick(page);
  await delegate();
  await expect(page.locator('.results.win[data-armed]')).toBeVisible({ timeout: 90_000 });
  await button(page, '回港口').click();
  await arrived(page, 'story');
  await expect(page.locator('.story[data-story=after-crab]')).toBeVisible();
  await button(page, '略過').click();
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();

  await arrived(page, 'summon');
  await step(page, 'rest');
  await shot('1-召喚');
  await page.waitForTimeout(500);
  await page.locator('.summon-tap').click();
  await expect(page.locator('.story[data-story=yukino]')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await shot('2-自我介紹');
  await skipIntro(page);
  await ribbon(page, '夥伴加入！');
  await shot('3-加入');
  await button(page, '帶她出戰').click();
  await ribbon(page, '新的討伐！');
  await button(page, '好！').click();
  await arrived(page, 'port');
  await expect(page.locator('.port-person[data-who=yukino]')).toBeVisible({ timeout: 30_000 });
  await shot('4-港口');
  expect(await saved(page)).toMatchObject({ party: ['chidori', 'homura', 'yukino', 'yozuki'], team: 3, pending: [], crab: { wins: 1 } });

  // 照平常的路出發，她站在第三席。充能先補滿，看她自己放大招。
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await skipTalk(page, 'before-stone');
  await arrived(page, 'battle');
  await rehearse({ seats: { 2: { charge: 20 } } });
  await page.mouse.click(300, 60);
  await canPick(page);
  type Show = { battle: { actors: { fighters: unknown[]; ices: ({ shielded: boolean } | null)[] } } };
  expect(await page.evaluate(() => { const { fighters, ices } = (window as unknown as Show).battle.actors; return [fighters.length, ices.map(Boolean)]; })).toEqual([3, [false, false, true]]);
  await delegate();
  await page.waitForFunction(() => (window as unknown as Show).battle.actors.ices[2]!.shielded, null, { timeout: 90_000 });
  await page.waitForTimeout(450);
  await shot('5-冰晶護盾');
});

type Sounds = { heard: string[]; audio: { play(name: string, options?: object): void; status(): { wanted: string | null } } };
const listen = (page: Page) => page.evaluate(() => {
  const w = window as unknown as Sounds, play = w.audio.play.bind(w.audio);
  w.heard = [];
  w.audio.play = (name, options) => { w.heard.push(name); play(name, options); };
});
const summoned = (page: Page) => page.evaluate(() => (window as unknown as Sounds).heard.filter(name => name.startsWith('summon-')));
const music = (page: Page) => page.evaluate(() => (window as unknown as Sounds).audio.status().wanted);
/** 走到標題先記下聲音，再開始。 */
const loud = async (page: Page, site: string) => {
  await page.addInitScript(([key, text]) => { localStorage.setItem(key!, text!); localStorage.setItem('starshore.hunt.results.replay', '1'); }, [key, JSON.stringify(winner)]);
  await page.goto(site);
  await arrived(page, 'title');
  await listen(page);
  await button(page, '開始冒險').click();
  await arrived(page, 'summon');
};

test('召喚有自己的音樂，預兆、爆光、現身各響一次；離開後換回去', async ({ page, site }) => {
  await loud(page, site);
  await expect.poll(() => music(page)).toBe('music-summon');
  await step(page, 'rest');
  expect(await summoned(page)).toEqual(['summon-omen', 'summon-burst', 'summon-appear']);
  await page.waitForTimeout(500);
  await page.locator('.summon-tap').click();
  await arrived(page, 'story');
  await expect.poll(() => music(page)).not.toBe('music-summon');
});

test('一開始就跳到最後：前面的聲音不補放，只響現身那一聲', async ({ page, site }) => {
  await loud(page, site);
  await page.locator('.summon-tap').click();
  await step(page, 'rest');
  await page.waitForTimeout(600);
  const heard = await summoned(page);
  expect(heard).not.toContain('summon-burst');
  expect(heard.filter(name => name === 'summon-appear')).toHaveLength(1);
});

test('圖鑑館重看：召喚接自我介紹，回到劇情回顧，存檔的隊伍不變', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text]) => localStorage.setItem(key!, text!), [key, JSON.stringify({ ...winner, pending: [], story: [...winner.story, 'join:yukino'] })]);
  await page.goto(site);
  await arrived(page, 'title');
  await button(page, '開始冒險').click();
  await arrived(page, 'port');
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /圖鑑館/ }).click();
  await arrived(page, 'codex');
  await button(page, '劇情回顧').click();
  await page.locator('button[data-tale=yukino]').click();
  await arrived(page, 'summon');
  await button(page, '略過').click();
  await skipIntro(page);
  await arrived(page, 'codex');
  await expect(page.locator('button[data-tale=yukino]')).toBeVisible();
  expect(await path(page)).toEqual(['title', 'port', 'codex']);
  expect(await saved(page)).toMatchObject({ team: 2, pending: [], crab: { wins: 1, ore: 3, core: 1 } });
});
