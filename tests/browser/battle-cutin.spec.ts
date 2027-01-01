import type { Page } from '@playwright/test';
import type { BattleSession } from '../../src/game/battle/session';
import { begin, log } from './battle-team';
import { expect, test } from './shell-site';

interface Star { battle: { seat: number; session: BattleSession; actors: { starring: boolean; special: { ready(seat: number): boolean } } } }
const view = <T>(page: Page, run: (window: Star) => T) => page.evaluate(source => (0, eval)(`(${source})`)(window) as T, run.toString());
// 一條測試要進場兩次，電腦忙的時候 30 秒不夠。
test.describe.configure({ timeout: 120_000 });
const skill = '.battle .skill';
/** 充能滿了，特寫也準備好了。規則時間停著等，出招的那一刻才放行，隊友不會在這之前先打，兩次的戰況才比得起來。 */
async function open(page: Page, site: string) {
  await begin(page, site, { seed: 7, seats: { 0: { charge: 20 } }, still: true });
  await page.evaluate(() => {
    const { session } = (window as unknown as Star).battle, send = session.command.bind(session);
    session.command = command => { const ok = send(command); if (ok && command.kind === 'active') session.resume('test'); return ok; };
  });
  await expect.poll(() => view(page, ({ battle }) => battle.actors.special.ready(battle.seat)), { timeout: 60_000 }).toBe(true);
}
const starring = (page: Page) => view(page, ({ battle }) => battle.actors.starring);
const rule = (page: Page) => view(page, ({ battle }) => battle.session.battle.time);
/** 等主動技演完，傳回自己這一席和首領的樣子。 */
async function after(page: Page) {
  await expect.poll(() => view(page, ({ battle: { session, seat } }) => !session.holding('cutin') && !session.acting.has(seat) && session.shown.rows[seat]!.charge < 20), { timeout: 30_000 }).toBe(true);
}
/** 主動技每一步的內容和規則時間。別席的行動要看電腦想多久，不比。 */
const follow = (page: Page) => page.evaluate(() => {
  const w = window as unknown as Star & { steps: string[] }, { session, seat } = w.battle;
  w.steps = [];
  session.on(cue => { if (cue.kind === 'step' && cue.entry.type === 'move' && cue.entry.seat === seat) w.steps.push(JSON.stringify({ ...cue.step, at: cue.step.at - cue.entry.at })); });
});
const steps = (page: Page) => page.evaluate(() => (window as unknown as { steps: string[] }).steps);

test('放大招先演特寫：規則時間停住、介面收起來，播完才出招', async ({ page, site }) => {
  await open(page, site);
  await page.locator(skill).click();
  await expect.poll(() => starring(page)).toBe(true);
  const at = await rule(page);
  await expect(page.locator('.battle')).toHaveClass(/starring/);
  expect(await page.locator('.battle > .hand:not(.rescue)').evaluate(el => getComputedStyle(el).opacity)).toBe('0');
  const boss = await view(page, ({ battle }) => battle.session.shown.boss);
  // 特寫全長 1.5 秒；還在演的時候，時間和戰況都不動。
  const during = await page.evaluate(() => new Promise<{ time: number; boss: number }[]>(done => {
    const { battle } = window as unknown as Star, seen: { time: number; boss: number }[] = [];
    const look = () => { if (!battle.actors.starring) return done(seen); seen.push({ time: battle.session.battle.time, boss: battle.session.shown.boss }); requestAnimationFrame(look); };
    look();
  }));
  expect(during.length).toBeGreaterThan(3);
  expect(during.every(one => one.time === at && one.boss === boss)).toBe(true);
  await expect(page.locator('.battle')).not.toHaveClass(/starring|deaf/);
  await after(page);
  expect(await view(page, ({ battle }) => battle.session.shown.boss)).toBeLessThan(boss);
});

