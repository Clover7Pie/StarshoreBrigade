import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './site';

const saveKey = 'starshore.hunt.port.25';
const oldKey = 'starshore.hunt.port.21';
const seed = {
  team: 4, maxTeam: 4, manual: '24', party: ['chidori', 'chidori', 'chidori', 'chidori'],
  wear: 'crab', crab: { owned: true, wins: 3 }, dragon: { owned: true, wins: 3 },
};
test.use({ reducedMotion: 'reduce' });

async function setup(page: Page, denied = false) {
  await page.addInitScript(({ seed, oldKey, denied }) => {
    if (parent !== window) {
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(2) });
      return;
    }
    if (!localStorage.getItem(oldKey)) localStorage.setItem(oldKey, JSON.stringify(seed));
    if (denied) Storage.prototype.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); };
  }, { seed, oldKey, denied });
  await page.goto('/');
}

function port(page: Page, touch = false) {
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const at = (selector: string) => page.locator(selector);
  const panel = at('#teamPresetsDialog');
  const row = (slot: number) => panel.locator('[data-preset="' + slot + '"]');
  const member = (n: number) => press(at('[data-seat="' + n + '"]'));
  const open = async () => {
    await press(at('#teamPresets'));
    await expect(panel).toBeVisible();
  };
  const store = async (slot: number, name: string) => {
    await row(slot).locator('input').fill(name);
    await press(row(slot).getByRole('button', { name: '儲存目前編成' }));
  };
  const load = (slot: number) => press(row(slot).getByRole('button', { name: '套用編成' }));
  const close = () => press(panel.getByRole('button', { name: '返回' }));
  return { at, press, panel, row, member, open, store, load, close };
}

test('五組可分別命名、儲存、切換、更新和重開，舊隊伍先保留在第一組', async ({ page }, info) => {
  const { at, press, panel, row, member, open, store, load, close } = port(page, info.project.use.hasTouch);
  await setup(page);
  await press(at('[data-n="2"]'));
  await open();
  await expect(row(1).locator('input')).toHaveValue('隊伍 1');
  await expect(row(2).getByRole('button', { name: '套用編成' })).toBeDisabled();
  await load(1);
  await expect(at('[data-seat]')).toHaveCount(4);
  await expect(at('#worn')).toContainText('赤潮劍');
  await expect(at('[data-seat="1"]')).toContainText('2P 手動');
  await expect(at('#teamPresets')).toBeFocused();

  const entries = [
    ['港口先鋒', 2, 'homura', '焰華', 'guard'],
    ['星霜二席', 3, 'yukino', '雪乃', 'support'],
    ['四席同巡', 4, 'chidori', '千鳥', 'assault'],
    ['荒原警戒', 2, 'yozuki', '夜月', 'balanced'],
    ['<潮汐>後援', 3, 'homura', '焰華', 'support'],
  ] as const;
  for (const [index, [name, team, hero, , style]] of entries.entries()) {
    await press(at('[data-n="' + team + '"]'));
    await member(1);
    await press(at('[data-hero="' + hero + '"]'));
    await at('#cpuStyle').selectOption(style);
    await open();
    if (!info.project.use.hasTouch && index === 0) {
      const nameField = row(1).locator('input');
      await nameField.fill(name);
      await nameField.press('Enter');
      await expect(panel.getByRole('status')).toContainText(name);
    } else {
      await store(index + 1, name);
    }
    await close();
  }
  await page.reload();
  for (const [index, [name, team, , label, style]] of entries.entries()) {
    await open();
    await expect(row(index + 1).locator('input')).toHaveValue(name);
    await load(index + 1);
    await expect(at('[data-seat]')).toHaveCount(team);
    await expect(at('[data-seat="1"]')).toContainText(label);
    await member(1);
    await expect(at('#cpuStyle')).toHaveValue(style);
  }
  await open();
  await store(2, '新版星霜');
  await close();
  await page.reload();
  await open();
  for (const [index, [name]] of entries.entries()) {
    await expect(row(index + 1).locator('input')).toHaveValue(index === 1 ? '新版星霜' : name);
  }
});

