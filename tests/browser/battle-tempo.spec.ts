import type { Page } from '@playwright/test';
import { type BattleWindow, canPick, pickStill } from './battle-hand';
import { arrived, expect, test } from './shell-site';

// 節奏控制：2 倍速、自動、暫停、續打。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Save { preferences: { speed: number }; pending: string[]; claims: unknown[]; interrupted: { wave: number; snapshot: string; trip: { id: string; paid: number } } | null; crab: { wins: number; ore: number; core: number } }
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null') as Save | null, key);
/** 直接改存檔。改完要重新進場或重新整理才會讀到。 */
const edit = (page: Page, change: string) => page.evaluate(([key, change]) => {
  const save = JSON.parse(localStorage.getItem(key)!);
  new Function('save', change)(save);
  localStorage.setItem(key, JSON.stringify(save));
}, [key, change] as const);

const tool = (page: Page, act: 'auto' | 'speed' | 'pause') => page.locator(`.battle [data-act=${act}]`);
const menu = (page: Page) => page.locator('.pause');
const veil = (page: Page) => page.locator('.autopilot');
const ask = (page: Page) => page.locator('.port-resume');
const read = (page: Page) => page.evaluate(() => {
  const { session } = (window as unknown as BattleWindow).battle, { wave, boss, manualSeats, rows } = session.battle.state();
  return { time: session.battle.time, speed: session.speed, wave, boss, manual: manualSeats, hands: rows.map(row => row.hand.map(card => card.color).join()), health: rows.map(row => row.health) };
});
const board = async (page: Page) => { const { wave, boss, hands, health } = await read(page); return { wave, boss, hands, health }; };

async function open(page: Page, site: string, extra = '', ready: (page: Page) => Promise<unknown> = canPick) {
  await page.goto(`${site}&battle=crab&seed=242${extra}`);
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await ready(page);
}
async function rebuild(page: Page, change?: object) {
  await page.evaluate(async change => {
    const w = window as unknown as BattleWindow;
    if (change) w.battle.rehearse(change);
    await w.starshore.rebuild();
  }, change);
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
}
/** 打贏過，自動戰鬥才會開放。 */
async function unlocked(page: Page, site: string, change?: object) {
  await open(page, site, '&save');
  await edit(page, 'save.crab.wins = 1');
  await rebuild(page, change);
}
/** 交給電腦打（不是自動戰鬥），用來快速打到某個局面。 */
const delegate = (page: Page) => page.evaluate(() => {
  const { session } = (window as unknown as BattleWindow).battle;
  session.command({ kind: 'delegate', seat: 0 });
  session.speed = 2;
  setInterval(() => { if (session.battle.nextIn === null && session.battle.refusal({ kind: 'keep-aid' }) === null) session.command({ kind: 'keep-aid' }); }, 200);
});
/** 打出隨便一對，讓招正在播。 */
const pairUp = (page: Page) => page.evaluate(() => {
  const { session } = (window as unknown as BattleWindow).battle;
  for (let i = 0; i < 12; i++) { const [partner] = session.battle.previewPartners(0, i); if (partner) return session.command({ kind: 'pair', seat: 0, indices: [i, partner.index] }); }
  return false;
});
async function toPort(page: Page, site: string) {
  await page.goto(site);
  await arrived(page, 'title');
  await page.evaluate(() => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open('port'));
}

test('×2 一按生效並記住，和設定面板是同一個值', async ({ page, site }) => {
  await open(page, site);
  await expect(tool(page, 'speed')).toHaveAttribute('aria-pressed', 'false');
  expect((await read(page)).speed).toBe(1);
  await tool(page, 'speed').click();
  await expect(tool(page, 'speed')).toHaveAttribute('aria-pressed', 'true');
  expect((await read(page)).speed).toBe(2);
  expect((await saved(page))!.preferences.speed).toBe(2);
  await open(page, site);
  await expect(tool(page, 'speed')).toHaveAttribute('aria-pressed', 'true');
  expect((await read(page)).speed).toBe(2);
  // 從暫停選單進設定改回 1 倍，回到戰鬥就生效。
  await tool(page, 'pause').click();
  await menu(page).getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '戰鬥' }).click();
  await page.getByRole('group', { name: '戰鬥速度' }).getByRole('button', { name: '1 倍' }).click();
  await page.keyboard.press('Escape');
  await arrived(page, 'pause');
  await page.keyboard.press('Escape');
  await arrived(page, 'battle');
  await expect(tool(page, 'speed')).toHaveAttribute('aria-pressed', 'false');
  expect((await read(page)).speed).toBe(1);
});

