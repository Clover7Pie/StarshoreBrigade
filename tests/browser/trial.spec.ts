import type { Page } from '@playwright/test';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 只等狀態，不等秒數；雲端用軟體繪圖，時間放寬。
test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26';
type App = { starshore: { nav: { path: string[] }; stage: { standees: Set<unknown> } } };

async function toForge(page: Page, site: string, extra: object = {}) {
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); },
    [key, JSON.stringify({ version: 26, team: 2, maxTeam: 2, target: 'crab', crab: { seen: true, wins: 0, ore: 1, core: 0 }, scene: 'port', story: ['prologue', 'before:crab'], ...extra })]);
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /工坊/ }).click();
  await arrived(page, 'forge');
}
async function toTrial(page: Page) {
  await page.getByRole('button', { name: '試劍', exact: true }).click();
  await arrived(page, 'trial');
}
const sword = (page: Page, id: string) => page.locator(`.trial-sword[data-sword=${id}]`);
const colors = (page: Page) => page.locator('.trial .hc').evaluateAll(cards => cards.map(card => card.getAttribute('data-kind')));
const summary = (page: Page) => page.locator('.trial-sum');

for (const [width, height] of [[844, 390], [1280, 720], [667, 375], [568, 320]] as const) test(`試劍在 ${width}×${height} 放得下`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toForge(page, site);
  await expectTidy(page);
  await toTrial(page);
  await expect(page.locator('.trial-sword')).toHaveCount(11);
  await expect(page.locator('.trial .hc')).toHaveCount(20);
  await expectTidy(page);
  // 劍的格子不互相疊，手牌不鑽到兩邊的按鈕底下；打完牌變少、換成一排也一樣
  const clash = () => page.evaluate(() => {
    const box = (list: string) => [...document.querySelectorAll(list)].map(node => node.getBoundingClientRect()).filter(area => area.width);
    const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const swords = box('.trial-sword'), cards = box('.trial .hc'), sides = box('.trial-acts, .trial-mine, .trial-board');
    return swords.filter((a, i) => swords.some((b, k) => k > i && hit(a, b))).length + cards.filter(card => sides.some(side => hit(card, side))).length;
  });
  await expect.poll(clash).toBe(0);
  await sword(page, 'crab').click();
  await expect(page.locator('.trial-hint')).toContainText('點別把劍', { timeout: 30_000 });
  await expect.poll(clash).toBe(0);
});

test('換劍手牌不變、點劍就演一次、提示與自己出牌、重試、換一手、返回', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toForge(page, site);
  await toTrial(page);
  // 工坊停在下一隻首領的赤潮劍，示範牌就是它的
  await expect(sword(page, 'crab')).toHaveAttribute('aria-pressed', 'true');
  await expect(sword(page, 'crab')).toHaveAttribute('aria-label', /最多 7 連 71 點，最強，還沒打造/);
  const row = await colors(page);
  await expect(sword(page, 'basic')).toHaveAttribute('aria-label', /12 點|7 點/);
  await sword(page, 'crab').click();
  await expect(summary(page)).toContainText('7 連 71 點');
  await expect(summary(page)).toContainText('比旅劍 ＋');
  expect(await page.locator('.trial .hc').count()).toBeLessThan(20);
  await sword(page, 'basic').click();
  await expect(page.locator('.trial-hint')).toContainText('點別把劍');
  await page.getByRole('button', { name: '重試' }).click();
  await expect(page.locator('.trial .hc')).toHaveCount(20);
  expect(await colors(page)).toEqual(row);

  // 自己打：提示兩張金框，照著點
  await page.getByRole('button', { name: '提示' }).click();
  await expect(page.locator('.trial .hc.hint')).toHaveCount(2);
  const ids = await page.locator('.trial .hc.hint').evaluateAll(cards => cards.map(card => card.getAttribute('data-id')));
  await page.locator(`.trial .hc[data-id="${ids[0]}"]`).click();
  await expect(page.locator('.trial .hc.lit').first()).toBeVisible();
  await expect(page.locator(`.trial .hc[data-id="${ids[1]}"] .link`)).toContainText('連');
  // 第二張用鍵盤確認：機器忙的時候滑鼠按下到放開超過 0.3 秒，會被當成按住看預覽。
  await page.locator(`.trial .hc[data-id="${ids[1]}"]`).press('Enter');
  await expect(summary(page)).toContainText('連');
  await expect(page.locator('.trial .hc[data-id="' + ids[0] + '"]')).toHaveCount(0);

  await page.getByRole('button', { name: '換一手' }).click();
  await expect(page.locator('.trial .hc')).toHaveCount(20);
  expect(await colors(page)).not.toEqual(row);
  await page.getByRole('button', { name: '示範牌' }).click();
  // 沒有打完的場次就沒有實戰那手
  await expect(page.getByRole('button', { name: '實戰那手' })).toHaveCount(0);

  await page.getByRole('button', { name: '返回' }).click();
  await arrived(page, 'forge');
  await expect(page.locator('.forge-rail [data-sword=basic]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as unknown as App).starshore.nav.path)).toEqual(['title', 'port', 'forge']);
});

test('沒打造的劍可以回工坊看材料；反覆進出不累積', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toForge(page, site);
  await toTrial(page);
  await sword(page, 'lava').click();
  await page.getByRole('button', { name: '看材料' }).click();
  await arrived(page, 'forge');
  await expect(page.locator('.forge-rail [data-sword=lava]')).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < 3; i++) { await toTrial(page); await page.goBack(); await arrived(page, 'forge'); }
  await expect(page.locator('.trial')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as App).starshore.stage.standees.size)).toBe(1);
});

