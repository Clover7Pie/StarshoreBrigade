import type { Page } from '@playwright/test';
import { expectTidy } from './shell-audit';
import { arrived, expect, settled, test } from './shell-site';

test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26';
type Saved = { story: string[]; hints: string[]; pending: string[]; crab: { wins: number; ore: number } };
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as Saved, key);
const beaten = (wins: number) => ({ seen: true, wins, ore: 4, core: 1, best: 9, fastest: 5 });
const all = Object.fromEntries(['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk', 'dragon', 'eclipse'].map(id => [id, beaten(3)]));

/** 帶著一份存檔，從港口走進圖鑑館。 */
async function enter(page: Page, site: string, save: object = {}) {
  await page.addInitScript(([key, text]) => { if (location.protocol !== 'about:' && !localStorage.getItem(key!)) localStorage.setItem(key!, text!); },
    [key, JSON.stringify({ version: 26, team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'], ...save })]);
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /圖鑑館/ }).click();
  await arrived(page, 'codex');
}
/** 一直按到劇情演完、回到圖鑑館。前情卡剛出現時不收點擊，所以要重試。 */
const finish = (page: Page) => expect(async () => {
  if (await page.locator('html[data-screen=story]').count()) await page.keyboard.press('Enter');
  expect(await page.locator('html').getAttribute('data-screen')).toBe('codex');
}).toPass({ timeout: 40_000, intervals: [500] });
const shelf = (page: Page) => page.getByRole('navigation', { name: '選擇巨獸' }).getByRole('button');
const music = (page: Page) => page.evaluate(() => (window as unknown as { audio: { status(): { wanted: string | null } } }).audio.status().wanted);
const forms = (page: Page) => page.getByRole('group', { name: '四階段' }).getByRole('button');

test('全新存檔只看得到剪影，回港口走得回去', async ({ page, site }) => {
  await enter(page, site);
  await expect(shelf(page)).toHaveCount(10);
  await expect(page.getByRole('heading', { name: '？？？' })).toBeVisible();
  await expect(forms(page)).toHaveCount(0);
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expectTidy(page);
  await page.getByRole('button', { name: '劇情回顧' }).click();
  // 這份存檔看過序章和戰前對話，巨蟹戰後、玄龜、巨鹿、炎蜥、九尾狐、帝蠍、天鵬、蛛后、白龍和魔狼的戰前戰後，雪乃、夜月加入，第二、三章開場和結局還鎖著。結局有兩幕，只算一段。
  await expect(page.locator('button[data-tale]')).toHaveCount(2);
  await expect(page.locator('.codex-card.locked')).toHaveCount(24);
  // 序章在港口演，場景和圖鑑館不同，回來仍停在劇情回顧的同一張卡
  expect(await music(page)).toBe('music-port');
  await page.getByRole('button', { name: '播放序章' }).press('Enter');
  await arrived(page, 'story');
  await expect.poll(() => music(page)).toBe('music-story-calm');
  await page.keyboard.press('Escape');
  await finish(page);
  await expect(page.getByRole('button', { name: '播放序章', exact: true })).toBeFocused();
  await expect.poll(() => music(page)).toBe('music-port');
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
});

test('打贏一次：四階段、招式、故事、平靜；看劇情回到原位，進度不變', async ({ page, site }) => {
  await enter(page, site, { crab: beaten(1), pending: ['after:crab'] });
  await shelf(page).first().click();
  await expect(page.locator('.codex-window.live')).toBeVisible();
  await expect(forms(page)).toHaveCount(5);
  await forms(page).nth(3).click();
  await expect(forms(page).nth(3)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', { name: '招式' }).click();
  await page.getByRole('button', { name: /深海漩渦/ }).click();
  await expect(forms(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
  await forms(page).last().click();
  await expect(page.getByRole('heading', { name: '平靜之後' })).toBeVisible();
  await expectTidy(page);
  await shelf(page).nth(1).click();
  await expect(page.getByRole('heading', { name: '？？？' })).toBeVisible();

  const before = await saved(page);
  await page.getByRole('button', { name: '劇情回顧' }).click();
  await expect(page.getByRole('button', { name: '播放巨蟹戰後，還沒看' })).toBeVisible();
  // 略過：沒看過的段落會記下來
  await page.getByRole('button', { name: '播放巨蟹戰後，還沒看' }).click();
  await arrived(page, 'story');
  await page.getByRole('button', { name: '略過' }).click();
  await finish(page);
  const card = page.getByRole('button', { name: '播放巨蟹戰後，略過了' });
  await expect(card).toBeVisible();
  const after = await saved(page);
  expect(after.story).toEqual([...before.story, 'after:crab']);
  expect(after.pending).toEqual([]);
  expect(after.crab).toEqual(before.crab);
  expect(after.hints).toContain('port:story:after:crab');
  // 看完：記號拿掉
  await card.click();
  await arrived(page, 'story');
  await finish(page);
  await expect(page.getByRole('button', { name: '播放巨蟹戰後', exact: true })).toBeVisible();
  await page.goBack();
  await arrived(page, 'port');
  // 重新進來不停在上次那一頁，直接翻到最新遇到的那隻
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /圖鑑館/ }).click();
  await arrived(page, 'codex');
  await expect(page.getByRole('button', { name: '巨獸', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: '潮甲巨蟹' })).toBeVisible();
});

test('全部打完：通知新被動，返回手勢先收通知，之後不再跳', async ({ page, site }) => {
  await enter(page, site, all);
  const notice = page.getByRole('dialog', { name: '學會新被動' });
  await expect(notice).toBeVisible();
  await expect(notice.getByRole('listitem')).toHaveCount(10);
  await expect(notice).toContainText('公會的編成');
  await expectTidy(page);
  await page.goBack();
  await expect(notice).toBeHidden();
  await arrived(page, 'codex');
  expect((await saved(page)).hints.filter(id => id.startsWith('codex:passive:'))).toHaveLength(10);
  for (let i = 0; i < 10; i++) {
    await shelf(page).nth(i).click();
    await expect(page.locator('.codex-stamp')).toHaveText('已討伐');
    await expect(page.locator('.codex-picture svg, .codex-window.live')).toHaveCount(1);
  }
  await page.goBack();
  await arrived(page, 'port');
});

for (const [width, height] of [[667, 375], [1280, 720]] as const) test(`圖鑑館在 ${width}×${height} 不擠`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { crab: beaten(1) });
  await shelf(page).first().click();
  await expectTidy(page);
  await page.getByRole('tab', { name: '招式' }).click();
  await expectTidy(page);
  await page.getByRole('button', { name: '劇情回顧' }).click();
  await expectTidy(page);
});
