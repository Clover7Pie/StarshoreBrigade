import type { Page } from '@playwright/test';
import { type BattleWindow, canPick, enter } from './battle-hand';
import { expectTidy } from './shell-audit';
import { arrived, expect, settled, test } from './shell-site';

test.describe.configure({ timeout: 180_000 });

const book = (page: Page) => page.getByRole('dialog', { name: '圖解規則' });
const tabs = (page: Page) => book(page).getByRole('tab');
const current = (page: Page) => book(page).getByRole('tabpanel');

/** 從港口的設定打開。 */
async function fromPort(page: Page, site: string) {
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 20_000 });
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await arrived(page, 'settings');
  await expectTidy(page);
  await page.getByRole('button', { name: '圖解規則' }).click();
  await arrived(page, 'rules');
}

test('港口打開：每一頁都讀得到內容，方向鍵和按鈕換頁，返回只關規則書', async ({ page, site }) => {
  await fromPort(page, site);
  await expect(tabs(page)).toHaveCount(20);
  await expect(current(page).getByRole('heading', { name: '配對' })).toBeVisible();
  await expectTidy(page);
  const names = ['配對', '連消', '防禦框', '追擊', '主動技', '護符', '援護斬', '換階', '牌陣', '重試'];
  for (const [i, name] of names.entries()) {
    await expect(tabs(page).nth(i)).toHaveAccessibleName(name);
    await expect(tabs(page).nth(i)).toHaveAttribute('aria-selected', 'true');
    await expect(current(page).locator('.rules-text')).toContainText('。');
    expect(await current(page).getByRole('list', { name: '示意的步驟' }).getByRole('listitem').count()).toBeGreaterThan(1);
    await expect(current(page).locator('.rules-stage').first()).toBeVisible();
    await page.keyboard.press('ArrowRight');
  }
  // 沒遇過的首領只有剪影。
  await expect(tabs(page).nth(19)).toHaveAccessibleName('還沒遇過的首領');
  await tabs(page).nth(19).click();
  await expect(current(page).locator('.rules-text')).toContainText('還沒遇過');
  await expect(current(page).locator('.rules-shadow')).toBeVisible();
  await expect(current(page).locator('.rules-stage')).toHaveCount(0);
  await expectTidy(page);
  await tabs(page).nth(9).click();
  await current(page).getByRole('button', { name: '上一頁' }).click();
  await expect(tabs(page).nth(8)).toHaveAttribute('aria-selected', 'true');
  // 左右滑換頁。
  const box = (await current(page).locator('.rules-window').boundingBox())!, y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * .7, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .3, y, { steps: 4 });
  await page.mouse.up();
  await expect(tabs(page).nth(9)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await arrived(page, 'settings');
  await expect(book(page)).toHaveCount(0);
});

test('遇過的首領有弱點、招式和示意', async ({ page, site }) => {
  const seen = { seen: true, wins: 0, ore: 0, core: 0 };
  await page.addInitScript(text => { if (location.protocol !== 'about:' && !localStorage.getItem('starshore.hunt.port.26')) localStorage.setItem('starshore.hunt.port.26', text); },
    JSON.stringify({ version: 26, team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'],
      ...Object.fromEntries(['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk', 'dragon', 'eclipse'].map(id => [id, seen])) }));
  await fromPort(page, site);
  for (let i = 10; i < 20; i++) {
    await tabs(page).nth(i).click();
    await expect(current(page).locator('.rules-facts')).toContainText('弱點');
    await expect(current(page).locator('.rules-chips li')).toHaveCount(4);
    await expect(current(page).locator('.rules-stage').first()).toBeVisible();
    await expectTidy(page);
  }
});

test('減少動態：改成分格靜態圖', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fromPort(page, site);
  const view = current(page).locator('.rules-window');
  await expect(view).toHaveAttribute('data-mode', 'still');
  expect(await view.locator('.rules-stage').count()).toBeGreaterThan(2);
  await expectTidy(page);
});

test('戰鬥打到一半打開：戰鬥停住，關掉回到同一局，選到的牌還在', async ({ page, site }) => {
  await enter(page, site);
  await canPick(page);
  await page.locator('.hc').first().press('Enter');
  const picked = page.locator('.hc[aria-pressed=true]');
  await expect(picked).toHaveCount(1);
  const id = await picked.getAttribute('data-id');
  const snapshot = () => page.evaluate(() => {
    const w = window as unknown as BattleWindow & { same?: unknown };
    w.same ??= w.battle.session;
    const state = w.battle.session.battle.state();
    return { same: w.same === w.battle.session, hand: state.rows[w.battle.seat]!.hand.map(card => card.id).join(), wave: state.wave, pick: w.battle.hand.picker.pick };
  });
  const before = await snapshot();
  await page.getByRole('button', { name: '暫停' }).click();
  await arrived(page, 'pause');
  await expectTidy(page);
  await page.getByRole('button', { name: '圖解規則' }).click();
  await arrived(page, 'rules');
  // 正在打的首領排在目錄最上面，直接翻到牠。
  await expect(tabs(page).first()).toHaveAccessibleName('潮甲巨蟹');
  await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true');
  await expect(current(page).getByRole('heading', { name: '潮甲巨蟹' })).toBeVisible();
  await expectTidy(page);
  // 方向鍵只翻書，不碰底下的手牌。
  await page.keyboard.press('ArrowRight');
  await expect(tabs(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await arrived(page, 'pause');
  await page.getByRole('button', { name: '繼續', exact: true }).click();
  await arrived(page, 'battle');
  expect(await snapshot()).toEqual(before);
  await expect(page.locator(`.hc[data-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
});
