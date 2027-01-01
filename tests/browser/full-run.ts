import type { Page } from '@playwright/test';
import type { BossId } from '../../src/hunt/roster';
import { type BattleWindow, canPick } from './battle-hand';
import { startButton, whole } from './player';
import { arrived, expect } from './shell-site';

// 從頭玩到尾要用的動作：全部按真的按鈕，只有戰鬥把首領血量改低，配一對就打倒（和 ending.spec.ts 同一種手段）。
export const key = 'starshore.hunt.port.26';
export interface Saved { scene: string; team: number; party: string[]; partners: string[]; story: string[]; pending: string[]; hints: string[]; target: string; interrupted: { wave: number; trip: { boss: string } } | null; loadouts: Record<string, { weapon: string }>[] }
export type Records = Record<BossId, { seen: boolean; wins: number; ore: number; core: number; owned: boolean }>;
export const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null') as Saved & Records, key);

/** 每走到一個畫面就呼叫一次，想拍照或檢查版面的人接在這裡。 */
export type Look = (page: Page, name: string) => Promise<void>;
export const quiet: Look = async () => {};

/** 帶著一份存檔開始，沒寫的欄位補預設；重新整理不會蓋回去。 */
export const carry = (page: Page, save: object) => page.addInitScript(([key, text]) => {
  if (location.protocol !== 'about:' && !sessionStorage.getItem('carried')) { sessionStorage.setItem('carried', '1'); localStorage.setItem(key!, text!); }
}, [key, whole(save)]);

/** 從標題進遊戲。第一次玩寫「開始冒險」，有進度寫「繼續冒險」。 */
export async function begin(page: Page, site: string, label: '開始冒險' | '繼續冒險' = '繼續冒險') {
  await page.goto(site); await arrived(page, 'title');
  await expect(startButton(page)).toHaveText(label);
  await startButton(page).click();
}

export const atPort = async (page: Page) => {
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 30_000 });
};

/** 看一幕：一句一句按到完，或按略過再關掉前情。回傳說過的話。 */
export async function story(page: Page, id: string, how: 'read' | 'skip', look: Look = quiet) {
  await arrived(page, 'story');
  const scene = page.locator(`.story[data-story="${id}"]`), heard: string[] = [];
  await expect(scene).toBeVisible();
  if (how === 'skip') {
    await look(page, '劇情-' + id);
    await page.getByRole('button', { name: '略過' }).click();
    const recap = page.locator('.story-recap');
    await expect(recap).toBeVisible();
    heard.push(await recap.innerText());
    // 前情剛蓋上來時，連點略過的第二下不算。
    await page.waitForTimeout(600);
    await recap.click();
    await expect(scene).toHaveCount(0, { timeout: 30_000 });
    return heard.join('\n');
  }
  for (let i = 0; i < 90 && await scene.count(); i++) {
    const text = (await scene.locator('.story-text').textContent({ timeout: 2000 }).catch(() => '')) ?? '';
    if (text && heard.at(-1) !== text) { heard.push(text); if (heard.length === 3) await look(page, '劇情-' + id); }
    await scene.locator('.story-tap').click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(100);
  }
  await expect(scene).toHaveCount(0);
  return heard.join('\n');
}

/** 戰場上：確認打的是誰、誰出戰，再把首領改到一滴血，配一對打倒，停在結算。 */
export async function win(page: Page, boss: BossId, look: Look = quiet): Promise<string[]> {
  const crew = await onField(page, boss, look);
  await page.evaluate(async () => { const w = window as unknown as BattleWindow; w.battle.rehearse({ boss: 1 }); await w.starshore.rebuild(); });
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
  await strike(page);
  await expect(page.locator('.results.win[data-armed]')).toBeVisible({ timeout: 60_000 });
  await look(page, '結算-' + boss);
  return crew;
}
/** 配得起來的第一對就出手，首領倒下為止。 */
export const strike = (page: Page) => expect.poll(() => page.evaluate(() => {
  const { session, seat } = (window as unknown as BattleWindow).battle, { battle } = session;
  if (!battle.state().boss) return true;
  const { hand } = battle.state().rows[seat]!;
  for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) {
    const pair = { kind: 'pair', seat, indices: [a, b] };
    if (battle.refusal(pair as never) === null) { session.command(pair); return !battle.state().boss; }
  }
  return false;
}), { timeout: 60_000 }).toBe(true);
/** 戰場進場完成：首領要對，回傳出戰的人。 */
export async function onField(page: Page, boss: BossId, look: Look = quiet): Promise<string[]> {
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
  await look(page, '戰鬥-' + boss);
  const setup = await page.evaluate(() => (JSON.parse((window as unknown as BattleWindow).battle.session.battle.checkpoint()!) as { data: { setup: { boss: string; seats: { hero: string; weapon: string }[] } } }).data.setup);
  expect(setup.boss).toBe(boss);
  return setup.seats.map(({ hero, weapon }) => weapon === 'basic' ? hero : hero + '+' + weapon);
}

