import type { Page } from '@playwright/test';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 只等狀態；雲端用軟體繪圖，時間放寬。
// 同一個檔案的測試分給兩個 worker 同時跑
test.describe.configure({ timeout: 120_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
type App = { starshore: { nav: { path: string[] } }; battle: { session: { battle: { state(): { wave: number; phase: string } } } } };

const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}') as { pending: string[]; story: string[]; crab: { wins: number; ore: number } }, key);
const path = (page: Page) => page.evaluate(() => (window as unknown as App).starshore.nav.path);
const panel = (page: Page) => page.locator('.results');
const armed = (page: Page) => expect(page.locator('.results[data-armed]')).toBeVisible({ timeout: 40_000 });
const open = (page: Page, site: string, kind: string, extra = '') => page.goto(`${site}&results=${kind}${extra}`);
const show = async (page: Page, site: string, kind: string, extra = '') => { await open(page, site, kind, extra); await armed(page); };
const button = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true });
/** 公告卡按鈕收點擊了才按。 */
const ok = async (page: Page, title: string) => {
  await expect(page.locator('.results-ribbon')).toHaveText(title, { timeout: 30_000 });
  await expect(page.locator('.results-card[data-armed]')).toBeVisible();
  await page.getByRole('button', { name: '好！' }).click();
};
/** 帶著一批打完還沒播的事件。 */
const seed = (page: Page, data: object) => page.addInitScript(([key, text]) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem(key!, text!);
  localStorage.setItem('starshore.hunt.results.replay', '1');
}, [key, JSON.stringify({ version: 26, team: 2, maxTeam: 4, scene: 'port', crab: { seen: true, wins: 1 }, ...data })]);
const enter = async (page: Page, site: string) => {
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
};
/** 劇情略過，看完前情點掉。 */
const skipStory = async (page: Page) => {
  await arrived(page, 'story');
  await page.getByRole('button', { name: '略過' }).click();
  await expect(page.locator('.story-recap')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();
};
/** 雪乃加入：略過召喚和自我介紹，停在最後那張卡。演出本身在 join-yukino.spec.ts。 */
const meet = async (page: Page) => {
  await arrived(page, 'summon');
  await page.getByRole('button', { name: '略過' }).click();
  await skipStory(page);
  await expect(page.locator('.results-ribbon')).toHaveText('夥伴加入！', { timeout: 30_000 });
};
const later = async (page: Page, name = '先不帶') => {
  await expect(page.locator('.results-card[data-armed]')).toBeVisible();
  await page.getByRole('button', { name }).click();
};

// 一場戰鬥換四種視窗大小量。尺寸自己指定，只要在一個專案跑。
for (const kind of ['win', 'record', 'forge', 'lose']) test(`${kind} 在四種尺寸都放得下`, async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, site, kind);
  for (const [width, height] of [[844, 390], [1280, 720], [568, 320], [1024, 768]] as const) {
    await page.setViewportSize({ width, height });
    // 介面跟著 resize 事件換比例，畫面忙的時候會晚一點
    await expect.poll(() => page.evaluate(() => Math.abs(Number(document.documentElement.style.getPropertyValue('--u')) - Math.max(1, Math.min(innerWidth / 844, innerHeight / 390))))).toBeLessThan(.001);
    // 戰鬥自己給螢幕閱讀器的那一行本來就藏在畫面外
    await expectTidy(page, { ignore: '.battle .sr' });
    // 右邊那一欄的東西不能擠出畫面，也不能互相壓到
    // 電腦忙的時候，改完視窗大小要等下一格畫面樣式才會跟上
    await expect.poll(() => page.evaluate(() => {
      const rows = [...document.querySelectorAll('.results-side > *')].map(el => el.getBoundingClientRect());
      return rows.filter((box, i) => box.top < -1 || box.bottom > innerHeight + 1 || i > 0 && box.top < rows[i - 1]!.bottom - 1).length;
    }), { message: `${width}×${height}`, timeout: 20_000 }).toBe(0);
    // 紀錄章不能蓋住它那一格的字
    expect(await page.evaluate(() => [...document.querySelectorAll('.results-stat:has(> .results-record)')].filter(stat => {
      const stamp = stat.querySelector('.results-record')!.getBoundingClientRect(), label = stat.querySelector('small, p')!.getBoundingClientRect();
      return stamp.bottom > label.top + 5;
    }).length), `${width}×${height}`).toBe(0);
  }
});

test('勝利顯示隊伍、數字、戰利品；戰鬥的手牌和按鈕收起來', async ({ page, site }) => {
  await show(page, site, 'win');
  await expect(panel(page).getByRole('heading', { name: '討伐成功！' })).toBeVisible();
  await expect(panel(page).locator('.results-face')).toHaveCount(4);
  await expect(panel(page).getByRole('img', { name: '潮甲，3 個' })).toBeVisible();
  await expect(panel(page).getByRole('img', { name: '赤潮核心，1 個' })).toBeVisible();
  await expect(panel(page).getByText('首次討伐！')).toBeVisible();
  await expect(panel(page).getByText('新紀錄！')).toHaveCount(0);
  await expect(button(page, '去鍛造')).toHaveCount(0);
  await expect(page.locator('.battle .hand').first()).toBeHidden();
  await expect(page.locator('.battle .acts')).toBeHidden();
});

