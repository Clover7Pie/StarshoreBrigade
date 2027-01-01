import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 只等狀態，不等秒數；雲端用軟體繪圖，時間放寬。
test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26', older = 'starshore.hunt.port.25';
type App = { starshore: { nav: { path: string[]; open(id: string): void } } };
type Saved = { party: string[]; team: number; cpuStyles: string[]; notices: unknown[]; target: string; costumes: { worn: Record<string, string> }; loadouts: Record<string, { weapon: string; passive: string | null }>[] };

const beaten = (ids: string[], wins = 3) => Object.fromEntries(ids.map(id => [id, { seen: true, wins, owned: true }]));
const save = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as Saved, key);
const path = (page: Page) => page.evaluate(() => (window as unknown as App).starshore.nav.path);
const body = (page: Page, seat: number) => page.locator(`[data-body="${seat}"]`);
const spot = (page: Page, seat: number) => page.locator(`[data-spot="${seat}"]`);
const tab = (page: Page, name: string) => page.getByRole('group', { name: '要換什麼' }).getByRole('button', { name }).click();

async function port(page: Page, site: string, data: object = {}, at = key) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text]) => { if (!localStorage.length) localStorage.setItem(key!, text!); }, [at,
    (at === key ? whole : JSON.stringify)({ version: Number(at.slice(-2)), team: 4, maxTeam: 4, party: ['chidori', 'homura', 'yukino', 'yozuki'], ...at === key ? { scene: 'port', story: ['prologue', 'before:crab', 'before:stone', 'join:yukino', 'join:yozuki'] } : {}, ...beaten(['crab', 'stone']), ...data })]);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 30_000 });
}
async function enter(page: Page, site: string, data: object = {}) {
  await port(page, site, data);
  await page.getByRole('button', { name: /^編成/ }).click();
  await arrived(page, 'formation');
  await expect(spot(page, 0)).toContainText('隊長');
}

for (const [width, height] of [[844, 390], [1280, 720], [667, 375], [568, 320]] as const) test(`編成在 ${width}×${height}：每一頁都放得下`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  await enter(page, site, { notices: [] });
  for (const name of ['劍', '被動', '衣服', '風格']) { await tab(page, name); await expectTidy(page, { text: 12 }); }
  await page.getByRole('button', { name: '預設', exact: true }).click();
  await arrived(page, 'presets');
  await page.locator('[data-store="1"]').click();
  await expectTidy(page, { text: 12 });
});

test('點人再點位置就互換，拖過去也一樣，不會出現重複的人', async ({ page, site }) => {
  await enter(page, site);
  await body(page, 0).click();
  await spot(page, 2).getByRole('button', { name: '千鳥和雪乃換位置' }).click();
  await expect(body(page, 2)).toHaveAttribute('aria-label', /千鳥，第 3 位/);
  expect((await save(page)).party).toEqual(['yukino', 'homura', 'chidori', 'yozuki']);
  const box = async (seat: number) => { const at = (await body(page, seat).boundingBox())!; return [at.x + at.width / 2, at.y + at.height / 2] as const; };
  const [x, y] = await box(3), [to, high] = await box(1);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move((x + to) / 2, y, { steps: 4 }); await page.mouse.move(to, high, { steps: 4 }); await page.mouse.up();
  await expect(body(page, 1)).toHaveAttribute('aria-label', /夜月，第 2 位/);
  expect((await save(page)).party).toEqual(['yukino', 'yozuki', 'chidori', 'homura']);
  // 鍵盤也能選人
  await body(page, 1).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.fm-card h2')).toHaveText('千鳥');
});

