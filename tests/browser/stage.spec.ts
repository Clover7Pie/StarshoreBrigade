import { expect, type Locator } from '@playwright/test';
import { test } from './site';

test('同一波換三種演出再試，牌序、提示、傷害和落敗結果一致', async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(1) });
  });
  const press = (target: Locator) => info.project.use.hasTouch ? target.tap() : target.click();
  const battle = page.frameLocator('iframe');
  const play = (selector: string) => press(battle.locator(selector));
  const idle = () => expect(battle.locator('#training')).toBeEnabled();
  await page.goto('/');
  await press(page.locator('[data-n="2"]'));
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-go="start"]'));
  await play('#skipCast');
  const endWave = async () => {
    for (const seat of [0, 1]) {
      const row = battle.locator('#lane' + seat);
      for (let i = 0; i < 2; i++) {
        await press(row.locator('.card').first());
        await press(row.locator('.card').nth(1));
        await idle();
      }
      await press(row.locator('.accept'));
    }
    await expect(battle.locator('#advance')).toBeVisible();
  };
  // 兩排都僅消掉前四張，第二波結束會倒下，尚可重試。
  await idle();
  await endWave();
  await play('#advance');
  await play('#skipCast');
  const results = [];
  for (const label of ['完整演出', '快速演出', '簡化特效']) {
    await idle();
    await play('#book');
    const mode = battle.getByRole('combobox', { name: '演出模式' });
    await expect(mode).toBeVisible();
    await mode.selectOption({ label });
    await play('#guidebook form button');
    await press(battle.getByRole('button', { name: '試看怒潮崩岸' }));
    await idle();
    const deal = await battle.locator('.card').evaluateAll(cards => cards.map(c => c.getAttribute('aria-label')));
    const hint = await battle.locator('#tip').textContent();
    await endWave();
    await expect(battle.locator('#advance')).toHaveText('回港結算');
    const summary = await battle.locator('#dh, .message, .hearts, #tip').allTextContents();
    results.push({ deal, hint, summary });
    if (label !== '簡化特效') await play('#retry');
  }
  expect(results[1]).toEqual(results[0]);
  expect(results[2]).toEqual(results[0]);
  await play('#advance');
  await expect(page.locator('.recap')).toContainText('失敗');
});

for (const [id, place, name, first, final] of [
  ['crab', '赤礁淺灘', '潮甲巨蟹', '雙鉗交擊', '怒潮崩岸'],
  ['dragon', '月冠海崖', '月冠白龍', '翼掃', '月蝕咆哮'],
]) {
  test(name + '四人試招顯示戰場、階段及全隊範圍，返回後四排皆能選牌', async ({ page }, info) => {
    const press = (target: Locator) => info.project.use.hasTouch ? target.tap() : target.click();
    await page.goto('/');
    await press(page.locator('.bossCard[data-kind="' + id + '"]'));
    await press(page.locator('[data-n="4"]'));
    await press(page.locator('#teamMode'));
    await press(page.locator('[data-go="start"]'));
    const battle = page.frameLocator('iframe');
    const skip = () => press(battle.locator('#skipCast'));
    const scene = (form: string, title: string) => battle.getByRole('img', {
      name: new RegExp(place + '.*' + name + '.*' + form + '.*' + title + '.*全隊'),
    });
    await skip();
    await expect(scene('Ⅰ', first)).toBeVisible();
    await press(battle.getByRole('button', { name: '試看' + final }));
    await expect(scene('Ⅳ', final)).toBeVisible();
    await skip();
    await expect(scene('Ⅰ', first)).toBeVisible();
    for (let seat = 0; seat < 4; seat++) {
      const card = battle.getByRole('group', { name: (seat + 1) + 'P 配對手牌' }).getByRole('button').first();
      await press(card);
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      await press(card);
    }
  });
}