/** 從結算（或剛開遊戲）一路接到港口閒著為止，把中間出現過的東西依序記下來。多出來、少掉、順序不對都看得到。 */
export async function homeward(page: Page, { how = 'skip', join = true, look = quiet, heard = new Map() }: { how?: 'read' | 'skip'; join?: boolean; look?: Look; heard?: Map<string, string> } = {}): Promise<string[]> {
  const met: string[] = [];
  for (let i = 0; i < 20; i++) {
    const now = await page.waitForFunction(() => {
      const { screen } = document.documentElement.dataset;
      if (screen === 'story') return 'story:' + document.querySelector<HTMLElement>('.story')?.dataset.story;
      if (screen === 'results') return document.querySelector('.results-card[data-armed]') && 'card';
      if (screen === 'port') { const w = window as unknown as { calm?: number }; if (document.querySelector<HTMLElement>('.port')?.dataset.mode !== 'idle') { w.calm = 0; return false; } w.calm ||= performance.now(); return performance.now() - w.calm > 900 && 'port'; }
      return screen === 'summon' || screen === 'credits' ? screen : false;
    }, null, { timeout: 60_000 }).then(handle => handle.jsonValue() as Promise<string>);
    if (now === 'port') return met;
    if (now.startsWith('story:')) { const id = now.slice(6); met.push(id); heard.set(id, await story(page, id, how, look)); continue; }
    if (now === 'card') {
      const card = page.locator('.results-card'), title = await card.locator('.results-ribbon').innerText(), names = await card.locator('figcaption b, h3').evaluateAll(list => list.map(el => el.firstChild!.textContent));
      met.push(title + names.join('、'));
      await look(page, '公告-' + met.at(-1));
      const later = card.locator('.results-later');
      await (!join && await later.count() ? later : card.locator('.results-ok')).click();
      // 同一張面板換下一張：等舊的收掉。
      await page.waitForTimeout(400);
      continue;
    }
    met.push(now);
    await look(page, now === 'summon' ? '召喚' : '製作名單');
    await page.getByRole('button', { name: '略過' }).click();
    await page.waitForFunction(was => document.documentElement.dataset.screen !== was, now);
  }
  throw Error('一直回不到港口：' + met.join(' → '));
}

/** 地圖上選一隻。剛進地圖時地點還在排位置，太快點會點到別隻，所以點到選中為止。 */
export const choose = (page: Page, boss: BossId) => expect(async () => {
  const node = page.locator(`.map-node[data-boss=${boss}]`);
  await node.click({ force: true });
  await expect(node).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 });
}).toPass({ timeout: 30_000 });

/** 港口 → 公會 → 地圖選一隻；team 先進編成調整，再從編成出發。 */
export async function sail(page: Page, boss: BossId, way: 'port' | 'map' | 'team', look: Look = quiet, arrange: (page: Page) => Promise<void> = async () => {}) {
  await atPort(page);
  await look(page, '港口-出發前-' + boss);
  if (way === 'port') return page.getByRole('button', { name: /^出發討伐/ }).click();
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /公會/ }).click();
  await arrived(page, 'map');
  const lit = page.locator('.map-skip');
  if (await lit.isVisible()) { await look(page, '地圖-亮起'); await lit.click({ timeout: 2000 }).catch(() => { /* 剛好自己演完收起來了 */ }); await expect(lit).toBeHidden(); }
  await choose(page, boss);
  await look(page, '地圖-' + boss);
  if (way === 'map') return page.getByRole('button', { name: /用上次的隊伍出發/ }).click();
  await page.getByRole('button', { name: '調整隊伍' }).click();
  await arrived(page, 'formation');
  await arrange(page);
  await look(page, '編成-' + boss);
  await page.getByRole('button', { name: /^出發討伐/ }).click();
}
