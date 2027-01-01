import type { Page } from '@playwright/test';
import { patient } from './drawing';
import { whole } from './player';
import { arrived, expect, test } from './puppet-site';

// 選到有標記的牌：第一次夥伴說這張會怎樣，之後只有短標籤，都不擋操作；巨蟹第四階提醒潮牌。
test.describe.configure({ timeout: 180_000 });
interface Play {
  battle: {
    seat: number; rehearse(change: object): void;
    session: { shown: { rows: { hand: { id: number; color: number; mark?: { icon: string } | null }[] }[] }; command(c: object): boolean; hold(who: string): void };
    actors: { foe: { where(part: string): readonly [number, number, number] } };
    book: { partners(first: number): readonly number[] }; hand: { picker: { clear(): void }; layout: { rows: number } };
  };
  starshore: { rebuild(): Promise<unknown>; stage: { canvas: HTMLCanvasElement; screen(x: number, y: number, z: number): readonly [number, number] } };
}
const view = <T, A = undefined>(page: Page, run: (window: Play, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
/** known 是之前說過的話。 */
async function fight(page: Page, site: string, boss: string, known: string[], change?: object, query = '&seed=7') {
  await page.addInitScript(save => { if (!localStorage.getItem('starshore.hunt.port.26')) localStorage.setItem('starshore.hunt.port.26', save); }, whole({ team: 4, maxTeam: 4, scene: 'port', story: ['prologue'], hints: known }));
  await page.goto(`${site.replace('&puppet=chidori', '')}&battle=${boss}${query}`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await page.waitForSelector('.battle[data-state=pick]:not(.deaf)', { timeout: 60_000 });
}
/** 有標記、也配得到的一張，和它的對象；另一張沒有標記的。 */
const cards = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { hand } = session.shown.rows[seat]!, at = hand.findIndex(({ mark }, i) => mark && book.partners(i).length > 0);
  return { bomb: hand[at]!.id, mate: hand[book.partners(at)[0]!]!.id, plain: hand.find(({ mark }) => !mark)!.id, count: hand.length };
});
const card = (page: Page, id: number) => page.locator(`.hand:not(.rescue) .hc[data-id="${id}"]`);

test('第一次選到炸彈牌：夥伴說一句，說著的時候照樣能配；之後只有短標籤，換牌就收掉', async ({ page, site }) => {
  await fight(page, site, 'lava', ['boss:lava:bomb']);
  const words = page.locator('.whisper .note'), tag = page.locator('.note.touch'), { bomb, mate, plain, count } = await cards(page);
  await expect(tag).toBeHidden();
  await card(page, bomb).click();
  await expect(words).toBeVisible({ timeout: 10_000 }); await expect(words).toContainText('炸彈');
  await expect(tag).toBeHidden();
  // 看夠久就算說過；放下再選，夥伴不再說，只有短標籤
  await page.waitForTimeout(patient(2500));
  await view(page, w => w.battle.hand.picker.clear());
  await expect(page.locator('.whisper')).toBeHidden({ timeout: 10_000 });
  await card(page, bomb).click();
  await expect(tag).toBeVisible(); await expect(tag).toHaveText('配掉就不會爆'); await expect(page.locator('.whisper')).toBeHidden();
  const at = (await tag.boundingBox())!, rail = (await page.locator('.rail').boundingBox())!;
  expect(at.x).toBeGreaterThanOrEqual(0); expect(at.y + at.height).toBeLessThanOrEqual(rail.y);
  // 沒有標記的牌不寫
  await view(page, w => w.battle.hand.picker.clear());
  await expect(tag).toBeHidden();
  await card(page, plain).click(); await expect(tag).toBeHidden();
  await view(page, w => w.battle.hand.picker.clear());
  // 標籤亮著時照樣配得掉
  await card(page, bomb).click(); await expect(tag).toBeVisible(); await card(page, mate).click();
  await expect.poll(() => view(page, w => w.battle.session.shown.rows[w.battle.seat]!.hand.length), { timeout: 30_000 }).toBeLessThan(count);
  await expect(tag).toBeHidden();
});

test('等玩家選追擊或繼續時第一次選到炸彈牌：說明停著讓人看完，也記成看過；放下牌換回提問', async ({ page, site }) => {
  // 種子 46：第一對就守得住，手上還留著配得到的炸彈牌
  await fight(page, site, 'lava', ['boss:lava:bomb'], undefined, '&seed=46&follow=ask');
  const whisper = page.locator('.whisper'), ask = page.locator('.ask');
  await expect.poll(() => view(page, w => w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: [5, 10] })), { timeout: 30_000 }).toBe(true);
  await expect(ask).toContainText('追擊：補一刀就收招', { timeout: 30_000 });
  await view(page, w => w.battle.session.hold('test'));
  const { bomb } = await cards(page);
  // 夥伴的話出現、收掉、換成別句各記一筆
  await page.evaluate(() => { const el = document.querySelector<HTMLElement>('.whisper')!, log: string[] = (window as unknown as { said: string[] }).said = []; new MutationObserver(() => { const now = el.hidden ? '' : el.querySelector('.note')!.textContent!; if (log.at(-1) !== now) log.push(now); }).observe(el, { attributes: true, childList: true, subtree: true }); });
  await card(page, bomb).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { said: string[] }).said.length), { timeout: 10_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(2000);
  // 從頭到尾就是這一句，沒有閃掉，也沒有換成別句
  const said = await page.evaluate(() => (window as unknown as { said: string[] }).said); expect(said).toHaveLength(1); expect(said[0]).toMatch(/^配掉(這張|它)/);
  await expect(ask).toBeHidden();
  await expect(whisper).toBeVisible();
  await view(page, w => w.battle.hand.picker.clear());
  await expect(whisper).toBeHidden(); await expect(ask).toContainText('追擊：補一刀就收招');
  // 記成看過：再選一次只有短標籤
  await card(page, bomb).click();
  await expect(page.locator('.note.touch')).toHaveText('配掉就不會爆'); await expect(page.locator('.note.touch')).toBeVisible(); await expect(whisper).toBeHidden();
});

