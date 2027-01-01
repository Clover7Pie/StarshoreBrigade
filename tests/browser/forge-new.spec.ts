import type { Page, Route } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { startButton, whole } from './player';
import { expectTidy, sampled } from './shell-audit';
import { arrived, expect, stats, test } from './shell-site';

// 只等狀態，不等秒數；雲端用軟體繪圖，時間放寬。
test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26';
type Save = { crab: { owned: boolean; ore: number; core: number }; party: string[]; loadouts: Record<string, { weapon: string }>[] };
type App = { starshore: { nav: { path: string[]; open(id: string): void; backTo(id: string): void }; stage: { standees: Set<unknown> } } };

const rich = { seen: true, wins: 1, ore: 5, core: 2 };
const save = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as Save, key);
const phase = (page: Page, to: string) => expect(page.locator('.forge')).toHaveAttribute('data-phase', to, { timeout: 30_000 });
const mode = (page: Page, to: string) => expect(page.locator('.port')).toHaveAttribute('data-mode', to, { timeout: 20_000 });
const held = async (page: Page, hero: string) => { const data = await save(page); return data.loadouts[data.party.indexOf(hero)]![hero]!.weapon; };
/** 成品畫面的按鈕淡入完、可以按了。 */
const armed = (page: Page) => expect(page.locator('.forge-result')).toHaveAttribute('data-armed', '');
const rail = (page: Page, name: RegExp) => page.getByRole('group', { name: '劍的清單' }).getByRole('button', { name });

/** 場上小人現在用到的圖檔。港口沒換衣服時，多出來的只會是劍。 */
const pictures = (page: Page) => page.evaluate(() => {
  type Node = { material?: { uniforms?: { map?: { value?: { image?: { src?: string } } } } } };
  const found = new Set<string>();
  const { standees } = (window as unknown as { starshore: { stage: { standees: Set<{ live: { scene: { traverse(visit: (node: Node) => void): void } } | null }> } } }).starshore.stage;
  for (const standee of standees) standee.live?.scene.traverse(node => { const src = node.material?.uniforms?.map?.value?.image?.src; if (src) found.add(src); });
  return [...found];
});

/** 帶著一份存檔走到港口。 */
async function toPort(page: Page, site: string, data: object = { crab: rich }, calm = true, inPort = async () => {}) {
  if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); }, [key, whole({ team: 2, maxTeam: 4, ...data })]);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await mode(page, 'idle');
  await inPort();
}
/** 帶著一份存檔走進工坊。 */
async function enter(...args: Parameters<typeof toPort>) {
  await toPort(...args);
  await walkIn(args[0]);
}
const toForge = (page: Page) => page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /工坊/ }).click();
async function walkIn(page: Page) {
  await toForge(page);
  await arrived(page, 'forge');
}
const make = (page: Page) => page.getByRole('button', { name: '打造', exact: true });

for (const [width, height] of [[844, 390], [1280, 720], [667, 375], [568, 320]] as const) test(`工坊在 ${width}×${height}：四種狀態和成品都放得下`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  await enter(page, site, { crab: rich, stone: { seen: true, ore: 1, core: 0 } });
  await expect(page.locator('.forge-rail button')).toHaveCount(11);
  for (const [name, state] of [[/赤潮劍，可打造/, '可打造'], [/玄武劍，差素材/, '差素材'], [/天雷劍，未解鎖/, '未解鎖'], [/星岸旅劍，已擁有/, '已擁有']] as const) {
    await rail(page, name).click();
    await expect(page.locator('.forge-state')).toHaveText(state);
    await expectTidy(page);
    // 面板的內容不能擠出面板
    expect(await page.locator('.forge-info').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  }
  await rail(page, /赤潮劍/).click();
  await make(page).click();
  await phase(page, 'result');
  await armed(page);
  await expectTidy(page);
});

for (const calm of [true, false]) test(`焰華的話從第一格就在她頭旁邊，不擋標題和劍（${calm ? '減少' : '一般'}動態）`, async ({ page, site }) => {
  await toPort(page, site, { crab: rich }, calm);
  // 每一格都量，只閃一下的也抓得到。
  const seen = await sampled(page, '.forge-say', () => toForge(page));
  const title = (await page.locator('.forge-title').boundingBox())!, { width, height } = page.viewportSize()!;
  for (const box of seen) {
    expect(box.top).toBeGreaterThanOrEqual(title.y + title.height - 1);
    expect(box.left).toBeGreaterThan(width * .1); expect(box.right).toBeLessThan(width * .5); expect(box.bottom).toBeLessThan(height * .4);
  }
});