test('破紀錄和無傷特別標示', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await show(page, site, 'record');
  await expect(panel(page).getByText('新紀錄！')).toHaveCount(3);
  await expect(panel(page).getByText('無傷', { exact: true })).toBeVisible();
});

test('點一下全部顯示，而且那一下不會按到按鈕', async ({ page, site }) => {
  await open(page, site, 'forge');
  await expect(panel(page)).toBeVisible({ timeout: 40_000 });
  // 同一瞬間點兩下「去鍛造」：按鈕出現完之前只讓東西全部出現
  const state = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('.results')!, go = root.querySelector<HTMLButtonElement>('[data-act=forge]')!;
    go.click(); go.click();
    return { armed: 'armed' in root.dataset, running: root.getAnimations({ subtree: true }).length };
  });
  expect(state).toEqual({ armed: false, running: 0 });
  await armed(page);
  expect(await path(page)).toEqual(['title', 'battle']);
});

test('沒點的話約兩秒全部出現', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await open(page, site, 'record');
  await expect(panel(page)).toBeVisible({ timeout: 40_000 });
  const longest = await panel(page).evaluate(el => Math.max(...el.getAnimations({ subtree: true }).map(animation => Number(animation.effect!.getComputedTiming().endTime))));
  expect(longest).toBeGreaterThan(1000);
  expect(longest).toBeLessThanOrEqual(2000);
});

test('減少動態時沒有任何動畫，內容直接出現', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, site, 'record');
  expect(await panel(page).evaluate(el => el.getAnimations({ subtree: true }).filter(a => Number(a.effect!.getComputedTiming().endTime) > 50).length)).toBe(0);
});

test('首次打贏回港口：戰後對話、夥伴加入、解鎖依序', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, site, 'win');
  await button(page, '回港口').click();
  await skipStory(page);
  await meet(page);
  await later(page, '先回港口');
  await ok(page, '新的討伐！');
  await arrived(page, 'port');
  expect(await path(page)).toEqual(['title', 'port']);
});

test('去鍛造', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, site, 'forge');
  await button(page, '去鍛造').click();
  await skipStory(page);
  await meet(page);
  await later(page);
  await arrived(page, 'forge');
});

test('再打一次開一場新的戰鬥', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, site, 'win');
  await button(page, '再打一次').click();
  await skipStory(page);
  await meet(page);
  await later(page);
  await ok(page, '新的討伐！');
  await arrived(page, 'battle');
  await expect(panel(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as unknown as App).battle.session.battle.state().phase)).toBe('play');
});

test('失敗：誰倒下、一句建議，重試這波回到戰鬥', async ({ page, site }) => {
  await show(page, site, 'lose');
  await expect(panel(page).getByRole('heading', { name: '重整旗鼓！' })).toBeVisible();
  await expect(panel(page).locator('.results-crew .down')).toHaveCount(1);
  await expect(panel(page).locator('.results-advice')).toContainText('護符');
  await button(page, '重試這波').click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator('.battle .hand').first()).toBeVisible({ timeout: 20_000 });
  expect(await path(page)).toEqual(['title', 'battle']);
});

test('只用鍵盤：焦點在主按鈕上，Enter 走完整個流程', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, site, 'lose');
  await expect(button(page, '重試這波')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(button(page, '從頭再打')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(button(page, '回港口')).toBeFocused();
  await page.keyboard.press('Enter');
  await arrived(page, 'port');
});

test('公告卡接著公告卡：沒有劇本的戰後事件在同一張面板上換', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await seed(page, { pending: ['unlock:stone', 'after:eclipse', 'unlock:forest'] });
  await enter(page, site);
  await ok(page, '新的討伐！');
  await ok(page, '討伐紀錄');
  await ok(page, '新的討伐！');
  await expect(page.locator('.results-card')).toHaveCount(0);
  expect((await saved(page)).pending).toEqual([]);
});

test('夥伴加入卡用一句話介紹主動技', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await open(page, site, 'join');
  await meet(page);
  await expect(page.locator('.results-card')).toContainText('手上每張冰牌，多守一張', { timeout: 30_000 });
  await expect(page.locator('.results-card')).not.toContainText('＋');
});

test('沒加 &save 的檢視入口不動玩家的補播記號', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.addInitScript(() => localStorage.setItem('starshore.hunt.results.replay', '1'));
  await open(page, site, 'join');
  await meet(page);
  await later(page, '先回港口');
  await ok(page, '新的討伐！');
  await expect(page.locator('.results-card')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('starshore.hunt.results.replay'))).toBe('1');
});

/** 讓戰後劇情的程式載不下來。 */
const breakStory = (page: Page) => page.route('**/*.js', async route => {
  const response = await route.fetch();
  if ((await response.text()).includes('航道重新開通')) return route.abort();
  await route.fulfill({ response });
});

