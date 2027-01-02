import type { Page } from '@playwright/test';
import { type BattleWindow, canPick } from './battle-hand';
import { atPort, begin, carry, homeward, onField, sail, story, win } from './full-run';
import { reached, roads } from './full-run-saves';
import { whole } from './player';
import { arrived, expect, test } from './shell-site';

// 打完之後回到哪裡：公告卡底下是港口、地圖的亮起留到真的看到才演、工坊停在剛打贏的劍、結局前後的港口。
// 各種出發地點的排列組合在 tests/unit/after-hunt.test.ts，這裡只看真的畫面。SHOTS=<資料夾> 時另外存圖。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
type App = { starshore: { nav: { path: string[] } }; audio: { status(): { wanted: string } } };
const path = (page: Page) => page.evaluate(() => (window as unknown as App).starshore.nav.path);
const music = (page: Page) => page.evaluate(() => (window as unknown as App).audio.status().wanted);
const hints = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('starshore.hunt.port.26')!) as { hints: string[] }).hints);
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const start = async (page: Page, site: string, save: object) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, JSON.parse(whole(save)) as object);
  await begin(page, site);
};
const foe = (page: Page) => page.getByRole('button', { name: /^出發討伐/ });
const card = (page: Page) => page.locator('.results-card[data-armed]');

test('從地圖進編成出發：打輸從頭再打、打贏的公告卡都在港口上；地圖等真的看到才亮起', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '畫面順序和尺寸無關，跑一次就好');
  await start(page, site, { ...reached(['crab', 'stone']), hints: ['map:lit:crab', 'map:lit:stone'] });
  await sail(page, 'forest', 'team');
  await story(page, 'before-forest', 'skip');
  await onField(page, 'forest');
  // 隊長剩一滴血，挑連數最少的打，一定倒下。
  await page.evaluate(async () => { const w = window as unknown as BattleWindow; w.battle.rehearse({ seats: { 0: { health: 1, ward: false } } } as object); await w.starshore.rebuild(); });
  await arrived(page, 'battle'); await page.mouse.click(300, 60); await canPick(page);
  await page.evaluate(() => {
    const { session } = (window as unknown as BattleWindow).battle, { battle } = session;
    const timer = setInterval(() => {
      if (session.shown.phase !== 'play') return clearInterval(timer);
      for (const kind of ['keep-aid', 'finish', 'settle']) if (battle.refusal({ kind, seat: 0 } as never) === null) return void session.command({ kind, seat: 0 });
      if (battle.refusal({ kind: 'pair', seat: 0, indices: [] } as never) !== 'pick-two') return;
      let worst: number[] | null = null, least = 99;
      battle.state().rows[0]!.hand.forEach((_, i) => { for (const { index, chain } of battle.previewPartners(0, i)) if (chain < least) { least = chain; worst = [i, index]; } });
      if (worst) session.command({ kind: 'pair', seat: 0, indices: worst });
    }, 30);
  });
  await expect(page.locator('.results.lose[data-armed]')).toBeVisible({ timeout: 90_000 });
  await page.locator('.results [data-act=again]').click();
  await expect(page.locator('.results')).toHaveCount(0);
  await win(page, 'forest');
  expect(await path(page)).toEqual(['title', 'port', 'battle']);
  await page.locator('.results [data-act=home]').click();
  await story(page, 'after-forest', 'skip'); await story(page, 'chapter-2', 'skip');
  await expect(card(page)).toBeVisible({ timeout: 30_000 });
  expect(await path(page)).toEqual(['title', 'port', 'results']);
  await expect(page.locator('.screen.scene')).toHaveAttribute('data-id', 'port');
});

