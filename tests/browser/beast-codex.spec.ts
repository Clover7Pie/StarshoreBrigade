import { expect, type Locator, type Page } from '@playwright/test';
import { bosses } from '../../src/hunt/roster';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

function controls(page: Page, touch: boolean | undefined) {
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const button = (text: string) => page.getByRole('button', { name: text, exact: true });
  const codex = page.getByRole('region', { name: '魔獸圖鑑' });
  const detail = codex.locator('.codexDetail');
  const beast = (id: string) => codex.locator('[data-go="codexBoss"][data-kind="' + id + '"]');
  const form = (i: number) => codex.locator('[data-go="codexForm"][data-form="' + i + '"]');
  return { press, button, codex, detail, beast, form };
}

test('舊檔勝場直接開放四階，尚無紀錄和未遭遇各自保留', async ({ page }, info) => {
  await page.addInitScript(() => {
    if (parent === window) localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
      crab: { wins: 3, skips: 1, best: 8, owned: true },
    }));
  });
  const { press, button, detail, beast, form } = controls(page, info.project.use.hasTouch);
  await page.goto('/');
  await press(button('魔獸圖鑑'));
  await expect(detail).toContainText('赤礁淺灘');
  await expect(detail).toContainText('赤潮劍');
  await expect(detail).toContainText('堅硬甲殼');
  await expect(detail.locator('.codexRecords dd')).toHaveText(['3 次', '尚無紀錄', '8 連', '尚無紀錄', '1 次']);
  const portraits = [];
  for (const i of [0, 1, 2, 3]) {
    await press(form(i));
    await expect(form(i)).toHaveAttribute('aria-pressed', 'true');
    await expect(detail.locator('.codexStage')).toContainText(bosses.crab.moves[i].title);
    portraits.push(await detail.locator('svg.beast').innerHTML());
  }
  expect(new Set(portraits).size).toBe(4);
  await press(beast('dragon'));
  await expect(detail.getByRole('heading', { name: '月冠白龍' })).toBeVisible();
  await expect(detail).toContainText('尚未遭遇');
  await expect(detail.getByText('月華劍')).toHaveCount(0);
  await expect(form(0)).toHaveCount(0);
  await press(button('討伐委託'));
  await expect(page.locator('.quest h2')).toContainText('潮甲巨蟹');
  await page.reload();
  await button('魔獸圖鑑').press('Enter');
  await expect(detail.locator('.codexRecords dd')).toHaveText(['3 次', '尚無紀錄', '8 連', '尚無紀錄', '1 次']);
});

test('首次討伐敗北開放基本資料，四階造型等待首勝', async ({ page }, info) => {
  await page.addInitScript(() => {
    if (parent === window) {
      localStorage.setItem('starshore.hunt.port.25', JSON.stringify({
        team: 2, manual: '2', party: ['chidori', 'chidori'],
      }));
      return;
    }
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(1) });
  });
  const { press, button, detail, form } = controls(page, info.project.use.hasTouch);
  const field = page.frameLocator('iframe');
  const play = (selector: string) => press(field.locator(selector));
  const idle = () => expect(field.locator('#training')).toBeEnabled();
  await page.goto('/');
  await press(button('出發討伐'));
  for (const wave of [1, 2]) {
    await play('#skipCast');
    await idle();
    for (const seat of [0, 1]) {
      const lane = '#lane' + seat;
      const cards = field.locator(lane + ' .card');
      for (let pair = 0; pair < 2; pair++) {
        await press(cards.nth(0));
        await press(cards.nth(1));
        await idle();
      }
      await play(lane + ' .accept');
      await idle();
    }
    if (wave === 2) await expect(field.locator('#advance')).toHaveText('回港結算');
    await play('#advance');
  }
  await expect(page.locator('.recap')).toContainText('討伐失敗');
  await press(button('魔獸圖鑑'));
  await expect(detail).toContainText('基本圖鑑');
  await expect(detail).toContainText('赤礁淺灘');
  await expect(detail).toContainText('弱點 雷');
  await expect(detail).toContainText('抗性 火');
  await expect(detail).toContainText('赤潮劍');
  await expect(detail).toContainText('堅硬甲殼');
  await expect(detail.locator('.codexRecords dd')).toHaveText(['0 次', '尚無紀錄', '尚無紀錄', '尚無紀錄', '0 次']);
  await expect(form(0)).toHaveCount(0);
});