test('打造只扣一次素材，演出中點一下跳過，裝備後港口和戰鬥都是新劍', async ({ page, site }) => {
  let before: string[] = [];
  await enter(page, site, { crab: rich }, false, async () => {
    // 港口的人全部上場後記下用到哪些圖
    await expect(page.locator('.port')).toHaveAttribute('data-crew', 'ready');
    before = await pictures(page);
    expect(before.length).toBeGreaterThan(0);
  });
  await expect(page.locator('.forge-state')).toHaveText('可打造');
  // 同一瞬間連按兩下
  await make(page).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await phase(page, 'forging');
  expect((await save(page)).crab).toMatchObject({ owned: true, ore: 2, core: 1 });
  await page.getByRole('button', { name: '跳過打造演出' }).click();
  await phase(page, 'result');
  await armed(page);
  await expect(page.getByRole('dialog').getByRole('heading', { name: '赤潮劍' })).toBeVisible();
  await page.locator('.forge-result').getByRole('button', { name: /裝備給焰華/ }).click();
  await phase(page, 'idle');
  expect(await held(page, 'homura')).toBe('crab');
  expect((await save(page)).crab).toMatchObject({ ore: 2, core: 1 });
  await expect(page.locator('.forge-info [data-hero=homura]')).toHaveAttribute('aria-pressed', 'true');
  // 換千鳥：走出來拿給你看
  await page.locator('.forge-info [data-hero=chidori]').click();
  await expect(page.locator('.forge')).toHaveClass(/showcasing/);
  expect(await page.evaluate(() => (window as unknown as App).starshore.stage.standees.size)).toBe(2);
  expect(await held(page, 'chidori')).toBe('crab');
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
  await mode(page, 'idle');
  expect(await page.evaluate(() => (window as unknown as App).starshore.nav.path)).toEqual(['title', 'port']);
  // 千鳥和焰華在港口拿的是新劍
  await expect.poll(async () => (await pictures(page)).filter(src => !before.includes(src)).length).toBeGreaterThan(0);
  await page.evaluate(() => (window as unknown as App).starshore.nav.open('battle'));
  await arrived(page, 'battle');
});

test('不跳過的話自己演完，敲三下', async ({ page, site }) => {
  await enter(page, site, { crab: rich }, false);
  await make(page).click();
  await expect(page.locator('.forge')).toHaveAttribute('data-hits', '3', { timeout: 30_000 });
  await phase(page, 'result');
  await armed(page);
  await page.getByRole('button', { name: '先收著' }).click();
  await phase(page, 'idle');
  await expect(rail(page, /赤潮劍/)).toHaveAccessibleName('赤潮劍，已擁有');
  await expect(rail(page, /赤潮劍/)).toBeFocused();
});

test('演出中重新整理：素材扣一次，劍一定拿得到', async ({ page, site }) => {
  await enter(page, site, { crab: rich }, false);
  await make(page).click();
  await phase(page, 'forging');
  await page.reload();
  await arrived(page, 'title');
  await startButton(page).click();
  await mode(page, 'idle');
  await walkIn(page);
  expect((await save(page)).crab).toMatchObject({ owned: true, ore: 2, core: 1 });
  await expect(rail(page, /赤潮劍/)).toHaveAccessibleName('赤潮劍，已擁有');
});

test('返回鍵一層一層退：演出、工坊、港口、標題', async ({ page, site }) => {
  await enter(page, site);
  await make(page).click();
  await phase(page, 'result');
  await armed(page);
  await page.goBack();
  await phase(page, 'idle');
  expect((await save(page)).crab.owned).toBe(true);
  // 瀏覽器的下一頁不能讓返回失靈
  await page.evaluate(() => history.forward());
  await expect.poll(() => page.evaluate(() => (history.state as { forge?: number }).forge ?? null)).toBe(null);
  await page.waitForTimeout(200);
  await page.goBack();
  await arrived(page, 'port');
  await mode(page, 'idle');
  await page.goBack();
  await arrived(page, 'title');
});

test('舊版存檔打好的劍顯示為已擁有，可以換人', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('starshore.hunt.port.25', JSON.stringify({ version: 25, team: 2, maxTeam: 2, party: ['chidori', 'homura', 'yukino', 'yozuki'], lava: { owned: true, wins: 2 }, wear: 'lava' })));
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await mode(page, 'idle');
  await walkIn(page);
  await rail(page, /煉獄劍/).click();
  await expect(page.locator('.forge-state')).toHaveText('已擁有');
  await expect(page.locator('.forge-info [data-hero=chidori]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.forge-info [data-hero=yozuki]').click();
  expect(await held(page, 'yozuki')).toBe('lava');
});

