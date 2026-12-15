import { expect, type Locator } from '@playwright/test';
import { test } from './site';

test('破浪斬補滿後可退回第二格，點招式名才出招一次', async ({ page }, testInfo) => {
  const touch = testInfo.project.use.hasTouch;
  const press = (button: Locator) => touch ? button.tap() : button.click();
  const button = (name: RegExp) => page.getByRole('button', { name });
  const cast = button(/^破浪斬/);
  const fire = button(/^手牌 2 火/);
  const second = button(/^費用格 2 /);
  const hint = page.getByRole('status');
  async function expectPreview(attack: number, time: number) {
    for (const name of [`攻擊 ${attack}`, '護甲 1', `耗時 ${time}`]) {
      await expect(page.getByRole('img', { name, exact: true })).toBeVisible();
    }
  }

  await page.goto('/demo.html');
  await expect(page.getByRole('checkbox', { name: '放滿費用直接出招' })).not.toBeChecked();
  await press(button(/^手牌 1 冰/));
  await press(fire);
  await press(button(/^手牌 3 火/));
  await expectPreview(9, 7);
  await expect(cast).toBeEnabled();
  await expect(hint).toContainText('已放滿');

  await press(second);
  await expect(cast).toBeDisabled();
  await expectPreview(7, 6);
  await expect(second).toHaveAccessibleName('費用格 2 空');
  await expect(fire).toBeEnabled();
  await expect(button(/^費用格 3 火/)).toBeEnabled();
  await press(fire);
  await expectPreview(9, 7);
  await expect(cast).toBeEnabled();

  if (touch) await cast.tap();
  else await cast.dblclick();
  await expect(hint).toContainText('已出招 · 破浪斬');
  await expect(cast).toBeDisabled();
  await expect(second).toBeDisabled();
});