test('結算上劇情沒載到：說一句話，按鈕還能按', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await breakStory(page);
  await show(page, site, 'win');
  await button(page, '回港口').click();
  await expect(panel(page).getByRole('alert')).toContainText('再按一次');
  await panel(page).getByRole('alert').evaluate(el => el.remove());
  await button(page, '再打一次').click();
  await expect(panel(page).getByRole('alert')).toContainText('再按一次');
});

test('公告卡接劇情沒載到：說一句話，「好！」還能按', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await breakStory(page);
  await seed(page, { pending: ['unlock:stone', 'after:crab'] });
  await enter(page, site);
  await ok(page, '新的討伐！');
  const card = page.locator('.results-card');
  await expect(card.getByRole('alert')).toContainText('再按一次');
  await card.getByRole('alert').evaluate(el => el.remove());
  await page.getByRole('button', { name: '好！' }).click();
  await expect(card.getByRole('alert')).toContainText('再按一次');
});

test('公告卡只用鍵盤也能看完', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, site, 'join', '&save');
  await arrived(page, 'summon');
  await page.keyboard.press('Escape');
  await arrived(page, 'story');
  await page.keyboard.press('Escape');
  await expect(page.locator('.story-recap')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.results-ribbon')).toHaveText('夥伴加入！', { timeout: 30_000 });
  await expectTidy(page);
  for (const [title, main] of [['夥伴加入！', '帶她出戰'], ['新的討伐！', '好！']] as const) {
    await expect(page.locator('.results-ribbon')).toHaveText(title);
    await expect(page.locator('.results-card[data-armed]')).toBeVisible();
    await expect(page.getByRole('button', { name: main })).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.results-card')).toHaveCount(0);
  await arrived(page, 'port');
  expect((await saved(page)).pending).toEqual([]);
});

test('正式網址沒有 ?debug，走進港口也會接著播', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key]) => {
    if (localStorage.getItem(key!)) return;
    localStorage.setItem(key!, JSON.stringify({ version: 26, team: 2, maxTeam: 4, scene: 'port', story: ['prologue', 'before:crab'],
      crab: { seen: true, wins: 1, ore: 3, core: 1 }, pending: ['after:crab', 'join:yukino', 'unlock:stone'] }));
    localStorage.setItem('starshore.hunt.results.replay', '1');
  }, [key]);
  await page.goto(site.replace('?debug', ''));
  await arrived(page, 'title');
  expect(await page.evaluate(() => 'starshore' in window)).toBe(false);
  await page.getByRole('button', { name: '開始冒險' }).click();
  await arrived(page, 'story');
  await skipStory(page);
  await expect.poll(async () => (await saved(page)).pending).toEqual(['join:yukino', 'unlock:stone']);
});

test('中途關掉頁面，下次走進港口從沒播完的那一件接著播', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key]) => {
    if (!localStorage.getItem(key!)) localStorage.setItem(key!, JSON.stringify({ version: 26, team: 2, maxTeam: 4, scene: 'port',
      crab: { seen: true, wins: 1, ore: 3, core: 1 }, pending: ['after:crab', 'join:yukino', 'unlock:stone'] }));
    // 打贏時留下的記號；播完會清掉
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('starshore.hunt.results.replay', '1'); }
  }, [key]);
  const enter = async () => {
    await page.goto(site);
    await arrived(page, 'title');
    await page.getByRole('button', { name: '開始冒險' }).click();
  };
  await enter();
  // 劇情演到一半就重新整理：還沒看完，要從頭接
  await arrived(page, 'story');
  await enter();
  await skipStory(page);
  await meet(page);
  expect((await saved(page)).pending).toEqual(['join:yukino', 'unlock:stone']);
  await enter();
  await meet(page);
  await later(page, '先回港口');
  await expect(page.locator('.results-ribbon')).toHaveText('新的討伐！');
  await enter();
  await ok(page, '新的討伐！');
  await expect(page.locator('.results-card')).toHaveCount(0);
  expect(await saved(page)).toMatchObject({ pending: [], story: ['after:crab', 'join:yukino'] });
  // 全部播完後再開不會再跳
  await enter();
  await arrived(page, 'port');
  await page.waitForTimeout(800);
  expect(await path(page)).toEqual(['title', 'port']);
});

test('按返回離開公告卡，不會馬上又跳出來', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, site, 'join', '&save');
  await meet(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('.results-card')).toHaveCount(0);
  await arrived(page, 'port');
  await page.waitForTimeout(800);
  expect(await path(page)).toEqual(['title', 'port']);
  expect((await saved(page)).pending).toEqual(['join:yukino', 'unlock:stone']);
});

test('停在結算畫面就關掉頁面，下次走進港口照樣補播', async ({ page, site, isMobile }) => {
  test.skip(isMobile);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, site, 'win', '&save');
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await skipStory(page);
  await meet(page);
  await later(page, '先回港口');
  await ok(page, '新的討伐！');
  expect((await saved(page)).crab).toMatchObject({ wins: 1, ore: 3 });
});