test('按鈕都按得到，和首領資訊互不重疊', async ({ page, site, isMobile }) => {
  await open(page, site);
  for (const size of isMobile ? [[844, 390], [667, 375], [568, 320]] : [[1280, 720]]) {
    await page.setViewportSize({ width: size[0]!, height: size[1]! });
    await page.waitForTimeout(600);
    const boxes = await page.evaluate(() => ['[data-act=auto]', '[data-act=speed]', '[data-act=pause]', '[data-act=hint]', '.foe-deck', '.foe-next', '.foe-bar'].map(name => {
      const { x, y, width, height } = document.querySelector('.battle ' + name)!.getBoundingClientRect();
      return { name, x, y, width, height };
    }));
    for (const one of boxes.slice(0, 4)) { expect(one.width, one.name).toBeGreaterThanOrEqual(44); expect(one.height, one.name).toBeGreaterThanOrEqual(44); }
    for (const [i, a] of boxes.entries()) {
      expect(a.x + a.width, `${size} ${a.name} 超出畫面`).toBeLessThanOrEqual(size[0]!);
      for (const b of boxes.slice(i + 1)) expect(a.x < b.x + b.width - .5 && b.x < a.x + a.width - .5 && a.y < b.y + b.height - .5 && b.y < a.y + a.height - .5, `${size} ${a.name} 壓到 ${b.name}`).toBe(false);
    }
  }
});

test('沒打贏過不能自動：按鈕鎖住，按了只說明', async ({ page, site }) => {
  await open(page, site, '&save');
  await expect(tool(page, 'auto')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.battle.deaf')).toHaveCount(0);
  await tool(page, 'auto').click({ force: true });
  await expect(page.locator('.battle .toast')).toHaveText('打贏一次之後才能自動');
  await expect(veil(page)).toBeHidden();
  expect((await read(page)).manual).toEqual([0]);
});

test('自動戰鬥：電腦接手、自己按下一波，點手牌就收回', async ({ page, site }) => {
  await unlocked(page, site);
  await tool(page, 'speed').click();
  await tool(page, 'auto').click();
  await expect(tool(page, 'auto')).toHaveAttribute('aria-pressed', 'true');
  await expect(veil(page)).toContainText('自動戰鬥中，點一下收回');
  expect((await read(page)).manual).toEqual([]);
  // 續打資料仍然記著玩家那一席，自動不存檔。
  await page.waitForFunction(() => (window as unknown as BattleWindow).battle.session.shown.wave >= 2, null, { timeout: 120_000 });
  const stored = await page.evaluate(key => (JSON.parse(JSON.parse(localStorage.getItem(key)!).interrupted.snapshot).data.setup.seats as { cpu: boolean }[]).map(seat => seat.cpu), key);
  expect(stored).toEqual([false, true, true, true]);
  await veil(page).click();
  await expect(veil(page)).toBeHidden();
  await expect(tool(page, 'auto')).toHaveAttribute('aria-pressed', 'false');
  expect((await read(page)).manual).toEqual([0]);
  await canPick(page);
  // 再按一次自動鈕也收得回來。
  await tool(page, 'auto').click();
  await tool(page, 'auto').click();
  expect((await read(page)).manual).toEqual([0]);
});

test('自動戰鬥有人倒下就停下看結算，重試後回到手動', async ({ page, site }) => {
  await unlocked(page, site, { seats: { 0: { health: 1, ward: false }, 1: { health: 1, ward: false }, 2: { health: 1, ward: false }, 3: { health: 1, ward: false } } });
  await tool(page, 'speed').click();
  await tool(page, 'auto').click();
  await expect(page.locator('.results.lose[data-armed]')).toBeVisible({ timeout: 90_000 });
  await expect(veil(page)).toBeHidden();
  await page.getByRole('button', { name: '重試這波' }).click();
  await canPick(page);
  await expect(tool(page, 'auto')).toHaveAttribute('aria-pressed', 'false');
  expect((await read(page)).manual).toEqual([0]);
});

test('暫停：規則時間不動，繼續後從原處走；Esc 先收選的牌，上一頁關掉選單', async ({ page, site }) => {
  await open(page, site);
  await pairUp(page);
  await tool(page, 'pause').click();
  await expect(menu(page)).toBeVisible();
  const still = await read(page);
  await page.waitForTimeout(1500);
  expect(await read(page)).toEqual(still);
  await menu(page).getByRole('button', { name: '繼續' }).click();
  await arrived(page, 'battle');
  await expect.poll(async () => (await read(page)).time).toBeGreaterThan(still.time);
  await canPick(page);
  // 有選牌時 Esc 只收掉選的牌。
  await page.locator('.hand .hc').first().focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByRole('button', { name: '繼續' })).toBeFocused();
  await page.goBack();
  await arrived(page, 'battle');
  await expect(menu(page)).toHaveCount(0);
  const at = (await read(page)).time;
  await tool(page, 'pause').focus();
  await page.keyboard.press('Enter');
  await arrived(page, 'pause');
  await page.keyboard.press('Enter');
  await arrived(page, 'battle');
  await expect(tool(page, 'pause')).toBeFocused();
  expect((await read(page)).time).toBeGreaterThanOrEqual(at);
});

