import type { Page } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { type BattleWindow, bestPair, canPick, spot } from './battle-hand';
import { startButton } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 整條路走一遍：標題、序章、教學戰、結算、港口、再討伐、鍛造、裝備。每一步都按畫面上的按鈕，存檔只讀不改。
test.describe.configure({ timeout: 420_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Saved { scene: string; story: string[]; pending: string[]; partners: string[]; party: string[]; loadouts: Record<string, { weapon: string }>[]; crab: Prize; stone: Prize; forest: Prize; dragon: Prize; lava: Prize; preferences: { autoFollow: boolean; speed: number } }
interface Prize { wins: number; ore: number; core: number; owned: boolean; seen: boolean; best: number }
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null') as Saved, key);
const held = async (page: Page, hero: string) => { const save = await saved(page); return save.loadouts[save.party.indexOf(hero)]![hero]!.weapon; };
const path = (page: Page) => page.evaluate(() => (window as unknown as BattleWindow).starshore.nav.path);
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const phase = (page: Page, to: string) => expect(page.locator('.forge')).toHaveAttribute('data-phase', to, { timeout: 30_000 });
const sword = (page: Page, name: RegExp) => page.getByRole('group', { name: '劍的清單' }).getByRole('button', { name });
/** 設了 SAMPLE_SHOTS 就把畫面存下來。 */
const shot = async (page: Page, name: string) => {
  if (!process.env.SAMPLE_SHOTS) return;
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${process.env.SAMPLE_SHOTS}/${page.viewportSize()!.width}-${name}.png` });
};
const start = async (page: Page, site: string) => { await page.goto(site); await arrived(page, 'title'); await startButton(page).click(); };
const port = async (page: Page) => { await arrived(page, 'port'); await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 }); };
const toForge = async (page: Page) => { await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /工坊/ }).click(); await arrived(page, 'forge'); };

/** 一句一句點完，不略過。`between` 是每點一下之前要等的事。 */
async function read(page: Page, id: string, between: () => Promise<unknown> = async () => {}) {
  await arrived(page, 'story');
  const story = page.locator(`.story[data-story="${id}"]`);
  await expect(story).toBeVisible();
  for (let i = 0; i < 80 && await story.count(); i++) {
    await between();
    const { width, height } = page.viewportSize()!;
    // 演完那一刻畫面就換了，慢一步的那一下不能點到戰鬥或港口。
    if (await page.evaluate(id => document.documentElement.dataset.screen === 'story' && !!document.querySelector(`.story[data-story="${id}"]:not([data-phase=done])`), id)) await page.mouse.click(width / 2, height * .8);
    await page.waitForTimeout(60);
  }
  await expect(story).toHaveCount(0, { timeout: 30_000 });
}
const quick = (page: Page) => page.evaluate(() => { (window as unknown as BattleWindow).battle.session.speed = 4; });
/** 首領登場點一下跳過，等到可以出牌。 */
async function ready(page: Page) {
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
  await quick(page);
}
/** 交給電腦打到分出勝負，回傳有沒有打贏。沒打贏過的首領「自動」鈕還鎖著，所以直接下指令。 */
async function finish(page: Page) {
  await page.evaluate(() => {
    const { session } = (window as unknown as BattleWindow).battle, able = (kind: 'next' | 'keep-aid') => session.battle.refusal({ kind }) === null;
    for (const seat of session.battle.state().manualSeats) session.command({ kind: 'delegate', seat });
    const timer = setInterval(() => {
      if (!session.shown.boss || document.querySelector('.results')) return clearInterval(timer);
      if (able('next')) session.command({ kind: 'next' }); else if (session.battle.nextIn === null && able('keep-aid')) session.command({ kind: 'keep-aid' });
    }, 60);
  });
  await expect(page.locator('.results[data-armed]')).toBeVisible({ timeout: 150_000 });
  return await page.locator('.results.win').count() > 0;
}
/** 結算之後的公告一張一張按掉。 */
async function cards(page: Page, titles: readonly string[]) {
  for (const title of titles) {
    await expect(page.locator('.results-ribbon')).toHaveText(title, { timeout: 30_000 });
    await expect(page.locator('.results-card[data-armed]')).toBeVisible();
    await button(page, title === '夥伴加入！' ? '帶她出戰' : '好！').click();
  }
}
/** 夥伴加入：看完召喚，再一句一句看完自我介紹。 */
async function meet(page: Page, who: string) {
  await arrived(page, 'summon');
  await expect(page.locator('.summon')).toHaveAttribute('data-step', 'rest', { timeout: 40_000 });
  await page.waitForTimeout(500);
  await shot(page, '召喚');
  await page.locator('.summon-tap').click();
  await read(page, who);
}

test('全新存檔走完整條路：序章、教學戰、港口、再討伐、鍛出第一把劍並裝備', async ({ page, site, hasTouch }) => {
  await start(page, site);
  await read(page, 'prologue');
  await read(page, 'before-crab');
  await ready(page);
  expect(await path(page)).toEqual(['title', 'battle']);
  // 自己先配一對，確認真的出得了招，後面交給電腦。
  for (const id of (await bestPair(page))!) { const { x, y } = await spot(page, id); await (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)); }
  await expect.poll(() => page.evaluate(() => (window as unknown as BattleWindow).battle.session.shown.rows[0]!.pairs), { timeout: 20_000 }).toBeGreaterThan(0);
  // 教學戰的種子固定，四種代打風格都贏。
  expect(await finish(page)).toBe(true);
  expect((await saved(page)).crab).toMatchObject({ wins: 1, core: 1 });
  await button(page, '回港口').click();
  await read(page, 'after-crab');
  await meet(page, 'yukino');
  await cards(page, ['夥伴加入！', '新的討伐！']);
  await port(page);
  expect(await path(page)).toEqual(['title', 'port']);
  expect(await saved(page)).toMatchObject({ scene: 'port', pending: [], story: expect.arrayContaining(['prologue', 'before:crab', 'after:crab']) });

  // 再討伐：主線的下一隻。第一次遇到先看戰前對話。每次的牌都不同，倒下就回港口再出發一次。
  for (let hunts = 1, won = false; !won; hunts++) {
    expect(hunts, '打了八場都沒贏').toBeLessThanOrEqual(8);
    await button(page, '出發討伐，蒼岩玄龜').click();
    if (hunts === 1) await read(page, 'before-stone');
    await ready(page);
    expect(await path(page)).toEqual(['title', 'port', 'battle']);
    won = await finish(page);
    await button(page, '回港口').click();
    if (!won) await port(page);
  }
  await read(page, 'after-stone');
  await meet(page, 'yozuki');
  await cards(page, ['夥伴加入！', '新的討伐！']);
  await port(page);

  // 打贏一次一定拿到 3 份素材和 1 顆核心，剛好夠打一把劍，不必再湊。
  await toForge(page);
  await sword(page, /^赤潮劍，可打造/).click();
  expect((await saved(page)).crab).toMatchObject({ owned: false, ore: 3, core: 1 });
  await button(page, '打造').click();
  await expect(page.locator('.forge')).toHaveAttribute('data-hits', '3', { timeout: 30_000 });
  await phase(page, 'result');
  await expect(page.locator('.forge-result')).toHaveAttribute('data-armed', '');
  await expect(page.getByRole('dialog', { name: '打造完成' }).getByRole('heading', { name: '赤潮劍' })).toBeVisible();
  await expectTidy(page);
  await shot(page, '鍛造完成');
  expect((await saved(page)).crab).toMatchObject({ owned: true, ore: 0, core: 0 });
  await page.locator('.forge-result').getByRole('button', { name: /^裝備給千鳥/ }).click();
  await phase(page, 'idle');
  await expect(page.locator('.forge')).toHaveClass(/showcasing/);
  await expect(page.locator('.forge-info').getByRole('button', { name: '千鳥正在使用' })).toBeVisible();
  await expectTidy(page);
  await shot(page, '裝備');
  expect(await held(page, 'chidori')).toBe('crab');
  await button(page, '回港口').click();
  await port(page);
  expect(await path(page)).toEqual(['title', 'port']);

  // 重新開遊戲直接到港口，新劍帶得上場。
  await start(page, site);
  await port(page);
  await button(page, /^出發討伐/).click();
  await read(page, 'before-forest');
  await arrived(page, 'battle');
  expect(await page.evaluate(() => (window as unknown as BattleWindow).battle.session.battle.checkpoint())).toContain('"weapon":"crab"');
});

test('帶著舊版存檔：開始冒險直接到港口，進度都在，可以鍛造、可以出發', async ({ page, site }) => {
  const old = JSON.parse(readFileSync('tests/fixtures/saves/v25.json', 'utf8')) as Record<string, string>, [[oldKey, text]] = Object.entries(old) as [[string, string]], was = JSON.parse(text) as Record<string, Prize>;
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); }, [oldKey, text]);
  await page.addInitScript(() => {
    const seen: string[] = Object.assign(window, { seen: [] as string[] }).seen;
    new MutationObserver(() => { const { screen } = document.documentElement.dataset; if (screen) seen.push(screen); }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-screen'] });
  });
  await start(page, site);
  await port(page);
  // 中間沒有序章、對話或教學戰。
  expect(await page.evaluate(() => [...new Set((window as unknown as { seen: string[] }).seen)])).toEqual(['title', 'port']);
  await shot(page, '舊存檔-港口');
  await toForge(page);
  const states = await page.locator('.forge-rail button').evaluateAll(list => list.map(item => item.getAttribute('aria-label')));
  for (const state of ['赤潮劍，已擁有', '月華劍，已擁有', '煉獄劍，已擁有', '玄武劍，可打造']) expect(states).toContain(state);
  await sword(page, /^玄武劍/).click();
  await button(page, '打造').click();
  await phase(page, 'result');
  await expect(page.locator('.forge-result')).toHaveAttribute('data-armed', '');
  await page.locator('.forge-result').getByRole('button', { name: /^裝備給千鳥/ }).click();
  await phase(page, 'idle');
  const now = await saved(page);
  for (const boss of ['crab', 'dragon', 'lava'] as const) expect(now[boss]).toMatchObject({ ...was[boss]! });
  expect(now.stone).toMatchObject({ ...was.stone!, owned: true, ore: was.stone!.ore - 3, core: was.stone!.core - 1 });
  expect(now.partners).toHaveLength(4);
  expect(now.preferences.autoFollow).toBe(false);
  expect(await held(page, 'chidori')).toBe('stone');
  // 舊的那一份原封不動。
  expect(await page.evaluate(key => localStorage.getItem(key), oldKey)).toBe(text);
  await button(page, '回港口').click();
  await port(page);
  await button(page, /^出發討伐/).click();
  await read(page, 'before-forest');
  await ready(page);
  expect(await path(page)).toEqual(['title', 'port', 'battle']);
  expect(await page.evaluate(() => (window as unknown as BattleWindow).battle.session.battle.checkpoint())).toContain('"weapon":"stone"');
});

/** 到教學戰可以出牌為止最多下載多少。 */
const limit = 15 * 1024 * 1024;
/** 建置後的檔名看不出是哪張圖，用檔案大小找回原本的素材。 */
function originals() {
  const found = new Map<number, string>();
  for (const file of readdirSync('src/assets', { recursive: true, encoding: 'utf8' })) {
    const info = statSync('src/assets/' + file);
    if (info.isFile()) found.set(info.size, file.replaceAll('\\', '/'));
  }
  return found;
}

test('從標題到教學戰可以出牌，累計下載在 15 MB 以內', async ({ page, site }, info) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable', { maxTotalBufferSize: 1 });
  await cdp.send('Network.clearBrowserCache');
  const files = new Map<string, { url: string; type: string; size: number; sent: number }>(), waiting = new Set<string>();
  let quiet = Date.now();
  cdp.on('Network.requestWillBeSent', ({ requestId, request, type }) => {
    if (!/^http/.test(request.url)) return;
    files.set(requestId, { url: request.url, type: type ?? '', size: 0, sent: 0 }); waiting.add(requestId);
  });
  cdp.on('Network.dataReceived', ({ requestId, dataLength, encodedDataLength }) => { const file = files.get(requestId); if (file) { file.size += dataLength; file.sent += encodedDataLength; } });
  const done = (requestId: string) => { if (waiting.delete(requestId)) quiet = Date.now(); };
  cdp.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => { const file = files.get(requestId); if (file) file.sent = Math.max(file.sent, encodedDataLength); done(requestId); });
  cdp.on('Network.loadingFailed', ({ requestId }) => done(requestId));
  /** 等到沒有東西在下載。每句對話都等，路上會用到的圖和聲音才不會漏算。 */
  const still = () => expect.poll(() => !waiting.size && Date.now() - quiet > 250, { timeout: 60_000, intervals: [50] }).toBe(true);
  const total = () => [...files.values()].reduce((sum, { sent }) => sum + sent, 0), stops: string[] = [], mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(2);
  const mark = async (name: string) => { await still(); stops.push(`${name} ${mb(total())} MB`); };

  await page.goto(site);
  await arrived(page, 'title');
  await mark('標題');
  await startButton(page).click();
  await arrived(page, 'story');
  await read(page, 'prologue', still);
  await mark('序章');
  await read(page, 'before-crab', still);
  await mark('戰前對話、戰鬥載好');
  // 首領登場看完，不跳過。
  await arrived(page, 'battle');
  await canPick(page);
  await mark('教學戰可以出牌');

  const names = originals(), list = [...files.values()].sort((a, b) => b.sent - a.sent), kinds = new Map<string, number>();
  for (const { type, sent } of list) kinds.set(type, (kinds.get(type) ?? 0) + sent);
  const report = [`${info.project.name}：${files.size} 個檔案，${total()} 位元組（${mb(total())} MB）`, stops.join(' → '),
    [...kinds].sort((a, b) => b[1] - a[1]).map(([type, sent]) => `${type} ${mb(sent)} MB`).join('、'),
    ...list.slice(0, 15).map(({ url, size, sent }, i) => `${String(i + 1).padStart(2)}. ${(sent / 1024).toFixed(0).padStart(5)} KB  ${names.get(size) ?? new URL(url).pathname}`)].join('\n');
  console.log(report);
  await info.attach('下載量', { body: report, contentType: 'text/plain' });
  // 同一個檔案不該真的下載兩次。只問伺服器有沒有更新（304）的不算。短音效常常一樣大，所以認網址，不認大小。
  const twice = list.filter(({ sent }) => sent > 1024).map(({ url }) => url);
  expect(twice.filter((name, i) => twice.indexOf(name) !== i)).toEqual([]);
  expect(total()).toBeGreaterThan(1024 * 1024);
  expect(total()).toBeLessThanOrEqual(limit);
});