for (const way of ['map', 'team'] as const) test(`從${way === 'map' ? '地圖' : '地圖→編成'}出發打贏：公告卡底下是港口，${way === 'map' ? '按好之後' : '按返回也'}回到港口，地圖這時才亮起`, async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '畫面順序和尺寸無關，跑一次就好');
  await start(page, site, { ...reached(['crab', 'stone']), hints: ['map:lit:crab', 'map:lit:stone'] });
  await sail(page, 'forest', way);
  await story(page, 'before-forest', 'skip');
  await win(page, 'forest');
  await page.locator('.results [data-act=home]').click();
  await story(page, 'after-forest', 'skip'); await story(page, 'chapter-2', 'skip');
  await expect(card(page)).toBeVisible({ timeout: 30_000 });
  await shot(page, way === 'map' ? '4-從地圖出發的公告卡' : '3-從編成出發的公告卡');
  expect(await path(page)).toEqual(['title', 'port', 'results']);
  await expect(page.locator('.screen.scene')).toHaveAttribute('data-id', 'port');
  await expect.poll(() => music(page)).toBe('music-port');
  expect((await hints(page)).filter(id => /map:lit:(lava|frost|sand)/.test(id))).toEqual([]);
  if (way === 'map') await page.getByRole('button', { name: '好！' }).click(); else await page.goBack();
  await atPort(page);
  expect(await path(page)).toEqual(['title', 'port']);
  // 用一般動態進地圖：三隻一起亮起。
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /公會/ }).click();
  await arrived(page, 'map');
  for (const id of ['lava', 'frost', 'sand']) expect(await hints(page)).toContain('map:lit:' + id);
});

test('兩把劍都打得出來：打贏玄龜去鍛造，工坊停在玄武劍', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '畫面順序和尺寸無關，跑一次就好');
  await start(page, site, { ...reached(['crab']), crab: { seen: true, wins: 1, ore: 3, core: 1 }, stone: { seen: true, wins: 0, ore: 3, core: 1 } });
  await sail(page, 'stone', 'port');
  await story(page, 'before-stone', 'skip');
  await win(page, 'stone');
  await expect(page.locator('.results-main')).toHaveText('去鍛造');
  await page.locator('.results-main').click();
  await story(page, 'after-stone', 'skip');
  await arrived(page, 'summon');
  await page.getByRole('button', { name: '略過' }).click();
  await story(page, 'yozuki', 'skip');
  await expect(card(page)).toBeVisible({ timeout: 30_000 });
  await page.locator('.results-ok').click();
  await expect(page.locator('.results-ribbon')).toHaveText('新的討伐！');
  await expect(card(page)).toBeVisible();
  await page.locator('.results-ok').click();
  await arrived(page, 'forge');
  // 焰華說的那句也要拍到。
  if (process.env.SHOTS) await expect(page.locator('.forge-say')).toBeVisible();
  await shot(page, '6-去鍛造');
  await expect(page.locator('.forge-rail [data-sword=stone]')).toHaveAttribute('aria-pressed', 'true');
  expect(await path(page)).toEqual(['title', 'port', 'forge']);
});

test('結局前後的港口：還沒看結局時照最後一戰寫，看完只有一隻狼', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '畫面順序和尺寸無關，跑一次就好');
  const all = reached(roads.all), waiting = { ...all, target: 'eclipse', story: all.story.filter(id => id !== 'ending'), pending: ['ending'] };
  await start(page, site, waiting);
  await atPort(page);
  await expect(page.locator('.port')).toHaveAttribute('data-crew', 'ready', { timeout: 30_000 });
  await page.waitForTimeout(800);
  await shot(page, '8-結局還沒演的港口');
  await expect(page.locator('.port-chapter b')).toHaveText(/^第三章/);
  await expect(foe(page)).toHaveAccessibleName('出發討伐，蝕日魔狼');
  // 下次進港口時補演，演完章節牌換掉，按鈕改放別隻。
  await page.evaluate(() => localStorage.setItem('starshore.hunt.results.replay', '1'));
  await begin(page, site);
  // 先到港口才會非同步載入補播程式。等結局進場，免得把載入中的港口當成已經演完。
  await arrived(page, 'story');
  await expect(page.locator('.story')).toHaveAttribute('data-story', 'ending');
  expect(await homeward(page)).toEqual(['ending', 'credits']);
  await expect(page.locator('.port')).toHaveAttribute('data-crew', 'ready', { timeout: 30_000 });
  await page.waitForTimeout(800);
  await shot(page, '5-結局後的港口');
  await expect(page.locator('.port-chapter b')).toHaveText(/^自由討伐/);
  await expect(foe(page)).toHaveAccessibleName('出發討伐，潮甲巨蟹');
  await foe(page).click();
  await onField(page, 'crab');
});