test('重試這波要確認；招播到一半也能回到波初', async ({ page, site }) => {
  await open(page, site, '', pickStill);
  const begun = await board(page);
  await page.evaluate(() => (window as unknown as BattleWindow).battle.session.resume('test'));
  await pairUp(page);
  await tool(page, 'pause').click();
  await menu(page).getByRole('button', { name: '重試這波' }).click();
  await expect(menu(page).getByRole('alertdialog')).toContainText('回到這一波開頭');
  await page.keyboard.press('Escape');
  await expect(menu(page).getByRole('button', { name: '繼續' })).toBeVisible();
  await menu(page).getByRole('button', { name: '重試這波' }).click();
  await menu(page).getByRole('button', { name: '重試', exact: true }).click();
  await arrived(page, 'battle');
  await pickStill(page);
  expect(await board(page)).toEqual(begun);
});

test('離開要確認、說明素材保留；確認離開後不再問續打', async ({ page, site }) => {
  await open(page, site, '&save');
  await edit(page, 'save.crab.ore = 4');
  await tool(page, 'pause').click();
  await menu(page).getByRole('button', { name: '離開戰鬥' }).click();
  await expect(menu(page).getByRole('alertdialog')).toContainText('拿到的素材會保留');
  await menu(page).getByRole('button', { name: '繼續戰鬥' }).click();
  await arrived(page, 'battle');
  expect((await saved(page))!.interrupted).not.toBeNull();
  await tool(page, 'pause').click();
  await menu(page).getByRole('button', { name: '離開戰鬥' }).click();
  await menu(page).getByRole('button', { name: '離開', exact: true }).click();
  await arrived(page, 'port');
  const after = (await saved(page))!;
  expect(after.interrupted).toBeNull();
  expect(after.crab.ore).toBe(4);
  await page.waitForTimeout(800);
  await expect(ask(page)).toHaveCount(0);
});

test('打到一半關掉頁面：港口問要不要繼續，從那一波開頭接著打，打贏只領一次', async ({ page, site }) => {
  await open(page, site, '&save');
  // 第一波打過換階門檻，先領到一份素材，再停在第二波。
  await rebuild(page, { boss: 660 });
  await delegate(page);
  await page.waitForFunction(() => document.querySelector('.next-go'), null, { timeout: 90_000 });
  const ore = (await saved(page))!.crab.ore;
  expect(ore).toBeGreaterThan(0);
  await page.locator('.next-go').click();
  await expect.poll(async () => (await saved(page))!.interrupted?.wave).toBe(2);
  const begun = await board(page), trip = (await saved(page))!.interrupted!.trip.id;
  await toPort(page, site);
  await expect(ask(page)).toContainText('上次的討伐打到第 2 波', { timeout: 30_000 });
  await expect(ask(page).getByRole('button', { name: '繼續討伐' })).toBeFocused();
  await ask(page).getByRole('button', { name: '繼續討伐' }).click();
  await arrived(page, 'battle');
  await canPick(page);
  expect(await board(page)).toEqual(begun);
  expect((await read(page)).manual).toEqual([0]);
  expect((await saved(page))!.interrupted!.trip.id).toBe(trip);
  expect((await saved(page))!.crab.ore).toBe(ore);
  await rebuild(page, { boss: 12 });
  await delegate(page);
  await expect(page.locator('.results.win[data-armed]')).toBeVisible({ timeout: 90_000 });
  const done = (await saved(page))!;
  // 整場最多三份素材一顆核心：之前領的那份沒有再給一次。
  expect(done.crab).toMatchObject({ wins: 1, core: 1, ore: 3 });
  expect(done.claims).toHaveLength(1);
  expect(done.interrupted).toBeNull();
});