test('換劍、被動、風格、衣服和人數都馬上記住', async ({ page, site }) => {
  await enter(page, site);
  await body(page, 1).click();
  await page.getByRole('group', { name: '劍', exact: true }).getByRole('button', { name: '赤潮劍' }).click();
  await expect(body(page, 1)).toHaveAttribute('aria-label', /焰華，第 2 位，赤潮劍/);
  // 沒打造的劍只看說明，不會換上
  await page.locator('[data-pick="lava"]').click();
  await expect(page.locator('.fm-told')).toContainText('還沒打造');
  await tab(page, '被動');
  await page.locator('[data-pick="stone"]').click();
  await expect(page.locator('.fm-told')).toContainText('血量上限變成 14');
  await tab(page, '風格');
  await page.getByRole('button', { name: /強攻/ }).click();
  await expect(page.getByRole('button', { name: /強攻/ })).toHaveAttribute('aria-pressed', 'true');
  let now = await save(page);
  expect(now.loadouts[1]!.homura).toMatchObject({ weapon: 'crab', passive: 'stone' });
  expect(now.cpuStyles[1]).toBe('assault');
  await body(page, 0).click();
  await tab(page, '衣服');
  await page.getByRole('button', { name: '夜間信使服' }).click();
  await expect(page.getByRole('button', { name: '夜間信使服' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '2 人出戰' }).click();
  await expect(spot(page, 3)).toContainText('待命');
  now = await save(page);
  expect(now.costumes.worn.chidori).toBe('night');
  expect(now.team).toBe(2);
  await body(page, 3).click();
  await spot(page, 3).getByRole('button', { name: '＋出戰' }).click();
  expect(await save(page)).toMatchObject({ team: 3, party: ['chidori', 'homura', 'yozuki', 'yukino'] });
});

test('五組預設可以命名、儲存、套用，蓋掉前會再問', async ({ page, site }) => {
  await enter(page, site);
  const open = async () => { await page.getByRole('button', { name: '預設', exact: true }).click(); await arrived(page, 'presets'); };
  await open();
  await page.locator('[data-store="1"]').click();
  await page.getByLabel('第 2 組的名稱').fill('打烏龜');
  await page.getByLabel('第 2 組的名稱').press('Enter');
  await expect(page.locator('.presets-said')).toHaveText('改好名字了');
  await page.goBack();
  await arrived(page, 'formation');
  await page.getByRole('button', { name: '2 人出戰' }).click();
  await spot(page, 1).getByRole('button', { name: /換位置/ }).click();
  await open();
  await page.locator('[data-store="1"]').click();
  await expect(page.locator('[data-store="1"]')).toHaveText('確定蓋掉');
  await expect(page.getByLabel('第 2 組的名稱')).toHaveValue('打烏龜');
  await page.locator('[data-apply="1"]').click();
  await arrived(page, 'formation');
  await expect(spot(page, 3)).toContainText('4');
  expect(await save(page)).toMatchObject({ team: 4, party: ['chidori', 'homura', 'yukino', 'yozuki'] });
});

test('從首領頁進來看得到弱點，返回回到地圖，也能直接出發', async ({ page, site }) => {
  await port(page, site);
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /公會/ }).click();
  await arrived(page, 'map');
  await page.locator('.map-node[data-boss=crab]').click();
  const team = page.getByRole('button', { name: '調整隊伍' });
  await team.click();
  await arrived(page, 'formation');
  await expect(page.locator('.fm-foe')).toHaveAttribute('aria-label', '潮甲巨蟹，弱點雷，抗性火');
  await expect(body(page, 0)).toHaveAttribute('aria-label', /千鳥.*屬性有利/);
  await expect(body(page, 1)).toHaveAttribute('aria-label', /焰華.*屬性不利/);
  await page.getByRole('button', { name: '回地圖' }).click();
  await arrived(page, 'map');
  await expect(page.locator('.map-panel h2')).toHaveText('潮甲巨蟹');
  await team.click();
  await arrived(page, 'formation');
  await page.getByRole('button', { name: /出發討伐/ }).click();
  await arrived(page, 'battle');
  expect(await path(page)).toEqual(['title', 'port', 'map', 'formation', 'battle']);
  expect((await save(page)).target).toBe('crab');
});

