import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 蒼岩玄龜：岩甲的說明和標記、一片一片破、下一波長回來、岩牌、四招，以及戰前戰後的對話接到夜月加入。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface State { phase: string; wave: number; attack: { form: number }; rows: { pairs: number; hand: { color: number }[] }[] }
interface Stone {
  battle: { seat: number; session: { battle: { state(): State }; command(c: object): boolean }; book: { best(): readonly [number, number] | null | undefined }; actors: { bared: Set<string> }; rehearse(change: object): void };
  boss: { boss: { player: { action: string; length: number }; plates(off: Set<string>, now?: boolean): void; root: { children: { geometry: { attributes: { cover: { array: Float32Array } } } }[] } }; heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void };
  starshore: { stage: { current: string | null }; rebuild(): Promise<{ textures: number; geometries: number }> };
}
const view = <T, A = undefined>(page: Page, run: (window: Stone, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.STONE_SHOTS) await page.screenshot({ path: `${process.env.STONE_SHOTS}/${page.viewportSize()!.width}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
async function fight(page: Page, site: string, change?: object) {
  await page.goto(`${plain(site)}&battle=stone&seed=7`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
}
const pair = (page: Page) => view(page, w => { const best = w.battle.book.best(); return !!best && w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: best }); });
/** 配完兩對，收招，換下一波。用手指點：滑鼠停在按鈕上會跳出說明，夥伴就等它收掉才說話。 */
async function finish(page: Page) {
  for (const left of [1, 0]) {
    await canPick(page);
    await expect.poll(() => pair(page), { timeout: 30_000 }).toBe(true);
    await expect.poll(() => view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.pairs)).toBe(left);
  }
  await page.getByRole('button', { name: /^收招/ }).tap({ timeout: 40_000 });
  await page.getByRole('button', { name: /下一波/ }).tap({ timeout: 60_000 });
  await expect.poll(() => view(page, w => { const { wave, phase } = w.battle.session.battle.state(); return `${wave} ${phase}`; }), { timeout: 60_000 }).toBe('2 play');
}

test('開打前就看得到岩甲怎麼算：說明、每個人破了沒、兩對各差多少；配掉第一對，自己那片掉下來', async ({ page, site }) => {
  await fight(page, site);
  await expect.poll(() => view(page, w => w.starshore.stage.current)).toBe('stone');
  const words = page.locator('.whisper .note');
  await expect(words).toBeVisible({ timeout: 20_000 });
  await expect(words).toContainText('岩甲');
  const tags = page.locator('.told-pairs .omen');
  await expect(tags).toHaveText(['−10%', '＋10%']);
  await expect(page.locator('.battle')).toContainText('第一對先破岩甲');
  // 手機上也讀得清楚：字夠大、互相不壓到、沒有跑出畫面
  const boxes = await page.locator('.told-pairs .omen, .whisper .note').evaluateAll(list => list.map(el => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom, size: parseFloat(getComputedStyle(el).fontSize) * el.getBoundingClientRect().height / (el as HTMLElement).offsetHeight }; }));
  for (const { size, left, right, top, bottom } of boxes) { expect(size).toBeGreaterThanOrEqual(12); expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(page.viewportSize()!.width); expect(top).toBeGreaterThanOrEqual(0); expect(bottom).toBeLessThanOrEqual(page.viewportSize()!.height); }
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => expect(a.right <= b.left + .5 || b.right <= a.left + .5 || a.bottom <= b.top + .5 || b.bottom <= a.top + .5).toBe(true)));
  await shot(page, '岩甲說明');
  expect(await view(page, w => [...w.battle.actors.bared].includes('slab-1'))).toBe(false);
  await expect.poll(() => pair(page), { timeout: 30_000 }).toBe(true);
  await expect.poll(() => view(page, w => [...w.battle.actors.bared].includes('slab-1')), { timeout: 30_000 }).toBe(true);
  await expect(page.locator('.battle')).toContainText('破甲了！下一刀 ＋10%');
  await expect(page.locator('.told-pairs > i').first()).toHaveClass(/used/);
  await shot(page, '破了自己那片');
});

test('最小的手機：岩甲進度不蓋住下一招的名字，代價的數字不被連擊格蓋掉', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site);
  const box = async (name: string) => (await page.locator(name).boundingBox())!;
  const apart = async () => {
    const banner = await box('.banner'), move = await box('.foe-next .big'), life = await box('.rail .life'), pairs = await box('.told-pairs');
    expect(banner.x + banner.width).toBeLessThanOrEqual(move.x);
    expect(life.x + life.width).toBeLessThanOrEqual(pairs.x);
  };
  await apart();
  await expect.poll(() => pair(page), { timeout: 30_000 }).toBe(true);
  await expect.poll(() => view(page, w => w.battle.actors.bared.size), { timeout: 30_000 }).toBe(4);
  await apart();
  // 隊友打出連擊時「下一招」會多出「追加」；名字最長的第四階也要放得下，不靠剛好遇到
  await page.locator('.foe-next').evaluate(el => { el.querySelector('b')!.textContent = '不動神山'; const size = el.querySelector('.deal-size')!; if (!size.querySelector('.more')) size.append(Object.assign(document.createElement('span'), { className: 'more', innerHTML: '<svg class="ic"></svg>追加' })); });
  await apart();
});

test('換波岩甲全部長回來；第四形態混進岩牌，牌面和說明都換成岩牌', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '和視窗大小無關，手機放得下就好');
  await fight(page, site, { boss: 250 });
  await finish(page);
  await expect.poll(() => view(page, w => w.battle.actors.bared.size), { timeout: 30_000 }).toBe(0);
  expect(await view(page, w => w.battle.session.battle.state().attack.form)).toBe(3);
  expect(await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.some(({ color }) => color === 4))).toBe(true);
  await expect(page.locator('.whisper .note')).toContainText('岩牌', { timeout: 40_000 });
  await expect(page.locator('.told-pairs .omen')).toHaveText(['−40%', '＋40%']);
  await expect(page.getByRole('button', { name: /^岩牌/ }).first()).toBeAttached();
  await shot(page, '岩牌說明');
});

test('四招、換階、破甲、平靜都演得完，每招只打中一次；四片岩甲各自拿掉', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=stone') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('stone');
  for (const act of ['ram', 'rampart', 'quake', 'mountain']) {
    const hits = await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; w.boss.seek(length); return w.boss.heard.filter(([who, moment]) => who === act && moment === 'hit').length; }, act);
    expect(hits, act).toBe(1);
  }
  for (const act of ['enter', 'hurt', 'broken', 'evolve-2', 'evolve-3', 'evolve-4', 'defeat', 'calm', 'idle']) await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; for (let i = 0; i <= 8; i++) w.boss.seek(length * i / 8); }, act);
  const shown = (off: string[]) => view(page, (w, off) => { w.boss.boss.plates(new Set(off), true); return [...w.boss.boss.root.children[0]!.geometry.attributes.cover.array].filter(k => k > 0).length; }, off);
  const whole = await shown([]), one = await shown(['slab-1']), all = await shown(['slab-1', 'slab-2', 'slab-3', 'slab-4']);
  expect(one).not.toBe(whole); expect(all).not.toBe(one);
  expect(await shown([])).toBe(whole);
  // 收掉再打開，貼圖不會越積越多
  const left = () => view(page, async w => { const { textures, geometries } = await w.starshore.rebuild(); return { textures, geometries }; }), first = await left(), again = await left();
  expect(again).toEqual(first);
});

const save = { version: 26, team: 3, maxTeam: 4, scene: 'port', partners: ['chidori', 'homura', 'yukino'], party: ['chidori', 'homura', 'yukino'], story: ['prologue', 'before:crab', 'after:crab', 'join:yukino'], crab: { seen: true, wins: 1 } };
async function port(page: Page, site: string, data: object, replay = false) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text, replay]) => { if (localStorage.getItem(key!)) return; localStorage.setItem(key!, text!); if (replay) localStorage.setItem('starshore.hunt.results.replay', '1'); }, [key, whole({ ...save, ...data }), replay ? '1' : ''] as const);
  await page.goto(plain(site));
  await arrived(page, 'title');
  await startButton(page).click();
}
/** 一句一句看完，回傳每個人說了什麼。 */
async function read(page: Page, id: string, name: string) {
  const story = page.locator(`.story[data-story=${id}]`), heard: string[] = [];
  await expect(story).toBeVisible({ timeout: 40_000 });
  for (let i = 0; i < 40 && await story.count(); i++) {
    const text = (await story.innerText({ timeout: 2000 }).catch(() => '')).replace(/\s+/g, '');
    if (text && heard.at(-1) !== text) { heard.push(text); await page.waitForTimeout(500); if (await story.count()) { await expectTidy(page, { ignore: '.story-tap' }); await shot(page, `${name}-${heard.length}`); } }
    await page.locator('.story-tap').click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  return heard.join('\n');
}

test('從港口出發打玄龜：港口用新的小圖，對話說清楚打法，看完就開打', async ({ page, site }) => {
  await port(page, site, {});
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/);
  await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  const said = await read(page, 'before-stone', '戰前');
  expect(said).toContain('第一對先把岩甲敲開'); expect(said).toContain('追擊');
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('蒼岩玄龜');
});

test('打贏玄龜之後：夜月現身、召喚、自我介紹、加入，公告卡用新的小圖', async ({ page, site }) => {
  await port(page, site, { stone: { seen: true, wins: 1 }, story: [...save.story, 'before:stone'], partners: [...save.partners, 'yozuki'], pending: ['after:stone', 'join:yozuki', 'unlock:forest'] }, true);
  const said = await read(page, 'after-stone', '戰後');
  expect(said).toContain('果然'); expect(said).toContain('妳是誰');
  await arrived(page, 'summon');
  await page.getByRole('button', { name: '略過' }).click();
  await expect(page.locator('.story[data-story=yozuki]')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: '略過' }).click();
  await page.waitForTimeout(700);
  await page.locator('.story-recap').click();
  await expect(page.locator('.results-ribbon')).toHaveText('夥伴加入！', { timeout: 30_000 });
  await expect(page.locator('.results-card')).toContainText('夜月');
  await shot(page, '夜月加入');
});

test('公告卡：玄龜用新的小圖', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await port(page, site, { pending: ['unlock:stone'] }, true);
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('玄龜', { timeout: 40_000 });
  await expect(card.locator('.results-beast img')).toHaveJSProperty('complete', true);
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
});
