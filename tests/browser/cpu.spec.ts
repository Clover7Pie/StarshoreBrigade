import { expect, type Page } from '@playwright/test';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

async function setup(page: Page) {
  await page.addInitScript(() => {
    if (parent !== window) {
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(2) });
    } else if (!localStorage.getItem('starshore.hunt.port.21')) {
      localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
        team: 4, manual: '2', party: Array(4).fill('chidori'),
      }));
    }
  });
  await page.goto('/');
}

test('電腦席位各自選作戰風格，縮編、換角與重新開啟仍保留', async ({ page }, info) => {
  const press = (selector: string) => info.project.use.hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
  await setup(page);
  await expect(page.locator('#cpuStyle')).toBeHidden();
  const style = page.locator('#cpuStyle');
  for (const [seat, value] of [[1, 'guard'], [2, 'assault'], [3, 'support']] as const) {
    await press('[data-seat="' + seat + '"]');
    await style.selectOption(value);
    await expect(style).toHaveValue(value);
  }
  await press('[data-n="2"]');
  await page.reload();
  await press('[data-seat="1"]');
  await expect(style).toHaveValue('guard');
  await press('[data-hero="homura"]');
  await expect(style).toHaveValue('guard');
  await press('[data-n="4"]');
  await press('[data-seat="3"]');
  await expect(style).toHaveValue('support');
  await press('[data-seat="2"]');
  await expect(style).toHaveValue('assault');

  await press('[data-go="start"]');
  const battle = page.frameLocator('iframe');
  await expect(battle.locator('#lane1 .who')).toHaveAttribute('title', /防守作戰/);
  await expect(battle.locator('#lane2 .who')).toHaveAttribute('title', /強攻作戰/);
  await expect(battle.locator('#lane3 .who')).toHaveAttribute('title', /支援作戰/);
  await expect(battle.locator('#lane1 .who')).toHaveText(/手動/);
  await expect(battle.locator('#lane3 .who')).toHaveText(/電腦/);
  await expect(battle.locator('#lane3 .pairs')).toHaveText('✓');
});

test('手動選牌期間不交給電腦，取消後可交接並按目前手牌收招', async ({ page }, info) => {
  const press = (selector: string) => info.project.use.hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
  await setup(page);
  await press('[data-n="3"]');
  await press('[data-seat="1"]');
  await page.locator('#cpuStyle').selectOption('support');
  await press('[data-go="start"]');
  const battle = page.frameLocator('iframe');
  const lane = battle.locator('#lane1');
  const card = lane.locator('.card').nth(1);
  const who = lane.locator('.who');
  await expect(card).toBeEnabled();
  await expect(battle.locator('#rival')).not.toHaveClass(/running/);
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(who).toBeDisabled();
  await expect(lane.locator('.pairs')).toHaveText('◆◆');
  await card.click();
  await expect(who).toBeEnabled();
  await who.click();
  await expect(who).toHaveText(/電腦/);
  await expect(lane.locator('.pairs')).toHaveText('✓');
  await expect(lane.locator('.card')).toHaveCount(0);
  await expect(lane.locator('.hearts')).toHaveText('♥ 12');
});