test('存檔遭拒時可在當前頁面套用預設，關閉或重開後保留舊版原檔', async ({ page }, info) => {
  const { at, press, panel, row, open, store, load } = port(page, info.project.use.hasTouch);
  await setup(page, true);
  await press(at('[data-n="2"]'));
  await open();
  await store(2, '本次有效');
  await expect(panel.getByRole('status')).toContainText('僅本次有效');
  await load(1);
  await expect(at('[data-seat]')).toHaveCount(4);
  await open();
  await load(2);
  await expect(at('[data-seat]')).toHaveCount(2);
  await expect(at('#saveState')).toContainText('僅本次有效');
  await page.reload();
  await open();
  await expect(row(2).getByRole('button', { name: '套用編成' })).toBeDisabled();
  expect(await page.evaluate(key => localStorage.getItem(key), saveKey)).toBeNull();
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).team, oldKey)).toBe(4);
});

test('縮編後仍能從預設帶回四席配裝與操作，出發不沿用前場充能', async ({ page }, info) => {
  const { at, press, member, open, store, load, close } = port(page, info.project.use.hasTouch);
  await setup(page);
  const equip = async (weapon: string, passive: string) => {
    await press(at('#worn'));
    await press(at('[data-go="preview"][data-kind="' + weapon + '"]'));
    await press(at('#content .primary'));
    if (await at('#quests').getAttribute('aria-pressed') !== 'true') await press(at('#quests'));
    await press(at('#passiveSlot'));
    await press(at('#passivePicker button[value="' + passive + '"]'));
    await expect(at('#passivePicker')).toBeHidden();
  };
  await equip('crab', 'crab');
  await member(1);
  await equip('crab', 'crab');
  await member(3);
  await equip('dragon', 'dragon');
  await press(at('[data-hero="homura"]'));
  await equip('crab', 'crab');
  await press(at('[data-hero="chidori"]'));
  await at('#cpuStyle').selectOption('support');
  await press(at('[data-n="2"]'));
  await open();
  await store(4, '接替陣容');
  await close();
  await press(at('[data-n="4"]'));
  await member(3);
  await press(at('[data-hero="yukino"]'));
  await at('#cpuStyle').selectOption('guard');
  await open();
  await load(4);
  await expect(at('[data-seat]')).toHaveCount(2);
  await press(at('[data-n="4"]'));
  await member(3);
  await expect(at('[data-seat="3"]')).toContainText('4P 手動');
  await expect(at('#worn')).toContainText('月華劍');
  await expect(at('#passiveSlot')).toContainText('月光追擊');
  await expect(at('#cpuStyle')).toHaveValue('support');
  await press(at('[data-hero="homura"]'));
  await expect(at('#worn')).toContainText('赤潮劍');
  await expect(at('#passiveSlot')).toContainText('堅硬甲殼');
  await press(at('[data-hero="chidori"]'));
  await press(at('#seatMode'));
  await open();
  await store(4, '四席接替');
  await close();

  const battle = page.frameLocator('iframe');
  const b = (selector: string) => battle.locator(selector);
  const launch = async () => {
    await press(at('[data-go="start"]'));
    await expect(b('#lane3 .who')).toHaveText(/電腦/);
    await expect(b('#lane3 .who')).toHaveAttribute('title', /月華劍.*支援作戰/);
    await expect(b('#rival')).not.toHaveClass(/running/);
  };
  await launch();
  await expect(b('#lane3 .pairs')).toHaveText('✓');
  await press(b('#book'));
  await expect(b('#activeRule')).toContainText('月光追擊');
  await expect(b('#activeRule')).toContainText('堅硬甲殼');
  await press(b('#guidebook button'));
  const cards = b('#lane0 .card');
  await press(cards.nth(1));
  await press(cards.nth(2));
  await expect(b('#lane0 .active')).toContainText('20 / 20');
  const peers = await b('#lane3 .pairs').textContent();
  await press(b('#lane3 .who'));
  await expect(b('#lane3 .who')).toHaveText(/手動/);
  await expect(b('#lane3 .pairs')).toHaveText(peers!);
  await press(b('#training'));
  await press(b('#leave'));
  await press(at('#quests'));
  await open();
  await load(4);
  await launch();
  await expect(b('#lane0 .hearts')).toHaveText('♥ 12');
  await expect(b('#lane0 .active')).toContainText('12 / 20');
});