test('從地圖進來也能一次回到港口；從港口進來只放一顆返回', async ({ page, site }) => {
  // 隊長帶著劍和被動，那一排最擠。
  await port(page, site, { loadouts: [{ chidori: { weapon: 'crab', passive: 'stone' } }] });
  const open = (id: string) => page.evaluate(id => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open(id), id);
  await open('map');
  await arrived(page, 'map');
  await open('formation');
  await arrived(page, 'formation');
  const home = page.getByRole('button', { name: '回港口' });
  await expect(page.getByRole('button', { name: '回地圖' })).toBeVisible();
  // 手機按開始會進全螢幕，那時不能改視窗大小
  await page.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : undefined);
  for (const [width, height] of [[667, 375], [568, 320], [844, 390], [1280, 720]] as const) {
    await page.setViewportSize({ width, height });
    await expectTidy(page, { text: 12 });
    await expect(spot(page, 0).locator('.fm-core')).toBeVisible();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/7-編成-${width}.png` });
    // 按鈕、標題、首領牌和右邊的面板由左到右排開，互不蓋住。最窄的手機沒有標題。
    const row = (await Promise.all([home, page.locator('.fm-title'), page.locator('.fm-foe'), page.locator('.fm-panel')].map(one => one.boundingBox()))).filter(box => box!.width > 2);
    expect(row).toHaveLength(width > 640 ? 4 : 3);
    for (let i = 1; i < row.length; i++) expect(row[i - 1]!.x + row[i - 1]!.width, `${width}：第 ${i} 個`).toBeLessThanOrEqual(row[i]!.x + 6 * Math.max(1, height / 390));
    // 「隊長」排一行；「預設」和「出發討伐」分得開
    const [chief, presets, leave] = (await Promise.all([page.locator('.fm-gear em').first(), page.locator('.fm-presets'), page.locator('.fm-go')].map(one => one.boundingBox()))) as { x: number; width: number; height: number }[];
    expect(chief!.height, `${width}`).toBeLessThan(24 * Math.max(1, height / 390));
    expect(presets!.x + presets!.width + 9, `${width}`).toBeLessThanOrEqual(leave!.x);
  }
  await home.click();
  await arrived(page, 'port');
  expect(await path(page)).toEqual(['title', 'port']);
  await open('formation');
  await arrived(page, 'formation');
  await expect(home).toHaveCount(1);
  await expect(page.getByRole('button', { name: '回地圖' })).toHaveCount(0);
});

test('還沒加入的人是剪影，寫著打贏誰會加入', async ({ page, site }) => {
  await enter(page, site, { team: 2, ...beaten(['stone'], 0) });
  const seat = (await save(page)).party.indexOf('yozuki');
  await expect(spot(page, seat)).toContainText('打贏玄龜');
  await expect(spot(page, seat).getByRole('button')).toHaveCount(0);
  await body(page, seat).click();
  await expect(page.locator('.fm-panel')).toContainText('打贏玄龜就會加入');
  // 還不能選，但按了會說明為什麼
  await page.locator('[data-size="4"]').click({ force: true });
  await expect(page.locator('.fm-toast')).toContainText('打贏玄龜就會加入');
  expect((await save(page)).team).toBe(2);
});

test('舊隊伍有重複的人：港口亮記號，進編成說明換了誰，看過就不再出現', async ({ page, site }) => {
  await port(page, site, { party: ['chidori', 'chidori', 'homura', 'yozuki'] }, older);
  const team = page.getByRole('button', { name: /^編成/ });
  await expect(team).toHaveAttribute('aria-label', '編成，隊伍有調整');
  await team.click();
  await arrived(page, 'changes');
  await expect(page.locator('.changes')).toContainText('第 2 位 千鳥 → 雪乃');
  await expectTidy(page, { text: 12 });
  await page.getByRole('button', { name: '知道了' }).click();
  await arrived(page, 'formation');
  expect((await save(page)).notices).toEqual([]);
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 30_000 });
  await expect(team).toHaveAttribute('aria-label', '編成');
});

test('換了衣服，戰鬥裡的小人和大招特寫都跟著穿', async ({ page, site }) => {
  const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex');
  // 建置會改檔名，用圖檔內容認是哪一套。
  const art = new Map(['characters/chidori-courier', 'characters/chidori-night', 'cutins/chidori', 'cutins/chidori-night']
    .flatMap(id => ['full', 'small'].map(size => [digest(readFileSync(`src/assets/${id}/${size}.webp`)), id] as const)));
  const seen = new Set<string>();
  page.on('response', response => { if (response.url().endsWith('.webp')) void response.body().then(data => { const id = art.get(digest(data)); if (id) seen.add(id); }, () => {}); });
  await page.addInitScript(([key, text]) => localStorage.setItem(key!, text!), [key, whole({ team: 2, maxTeam: 2, scene: 'port', costumes: { owned: { chidori: ['guild', 'night'] }, worn: { chidori: 'night' } } })]);
  // 直接開戰，不經過港口：這裡載的圖都是戰鬥要的。
  await page.goto(`${site}&battle=crab&seed=7`);
  await arrived(page, 'battle');
  await expect.poll(() => [...seen].sort(), { timeout: 30_000 }).toEqual(['characters/chidori-night', 'cutins/chidori-night']);
  if (process.env.SHOT) { await page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 }); await page.screenshot({ path: process.env.SHOT }); }
});

test('預設：存不進去就留在面板說原因；取消蓋掉時不打斷別組改名', async ({ page, site }) => {
  await enter(page, site);
  await page.getByRole('button', { name: '預設', exact: true }).click();
  await arrived(page, 'presets');
  await page.locator('[data-store="1"]').click();
  await page.keyboard.press('Escape');
  await arrived(page, 'formation');
  // 鍵盤換位後，焦點留在原本那一格
  await body(page, 0).click();
  await spot(page, 1).getByRole('button', { name: /換位置/ }).press('Enter');
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-spot="1"], [data-body="1"]'))).toBe(true);
  await page.getByRole('button', { name: '預設', exact: true }).click();
  await arrived(page, 'presets');
  const keep = page.locator('[data-store="0"]'), name = page.getByRole('textbox', { name: '第 2 組的名稱' });
  await keep.click();
  await expect(keep).toHaveText('確定蓋掉');
  await name.fill('打到一');
  await expect(keep).toHaveText('存到這組', { timeout: 10_000 });
  await expect(name).toBeFocused();
  await page.keyboard.type('半');
  await expect(name).toHaveValue('打到一半');
  await name.press('Enter');
  const before = (await save(page)).party;
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('滿了', 'QuotaExceededError'); }; });
  await page.locator('[data-apply="0"]').click();
  await expect(page.locator('.presets-said')).toHaveText(/\S/);
  await expect(page.locator('.presets')).toBeVisible();
  expect((await save(page)).party).toEqual(before);
});