test('素材不足可以直接去打那隻首領；沒解鎖的只說條件', async ({ page, site }) => {
  await enter(page, site, { crab: { seen: true, ore: 1 } });
  await rail(page, /玄武劍/).click();
  await expect(page.locator('.forge-locked')).toHaveText('打倒巨蟹後解鎖');
  await expect(page.locator('.forge-info button')).toHaveCount(0);
  await rail(page, /赤潮劍/).click();
  await expect(page.getByRole('img', { name: '潮甲，已有 1，需要 3' })).toBeVisible();
  await page.getByRole('button', { name: '去討伐巨蟹' }).click();
  // 沒看過的戰前對話先演，和港口的「出發討伐」一樣；打完或離開直接回工坊。
  await arrived(page, 'story');
  await page.getByRole('button', { name: '略過' }).click();
  await expect(page.locator('.story-recap')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();
  await arrived(page, 'battle');
  await page.evaluate(() => history.back());
  await arrived(page, 'forge');
});

test('按了去討伐、對話還在載入：先不能去打造別把，載好就演；離開後工坊照常能用', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  let free = () => {};
  const gate = new Promise<void>(done => { free = done; });
  await page.route('**/*.js', async route => { const response = await route.fetch(); if ((await response.text()).includes('管他的，我先上')) await gate; await route.fulfill({ response }); });
  await enter(page, site, { crab: { seen: true, ore: 1 }, stone: rich });
  await rail(page, /赤潮劍/).click();
  await page.getByRole('button', { name: '去討伐巨蟹' }).click();
  await rail(page, /玄武劍/).click({ timeout: 1500 }).catch(() => {});
  await expect(page.locator('.forge-info h2')).toHaveText('赤潮劍');
  free();
  await arrived(page, 'story');
  await page.evaluate(() => history.back());
  await arrived(page, 'forge');
  await rail(page, /玄武劍/).click();
  await expect(make(page)).toBeEnabled();
});

test('只用鍵盤：選劍、打造、裝備、回港口', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site);
  await rail(page, /赤潮劍/).focus();
  await page.keyboard.press('ArrowRight');
  await expect(rail(page, /玄武劍/)).toBeFocused();
  await expect(rail(page, /玄武劍/)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await make(page).focus();
  await page.keyboard.press('Enter');
  await phase(page, 'result');
  await armed(page);
  await expect(page.getByRole('button', { name: '先收著' })).toBeFocused();
  await page.locator('.forge-result [data-hero=homura]').focus();
  await page.keyboard.press('Enter');
  await phase(page, 'idle');
  expect(await held(page, 'homura')).toBe('crab');
  await page.keyboard.press('Escape');
  await arrived(page, 'port');
});

test('減少動態時不震動、不閃白光', async ({ page, site }) => {
  await enter(page, site);
  await make(page).click();
  await phase(page, 'result');
  await armed(page);
  await expect(page.locator('.forge')).not.toHaveClass(/flashing/);
});

test('進出工坊十次，資源不會越用越多', async ({ page, site }) => {
  await enter(page, site);
  const used = async () => { const { textures, geometries } = await stats(page); return [textures, geometries]; };
  const leave = async () => { await page.getByRole('button', { name: '回港口' }).click(); await arrived(page, 'port'); await mode(page, 'idle'); };
  const frames = () => page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); });
  // 先進出一次：有些圖層要畫過才算進去，之後的數字才穩。
  await leave();
  await walkIn(page);
  await frames();
  const first = await used();
  for (let i = 0; i < 10; i++) { await leave(); await walkIn(page); }
  await frames();
  // 貼圖數要一模一樣。幾何數會差一兩個（眨眼之類的圖層畫過才算），真的沒釋放的話十次至少多十個。
  await expect.poll(async () => (await used())[0]).toBe(first[0]);
  await expect.poll(async () => (await used())[1]).toBeLessThanOrEqual(first[1]! + 3);
});

/** 攔住某個素材的貼圖（照檔案內容認，不靠建置後的檔名）。`first` 決定第一次怎麼辦，之後照常。 */
async function intercept(page: Page, folder: string, first: (route: Route) => Promise<void>) {
  const files = await Promise.all(['full', 'small'].map(size => readFile(`src/assets/${folder}/${size}.webp`)));
  const hits = { count: 0 };
  await page.route('**/*.webp', async route => {
    const response = await route.fetch(), body = await response.body();
    if (files.some(file => file.equals(body)) && !hits.count++) return first(route);
    await route.fulfill({ response });
  });
  return hits;
}

