import type { Page } from '@playwright/test';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 章節過場、結局與製作名單：從打倒魔狼一路接到結局、名單、港口放晴、再出戰；略過、重看、減少動態、返回手勢、三種尺寸。
test.describe.configure({ timeout: 240_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Row { hand: unknown[] }
type Game = {
  battle: { seat: number; rehearse(change: object): void; session: { battle: { state(): { boss: number; rows: Row[] }; refusal(c: object): string | null }; command(c: object): boolean } };
  starshore: { nav: { path: string[]; back(): void }; stage: { current: string }; rebuild(): Promise<unknown> };
  audio: { status(): { wanted: string | null } };
};
const view = <T, A = undefined>(page: Page, run: (window: Game, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
const shot = async (page: Page, name: string) => { if (process.env.ENDING_SHOTS) await page.screenshot({ path: `${process.env.ENDING_SHOTS}/${page.viewportSize()!.width}x${page.viewportSize()!.height}-${name}.png` }); };
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}') as { pending: string[]; story: string[]; hints: string[]; eclipse: { wins: number } }, key);
const music = (page: Page) => view(page, w => w.audio.status().wanted);
const film = (page: Page) => page.locator('.film'), roll = (page: Page) => page.locator('.film-roll');
/** 螢幕報讀器讀得到的後日談；藏起來的元素 getByRole 找不到。 */
const after = (page: Page) => film(page).getByRole('listitem').filter({ hasText: /：.+。$/ });
const top = (page: Page) => roll(page).evaluate(el => el.scrollTop);

const everyone = ['chidori', 'homura', 'yukino', 'yozuki'], won = { seen: true, wins: 1 }, all = ['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk', 'dragon', 'eclipse'];
const told = (foes: string[]) => foes.flatMap(id => ['before:' + id, 'after:' + id]);
/** 打贏了哪幾隻的存檔。劇情都看過，只剩 pending。 */
const record = (foes: string[], change: object = {}) => ({ version: 26, team: 4, maxTeam: 4, scene: 'port', partners: everyone, party: everyone, ...Object.fromEntries(foes.map(id => [id, won])),
  story: ['prologue', 'join:yukino', 'join:yozuki', ...told(foes), ...foes.includes('forest') ? ['chapter:2'] : [], ...foes.includes('sand') ? ['chapter:3'] : []], hints: all.map(id => 'map:lit:' + id), ...change });
const finale = () => record(all, { pending: ['ending'] });
async function enter(page: Page, site: string, save: object, replay = true) {
  await page.addInitScript(([key, text, replay]) => {
    if (localStorage.getItem(key!)) return;
    localStorage.setItem(key!, text!);
    if (replay) localStorage.setItem('starshore.hunt.results.replay', '1');
  }, [key, JSON.stringify(save), replay ? '1' : ''] as const);
  await page.goto(site); await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
}
/** 一句一句看完這一幕，回傳說過的話。 */
async function read(page: Page, id: string) {
  const story = page.locator(`.story[data-story=${id}]`), heard: string[] = [];
  await expect(story).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 80 && await story.count(); i++) {
    const text = (await story.locator('.story-text').textContent({ timeout: 2000 }).catch(() => '')) ?? '';
    if (text && heard.at(-1) !== text) heard.push(text);
    await story.locator('.story-tap').click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(120);
  }
  return heard.join('\n');
}
async function skip(page: Page, id: string) {
  const story = page.locator(`.story[data-story=${id}]`);
  await expect(story).toBeVisible({ timeout: 60_000 }); await arrived(page, 'story');
  await page.getByRole('button', { name: '略過' }).click();
  const recap = page.locator('.story-recap'); await expect(recap).toBeVisible();
  const said = await recap.innerText();
  await page.waitForTimeout(600); await recap.click();
  return said;
}

test('打倒魔狼 → 戰後 → 結局兩幕 → 製作名單 → 港口放晴 → 再出戰', async ({ page, site, errors }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const save = record(all.slice(0, 9));
  await enter(page, site, { ...save, story: [...save.story, 'before:eclipse'] }, false);
  await arrived(page, 'port');
  await page.getByRole('button', { name: /^出發討伐，蝕日魔狼/ }).click();
  await arrived(page, 'battle');
  // 首領只剩一點血，配一對就打倒
  await view(page, w => { w.battle.rehearse({ boss: 1 }); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); });
  await arrived(page, 'battle'); await page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
  await expect.poll(() => view(page, w => { const { battle } = w.battle.session, { hand } = battle.state().rows[w.battle.seat]!; if (!battle.state().boss) return true; for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!battle.refusal({ kind: 'pair', seat: w.battle.seat, indices: [a, b] })) return w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: [a, b] }); return false; }), { timeout: 30_000 }).toBe(true);
  await expect(page.locator('.results')).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('.results[data-armed]')).toBeVisible({ timeout: 40_000 });
  await page.locator('.results').getByRole('button', { name: /港口/ }).click();
  expect(await read(page, 'after-eclipse')).toContain('我在這裡');
  const first = await read(page, 'ending');
  for (const word of ['黑日……裂開了', '太陽出來了', '不會走散了']) expect(first).toContain(word);
  // 第一幕演完還不算看過
  expect((await saved(page)).story).not.toContain('ending');
  const home = await read(page, 'ending-home');
  for (const word of ['雲全散了', '全被巨蟹堵在外海', '殘留能量', '今天沒有風', '不走']) expect(home).toContain(word);
  await arrived(page, 'credits');
  expect((await saved(page)).story).toContain('ending');
  await expect.poll(() => music(page)).toBe('music-ending');
  await expect(film(page)).toContainText('夜月'); await expect(film(page)).toContainText('Exploring the Ocean');
  await expectTidy(page);
  await page.getByRole('button', { name: '略過' }).click();
  await arrived(page, 'port');
  await expect(page.locator('.port-chapter')).toContainText('自由討伐');
  await expect.poll(() => music(page)).toBe('music-port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.waitForTimeout(500); await shot(page, '放晴的港口');
  expect(await saved(page)).toMatchObject({ pending: [], eclipse: { wins: 1 } });
  // 再出戰：不再演看過的戰前對話
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await arrived(page, 'battle');
  expect(errors).toEqual([]);
});