test('實戰那一手照當時的手牌和加成', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const row = [0, 3, 1, 2, 0, 3, 2, 1, 3, 0, 2, 0, 3, 3, 3, 2, 2, 0];
  await page.addInitScript(text => localStorage.setItem('starshore.hunt.trial.opening', text), JSON.stringify({
    boss: 'dragon', wave: 2, weapon: 'crab', hero: 'homura', enraged: false, passive: 'lava', health: 8, chances: 0, progress: 0, fireRemoved: 0, bossLife: 500,
    damageWave: { rates: [125, 100, 75, 100, 100], carry: [0, 0, 0, 0, 0] }, row, locked: [1], pair: [4, 5], chain: 5, power: 99, fixed: 0, pursuit: 6,
    hits: Array.from({ length: 5 }, (_, i) => ({ depth: i + 1, count: 2, points: i === 4 ? 67 : 8, removed: [0, 0], damage: [8, 0, 0, 0, 0] })),
  }));
  await toForge(page, site);
  await toTrial(page);
  await page.getByRole('button', { name: '實戰那手' }).click();
  await expect(page.locator('.trial-foe')).toContainText('實戰');
  await expect(page.locator('.trial-foe')).toContainText('第 2 波');
  await expect(sword(page, 'crab')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.trial .hc')).toHaveCount(18);
  await expect(page.locator('.trial .hc.hint')).toHaveCount(2);
  await expect(page.locator('.trial .hc .seal')).toHaveCount(1);
  await page.locator('.trial .hc[data-id="4"]').click();
  await page.locator('.trial .hc[data-id="5"]').press('Enter');
  await expect(summary(page)).toContainText('5 連 99 點');
  await expect(page.locator('.trial-hint')).toContainText('追擊 6 點');
});

/** 先放一筆舊的四張牌，打完要換成這一場真正的那一手。 */
test('打完一場，結算可以直接拿連消最多的那一手去試劍，返回回到港口', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(text => { if (!localStorage.getItem('starshore.hunt.trial.opening')) localStorage.setItem('starshore.hunt.trial.opening', text); }, JSON.stringify({
    boss: 'crab', wave: 1, weapon: 'basic', hero: 'chidori', enraged: false, passive: null, health: 8, chances: 0, progress: 0, fireRemoved: 0, bossLife: 500,
    damageWave: { rates: [75, 100, 125, 100, 100], carry: [0, 0, 0, 0, 0] }, row: [0, 1, 1, 0], locked: [], pair: [1, 2], chain: 2, power: 9, fixed: 0,
    hits: [{ depth: 1, count: 2, points: 2 }, { depth: 2, count: 2, points: 7 }],
  }));
  await toForge(page, site);
  // 素材不夠時工坊可以直接出發，打的是正式的一場。
  await page.getByRole('button', { name: /去討伐/ }).click();
  await arrived(page, 'battle');
  type Core = { state(): { rows: { hand: unknown[] }[] }; refusal(c: object): string | null; previewPartners(seat: number, i: number): { index: number; chain: number }[] };
  type Rigged = { battle: { rehearse(change: object): void; session: { shown: { phase: string }; battle: Core; command(c: object): void; on(f: () => void): void } }; starshore: { rebuild(): Promise<void> } };
  await page.evaluate(async () => { const w = window as unknown as Rigged; w.battle.rehearse({ seats: { 0: { health: 1, ward: false } } }); await w.starshore.rebuild(); });
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  // 每次都配連數最少的一對，一定倒下。
  await page.evaluate(() => {
    const { session } = (window as unknown as Rigged).battle, { battle } = session;
    const timer = setInterval(() => {
      if (session.shown.phase !== 'play') return clearInterval(timer);
      for (const kind of ['keep-aid', 'finish', 'settle']) if (battle.refusal({ kind, seat: 0 }) === null) return void session.command({ kind, seat: 0 });
      if (battle.refusal({ kind: 'pair', seat: 0, indices: [] }) !== 'pick-two') return;
      let worst: number[] | null = null, least = 99;
      battle.state().rows[0].hand.forEach((_, i) => { for (const { index, chain } of battle.previewPartners(0, i)) if (chain < least) { least = chain; worst = [i, index]; } });
      if (worst) session.command({ kind: 'pair', seat: 0, indices: worst });
    }, 30);
  });
  await expect(page.locator('.results.lose[data-armed]')).toBeVisible({ timeout: 60_000 });
  await page.screenshot({ path: 'test-results/trial-results.png' });
  // 戰鬥自己給螢幕閱讀器的那一行本來就藏在畫面外
  await expectTidy(page, { ignore: '.battle .sr' });
  await page.getByRole('button', { name: '拿這一手試劍' }).click();
  await arrived(page, 'trial');
  await expect(page.locator('.trial-foe')).toContainText('實戰');
  const held = await page.evaluate(() => JSON.parse(localStorage.getItem('starshore.hunt.trial.opening')!) as { boss: string; row: number[] });
  expect(held.boss).toBe('crab');
  expect(held.row.length).toBeGreaterThan(4);
  await expect(page.locator('.trial .hc')).toHaveCount(held.row.length);
  await page.getByRole('button', { name: '返回' }).click();
  await arrived(page, 'forge');
});