test('成品畫面的按鈕淡入完之前按不動：連點跳過、馬上按 Enter 都不會裝上或收掉', async ({ page, site }) => {
  await enter(page, site, { crab: rich }, false);
  await make(page).click();
  await phase(page, 'forging');
  // 同一瞬間：跳過，接著按到還透明的裝備鈕
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('.forge-skip')!.click();
    document.querySelector<HTMLButtonElement>('.forge-result [data-hero=homura]')!.click();
  });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: '先收著' })).toBeFocused();
  await armed(page);
  await phase(page, 'result');
  expect(await held(page, 'homura')).not.toBe('crab');
  await page.locator('.forge-result [data-hero=homura]').click();
  expect(await held(page, 'homura')).toBe('crab');
});

test('減少動態時成品按鈕也要等一下才收點擊', async ({ page, site }) => {
  await enter(page, site);
  await make(page).click();
  await phase(page, 'forging');
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('.forge-skip')!.click();
    document.querySelector<HTMLButtonElement>('.forge-result [data-hero=homura]')!.click();
  });
  await armed(page);
  await phase(page, 'result');
  expect(await held(page, 'homura')).not.toBe('crab');
});

test('小人沒載到、重試之後，返回和下一頁不會一次退兩層', async ({ page, site }) => {
  await toPort(page, site);
  // 港口的焰華也穿這套：等港口載完才開始攔，壞的才是工坊那一次。
  await expect(page.locator('.port')).toHaveAttribute('data-crew', 'ready');
  const hits = await intercept(page, 'characters/homura-smith', route => route.abort());
  await toForge(page);
  await page.getByRole('button', { name: '再試一次' }).click();
  await arrived(page, 'forge');
  expect(hits.count).toBeGreaterThan(1);
  await make(page).click();
  await phase(page, 'result');
  await page.goBack();
  await phase(page, 'idle');
  await page.evaluate(() => history.forward());
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as unknown as App).starshore.nav.path)).toEqual(['title', 'port', 'forge']);
});

test('焰華換劍的貼圖晚到，不會打斷正在打造的敲擊', async ({ page, site }) => {
  let release = () => {};
  const gate = new Promise<void>(done => { release = done; });
  const hits = await intercept(page, 'swords/forest', async route => { await gate; await route.continue(); });
  await enter(page, site, { crab: rich, forest: { seen: true, wins: 1, owned: true } }, false);
  await rail(page, /翠森劍/).click();
  await page.locator('.forge-info [data-hero=homura]').click();
  await expect.poll(() => hits.count).toBe(1);
  await rail(page, /赤潮劍/).click();
  await make(page).click();
  await phase(page, 'forging');
  release();
  await phase(page, 'result');
  await expect(page.locator('.forge')).toHaveAttribute('data-hits', '3');
});

test('換劍的貼圖載不到：只記警告，畫面照常', async ({ page, site }) => {
  const warnings: string[] = [];
  page.on('console', message => { if (message.type() === 'warning') warnings.push(message.text()); });
  await intercept(page, 'swords/forest', route => route.abort());
  await enter(page, site, { forest: { seen: true, wins: 1, owned: true } });
  await rail(page, /翠森劍/).click();
  await page.locator('.forge-info [data-hero=homura]').click();
  await expect.poll(() => warnings.filter(text => text.includes('劍的貼圖沒載到')).length).toBe(1);
  expect(await held(page, 'homura')).toBe('forest');
  await expect(page.locator('.forge')).toHaveAttribute('data-phase', 'idle');
});

test('在工坊來回換人拿劍，小人不會越積越多', async ({ page, site }) => {
  await enter(page, site, { forest: { seen: true, wins: 1, owned: true } });
  // 兩把劍輪流拿：手上已經是那一把的話不會走出來。
  const round = async () => {
    for (const sword of [/翠森劍/, /星岸旅劍/]) {
      await rail(page, sword).click();
      await page.locator('.forge-info [data-hero=chidori]').click();
      await expect(page.locator('.forge')).toHaveClass(/showcasing/);
      await page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); });
      await page.locator('.forge-info [data-hero=homura]').click();
      await expect(page.locator('.forge')).not.toHaveClass(/showcasing/);
    }
  };
  await round();
  await round();
  const first = await stats(page);
  for (let i = 0; i < 4; i++) await round();
  const last = await stats(page);
  expect(last.textures).toBeLessThanOrEqual(first.textures);
  // 幾何數會差一兩個（眨眼之類的圖層畫過才算）；每次重載一個小人會多十個以上。
  expect(last.geometries).toBeLessThanOrEqual(first.geometries + 3);
});