test('結局後十隻首領都開放，地圖寫著殘留能量復發', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { ...record(all), story: [...record(all).story, 'ending'] }, false);
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /公會/ }).click();
  await arrived(page, 'map');
  for (const id of all) { await page.locator(`.map-node[data-boss=${id}]`).click({ force: true }); await expect(page.locator('.map-relapse'), id).toContainText('殘留能量復發'); }
  await shot(page, '地圖-復發');
});

test('在第一幕略過：看完前情直接到名單，略過名單就回港口，不再演一次', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, finale());
  const said = await skip(page, 'ending');
  for (const word of ['日蝕結束', '留下來', '殘留能量']) expect(said).toContain(word);
  await arrived(page, 'credits');
  expect(await page.locator('.story').count()).toBe(0);
  await page.getByRole('button', { name: '略過' }).click();
  await arrived(page, 'port');
  const save = await saved(page);
  expect(save.pending).toEqual([]); expect(save.hints).toContain('story:skipped:ending');
  await page.reload(); await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await arrived(page, 'port'); await page.waitForTimeout(1500);
  expect(await view(page, w => w.starshore.nav.path)).toEqual(['title', 'port']);
});

test('返回手勢：第二幕離開不算看過，下次從頭補演；名單離開直接回港口', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, finale());
  await arrived(page, 'story'); await read(page, 'ending');
  await expect(page.locator('.story[data-story=ending-home]')).toBeVisible({ timeout: 60_000 }); await arrived(page, 'story');
  await page.goBack(); await arrived(page, 'port');
  expect(await saved(page)).toMatchObject({ pending: ['ending'] });
  await page.reload(); await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await skip(page, 'ending'); await arrived(page, 'credits');
  await page.goBack(); await arrived(page, 'port');
  await expect(film(page)).toHaveCount(0);
  await expect.poll(() => music(page)).toBe('music-port');
});

test('圖鑑館的劇情回顧：結局只有一張卡，兩幕接著演，演完回到圖鑑館', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { ...record(all), story: [...record(all).story, 'ending'] }, false);
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /圖鑑館/ }).click();
  await arrived(page, 'codex');
  const fine = page.getByRole('button', { name: '知道了' }); if (await fine.isVisible()) await fine.click();
  await page.getByRole('button', { name: '劇情回顧' }).click();
  await expect(page.locator('[data-tale^=ending]')).toHaveCount(1);
  for (const id of ['chapter-2', 'chapter-3']) await expect(page.locator(`[data-tale=${id}]`)).toHaveCount(1);
  await page.locator('[data-tale=ending]').click();
  await read(page, 'ending'); await read(page, 'ending-home');
  await arrived(page, 'codex');
});

for (const [chapter, last, next, word] of [['2', 'forest', ['lava', 'frost', 'sand'], '先去哪都可以'], ['3', 'frost', ['thunder', 'silk'], '是同一批人']] as const) test(`第 ${chapter} 章：過場演完才公布新的討伐`, async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const foes = chapter === '2' ? ['crab', 'stone', 'forest'] : ['crab', 'stone', 'forest', 'sand', 'lava', 'frost'], save = record(foes);
  await enter(page, site, { ...save, story: save.story.filter(id => id !== 'after:' + last && id !== 'chapter:' + chapter), pending: ['after:' + last, ...next.map(id => 'unlock:' + id), 'chapter:' + chapter] });
  await read(page, 'after-' + last);
  expect(await read(page, 'chapter-' + chapter)).toContain(word);
  await expect(page.locator('.results-ribbon')).toHaveText('新的討伐！', { timeout: 30_000 });
  await expect(page.locator('.results-card[data-armed]')).toBeVisible();
  await page.getByRole('button', { name: '好！' }).click();
  await arrived(page, 'port');
  expect((await saved(page)).pending).toEqual([]);
});