test('不打了就清掉；壞掉的紀錄說一聲，不當掉', async ({ page, site }) => {
  await open(page, site, '&save');
  await toPort(page, site);
  await ask(page).getByRole('button', { name: '不打了' }).click();
  await expect(ask(page)).toHaveCount(0);
  expect((await saved(page))!.interrupted).toBeNull();
  await open(page, site, '&save');
  await edit(page, `save.interrupted.snapshot = '{"check":"0","data":{}}'`);
  await toPort(page, site);
  await ask(page).getByRole('button', { name: '繼續討伐' }).click();
  await expect(ask(page)).toContainText('拿到的素材都還在');
  expect((await saved(page))!.interrupted).toBeNull();
  await ask(page).getByRole('button', { name: '知道了' }).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /出發討伐/ })).toBeEnabled();
});

test('還有劇情沒播完時先播劇情，回到港口再問續打', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await open(page, site, '&save');
  await edit(page, `save.pending = ['after:crab']`);
  await page.evaluate(() => localStorage.setItem('starshore.hunt.results.replay', '1'));
  await toPort(page, site);
  await arrived(page, 'story');
  await expect(ask(page)).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { starshore: { nav: { back(): void } } }).starshore.nav.back());
  await arrived(page, 'port');
  await expect(ask(page)).toBeVisible({ timeout: 30_000 });
});

const forward = (page: Page) => page.evaluate(() => history.forward());
const back = (page: Page) => page.evaluate(() => (window as unknown as { starshore: { nav: { back(): void } } }).starshore.nav.back());
const stack = (page: Page) => page.evaluate(() => (window as unknown as { starshore: { nav: { path: string[] } } }).starshore.nav.path);

test('打到一半按上一頁再按下一頁：接著同一場打；已經放棄的回港口', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await open(page, site, '&save');
  await rebuild(page, { boss: 660 });
  await delegate(page);
  await page.locator('.next-go').click({ timeout: 90_000 });
  await expect.poll(async () => (await saved(page))!.interrupted?.wave).toBe(2);
  const begun = await board(page), { trip } = (await saved(page))!.interrupted!;
  await back(page);
  await arrived(page, 'title');
  await forward(page);
  await arrived(page, 'battle');
  await canPick(page);
  expect(await board(page)).toEqual(begun);
  expect((await saved(page))!.interrupted).toMatchObject({ wave: 2, trip: { id: trip.id, paid: trip.paid } });
  // 放棄之後，下一頁不能又開一場。
  await back(page);
  await arrived(page, 'title');
  await edit(page, 'save.interrupted = null');
  await forward(page);
  await arrived(page, 'port');
  expect(await stack(page)).toEqual(['title', 'port']);
  expect((await saved(page))!.interrupted).toBeNull();
});

test('倒下的結算上按 Esc 離開，和按「回港口」一樣算打完', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await unlocked(page, site, { seats: { 0: { health: 1, ward: false }, 1: { health: 1, ward: false }, 2: { health: 1, ward: false }, 3: { health: 1, ward: false } } });
  await tool(page, 'speed').click();
  await tool(page, 'auto').click();
  await expect(page.locator('.results.lose[data-armed]')).toBeVisible({ timeout: 90_000 });
  expect((await saved(page))!.interrupted).not.toBeNull();
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
  expect((await saved(page))!.interrupted).toBeNull();
});

test('最窄的手機上，扣血的數字和自動中的手牌都看得清楚', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只有窄畫面會擠');
  await page.setViewportSize({ width: 568, height: 320 });
  await open(page, site);
  const [life, turns, guard] = await page.evaluate(() => ['.life', '.turns', '.guard'].map(name => { const { left, right } = document.querySelector('.battle .rail ' + name)!.getBoundingClientRect(); return { left, right }; }));
  expect(guard!.right).toBeLessThanOrEqual(life!.left + 6);
  expect(life!.right).toBeLessThanOrEqual(turns!.left + 1);
});