test('點一下跳過：結果和看完相同；連點不會一開始就點掉，也不會按到底下的按鈕', async ({ page, site }) => {
  await open(page, site);
  await follow(page);
  await page.locator(skill).click();
  await after(page);
  const watched = await steps(page);
  await open(page, site);
  await follow(page);
  const box = (await page.locator(skill).boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height / 2, back = (await page.locator('[data-act=pause]').boundingBox())!;
  // 一口氣按三下：後兩下不會跳過。
  const early = await page.evaluate(async ([x, y]) => {
    const tap = () => { const at = document.elementFromPoint(x!, y!)!, init = { bubbles: true, clientX: x, clientY: y }; at.dispatchEvent(new PointerEvent('pointerdown', init)); at.dispatchEvent(new PointerEvent('pointerup', init)); at.dispatchEvent(new MouseEvent('click', init)); };
    const frame = () => new Promise(requestAnimationFrame);
    tap(); await frame(); tap(); await frame(); tap();
    return (window as unknown as Star).battle.actors.starring;
  }, [x, y] as const);
  expect(early).toBe(true);
  expect((await log(page)).map(({ kind }) => kind)).toEqual(['active']);
  await page.waitForTimeout(450);
  // 剛好點在「暫停」的位置：只跳過，不開選單。
  await page.mouse.click(back.x + back.width / 2, back.y + back.height / 2);
  await expect.poll(() => starring(page)).toBe(false);
  await after(page);
  expect(await steps(page)).toEqual(watched);
  expect(await page.evaluate(() => document.documentElement.dataset.screen)).toBe('battle');
});

test('鍵盤也能跳過，不會同時按到別的', async ({ page, site }, info) => {
  test.skip(info.project.name !== '桌面滑鼠', '鍵盤');
  await open(page, site);
  await page.locator(skill).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => starring(page)).toBe(true);
  await page.waitForTimeout(450);
  await page.keyboard.press('Control');
  expect(await starring(page)).toBe(true);
  // 連按：第一下跳過，後幾下在介面剛回來時不算。
  await page.evaluate(() => { for (const key of ['Enter', 'ArrowRight', 'Enter', ' ']) document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); });
  await expect.poll(() => starring(page)).toBe(false);
  expect(await page.evaluate(() => (window as unknown as { battle: { hand: { picker: { pick: number | null } } } }).battle.hand.picker.pick)).toBeNull();
  await page.keyboard.press('Escape');
  expect((await log(page)).map(({ kind }) => kind)).toEqual(['active']);
  expect(await page.evaluate(() => document.documentElement.dataset.screen)).toBe('battle');
});

test('隊友放大招不演特寫；沒有特寫的角色照原本的方式出招', async ({ page, site }) => {
  await begin(page, site, { seed: 7, seats: { 0: { charge: 20 }, 1: { charge: 20 }, 2: { charge: 20 } } });
  await expect.poll(() => view(page, ({ battle }) => battle.actors.special.ready(0)), { timeout: 60_000 }).toBe(true);
  const seen = await page.evaluate(() => new Promise<{ starred: boolean; cast: boolean }>(done => {
    const { battle: { session, actors } } = window as unknown as Star;
    let starred = false;
    session.on(cue => { if (actors.starring) starred = true; if (cue.kind === 'rest' && cue.entry.act === 'active') done({ starred, cast: true }); });
    setTimeout(() => done({ starred, cast: false }), 25_000);
  }));
  expect(seen).toEqual({ starred: false, cast: true });
});

test('焰華一出手就打中：特寫播完，數字、火柱和揮劍聲才出來；滑鼠沒動不會跳出說明', async ({ page, site }) => {
  await begin(page, site, { seed: 7, seats: { 1: { charge: 20 } }, still: true });
  await page.locator('.mates button').first().click();
  await expect.poll(() => view(page, ({ battle }) => battle.seat)).toBe(1);
  await expect.poll(() => view(page, ({ battle }) => battle.actors.special.ready(1)), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => {
    const w = window as unknown as Star & { heard: { name: string; starring: boolean }[]; audio: { play(name: string, options?: object): void } }, play = w.audio.play.bind(w.audio);
    w.heard = [];
    w.audio.play = (name, options) => { w.heard.push({ name, starring: w.battle.actors.starring }); play(name, options); };
    w.battle.session.resume('test');
  });
  const button = page.locator(skill);
  await expect(button).toHaveAttribute('data-look', 'on');
  await button.click();
  await expect.poll(() => starring(page)).toBe(true);
  const during = await page.evaluate(() => new Promise<number>(done => { let most = 0; const look = () => { if (!(window as unknown as Star).battle.actors.starring) return done(most); most = Math.max(most, document.querySelectorAll('.fx .damage.mine').length); requestAnimationFrame(look); }; look(); }));
  expect(during).toBe(0);
  await expect.poll(() => page.locator('.fx .damage.mine').count()).toBeGreaterThan(0);
  const heard = await page.evaluate(() => (window as unknown as { heard: { name: string; starring: boolean }[] }).heard);
  expect(heard.filter(({ name }) => name === 'skill')).toHaveLength(1);
  expect(heard.some(({ name }) => name === 'slash')).toBe(true);
  expect(heard.filter(({ name, starring }) => name === 'slash' && starring)).toEqual([]);
  await page.waitForTimeout(700);
  await expect(page.locator('.told')).toBeHidden();
});