test('巨蟹第四階：夥伴提醒潮牌', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '和視窗大小無關，手機放得下就好');
  await fight(page, site, 'crab', [], { boss: 100 });
  const words = page.locator('.whisper .note');
  await expect(words).toContainText('潮牌', { timeout: 40_000 });
  const { left, right } = await words.evaluate(el => { const { left, right } = el.getBoundingClientRect(); return { left, right }; });
  expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(page.viewportSize()!.width);
});

/** 打到「這波打倒就跳過第四階」出現，然後停住。 */
async function toSkip(page: Page, site: string, boss: string) {
  await fight(page, site, boss, [], { rival: 20 });
  // 血量停在第三階的最後一格：這波打倒就跳過第四階
  const gate = await page.evaluate(() => Math.round(parseFloat(document.querySelectorAll<HTMLElement>('.gate')[2]!.style.getPropertyValue('--at')) * Number(document.querySelector('.foe-bar')!.ariaValueMax)));
  await fight(page, site, boss, [], { boss: gate + 1, rival: 20 });
  await expect.poll(() => view(page, w => {
    if (document.querySelector('.banner[data-kind=skip]')) return true;
    const { book, session, seat } = w.battle, { hand } = session.shown.rows[seat]!;
    for (let i = 0; i < hand.length; i++) { const j = book.partners(i)[0]; if (j !== undefined && session.command({ kind: 'pair', seat, indices: [i, j] })) break; }
    return false;
  }), { timeout: 60_000, intervals: [300] }).toBe(true);
  await view(page, w => w.battle.session.hold('test')); await page.waitForTimeout(1500);
}
/** 哪些東西互相蓋到、哪些蓋住首領的臉。 */
const layout = (page: Page) => view(page, w => {
  const see = (css: string) => [...document.querySelectorAll(css)].filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => ({ css, box: el.getBoundingClientRect() }));
  const all = ['.banner', '.foe-next', '.tools.aux', '.foe-deck', '.whisper', '.acts .medal', '.mate-card'].flatMap(see), clash: string[] = [];
  all.forEach((a, i) => { for (const b of all.slice(i + 1)) if (a.css !== b.css && a.box.left < b.box.right - 1 && a.box.right > b.box.left + 1 && a.box.top < b.box.bottom - 1 && a.box.bottom > b.box.top + 1) clash.push(`${a.css} 蓋到 ${b.css}`); });
  const { stage } = w.starshore, area = stage.canvas.getBoundingClientRect(), [u, v] = stage.screen(...w.battle.actors.foe.where('face')), x = area.left + u * area.width, y = area.top + v * area.height;
  return { clash, face: all.filter(({ box }) => x > box.left && x < box.right && y > box.top && y < box.bottom).map(({ css }) => css), name: document.querySelector('.foe-next .move-name')!.checkVisibility() };
});

for (const [width, height, boss] of [[667, 375, 'stone'], [667, 375, 'forest'], [844, 390, 'crab'], [844, 390, 'forest'], [932, 430, 'sand']] as const) test(`${width}×${height} ${boss}：「跳過第四階」「下一招」提示鈕和隊友牌互不相蓋，首領的臉露得出來`, async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.setViewportSize({ width, height });
  await toSkip(page, site, boss);
  expect(await layout(page)).toEqual({ clash: [], face: [], name: true });
});

test('568×320 三排牌：夥伴的話折成兩行，不碰到「下一招」；「跳過第四階」在的時候先不說', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.setViewportSize({ width: 568, height: 320 });
  const whisper = page.locator('.whisper'), rows = () => view(page, w => w.battle.hand.layout.rows), talking = async () => (await layout(page)).clash.filter(text => text.includes('.whisper'));
  await fight(page, site, 'frost', [], { boss: 100 });
  expect(await rows()).toBe(3);
  await expect(whisper).toBeVisible({ timeout: 20_000 }); await view(page, w => w.battle.session.hold('test'));
  expect(await talking()).toEqual([]);
  const note = (await whisper.locator('.note').boundingBox())!, rail = (await page.locator('.rail').boundingBox())!;
  expect(note.y + note.height).toBeLessThanOrEqual(rail.y);
  // 每一行的字都在框裡：行數乘行高放得下，左右不超出（字型自帶的上下留白不算）
  const lines = await whisper.locator('.note').evaluate(el => {
    const range = document.createRange(); range.selectNodeContents(el);
    const box = el.getBoundingClientRect(), rects = [...range.getClientRects()].filter(r => r.width > 1);
    return { tall: new Set(rects.map(r => Math.round(r.top))).size * parseFloat(getComputedStyle(el).lineHeight) <= el.clientHeight, wide: rects.every(r => r.left >= box.left && r.right <= box.right), some: rects.length > 0 };
  });
  expect(lines).toEqual({ tall: true, wide: true, some: true });
  // 第三階快打倒時一樣是三排，橫條寫著「跳過第四階」
  await toSkip(page, site, 'frost');
  expect(await rows()).toBe(3);
  await page.waitForTimeout(3000);
  await expect(page.locator('.banner[data-kind=skip]')).toBeVisible(); await expect(whisper).toBeHidden();
});