test('名單自己往上捲；玩家滑動時讓他滑，停手再接著走；到底按下就離開', async ({ page, site }) => {
  await enter(page, site, finale());
  await skip(page, 'ending'); await arrived(page, 'credits');
  await expect.poll(() => top(page), { timeout: 20_000 }).toBeGreaterThan(40);
  // 相片上的 14 句在名單裡有一份可朗讀的，換相片時不動。
  await expect(after(page)).toHaveCount(14); await expect(after(page).first()).toHaveText('潮甲巨蟹：又趴回外海擋浪。海鷗也搬回來了。');
  await expect(page.locator('.film-roll [aria-live], .film-roll[aria-live]')).toHaveCount(0);
  const spoken = await page.locator('.film-after').elementHandle();
  await roll(page).hover(); await page.mouse.wheel(0, 900);
  await expect.poll(() => top(page)).toBeGreaterThan(700);
  const rest = await top(page); await expect.poll(() => top(page), { timeout: 20_000 }).toBeGreaterThan(rest + 40);
  await roll(page).evaluate(el => { el.scrollTop = el.scrollHeight; });
  // 最後一頁換成全隊出發的圖，相片讓開。
  await expect(film(page)).toHaveClass(/over/); await expect(page.locator('.film-last')).toHaveCSS('opacity', '1'); expect(await page.locator('.film-last').evaluate(el => el.childElementCount)).toBeGreaterThan(0);
  await expect(page.locator('.film-photo:not(.gone)')).toHaveAttribute('data-photo', 'yozuki');
  expect(await spoken!.evaluate(el => el.isConnected && el.querySelectorAll('li').length)).toBe(14);
  await page.getByRole('button', { name: '繼續' }).click();
  await arrived(page, 'port');
});

test('減少動態：名單不自己動，從標題打開，鍵盤也能看完', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(site); await arrived(page, 'title');
  await page.getByRole('button', { name: '製作名單' }).click(); await arrived(page, 'credits');
  await page.waitForTimeout(2500); expect(await top(page)).toBe(0);
  // 新玩家還沒見過的人和首領，出演表和相片都不先說破
  for (const cast of await page.locator('.film-cast').all()) await expect(cast).not.toContainText(/夜月|魔狼/);
  await expect(page.locator('.film-cast').last()).toContainText('？？？'); await expect(page.locator('.film-album')).not.toContainText(/夜月|狼/);
  await expect(film(page)).not.toContainText(/白龍|魔狼|夜月|結局/); await expect(film(page)).toContainText('某一場大戰的音樂'); await expect(film(page)).toContainText('Boss Battle 6 Metal');
  await expect(after(page)).toHaveCount(0); await expect(page.locator('.film-after')).toHaveCount(0);
  await expect(roll(page)).toBeFocused();
  await page.keyboard.press('End'); await expect.poll(() => top(page)).toBeGreaterThan(1000);
  await page.keyboard.press('Escape'); await arrived(page, 'title');
});

test('打贏魔狼但結局還沒演：從標題打開名單，不提結局和之後的事', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text]) => localStorage.setItem(key!, text!), [key, JSON.stringify(finale())] as const);
  await page.goto(site); await arrived(page, 'title');
  await page.getByRole('button', { name: '製作名單' }).click(); await arrived(page, 'credits');
  await expect(film(page)).toContainText('蝕日魔狼戰音樂'); await expect(film(page)).not.toContainText(/結局|那是狼|陪她們走到這裡/);
  await expect(after(page)).toHaveCount(0); await expect(page.locator('.film-last')).toHaveCount(0);
});

test('三種尺寸的劇情和名單都放得下', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '尺寸自己指定，只要在一個專案跑');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, finale());
  await arrived(page, 'story');
  const sizes = [[667, 375], [844, 390], [1280, 720]] as const;
  const look = async (name: string) => { for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await page.waitForTimeout(400); await expectTidy(page, { ignore: '.story-tap' }); await shot(page, name); } };
  await look('結局');
  await skip(page, 'ending'); await arrived(page, 'credits');
  for (const [name, part] of [['名單-開頭', 0], ['名單-音樂', .25], ['名單-美術', .62], ['名單-結尾', 1]] as const) { await roll(page).evaluate((el, part) => { el.scrollTop = (el.scrollHeight - el.clientHeight) * part; }, part); await look(name); }
});
