import { expect, type Locator } from '@playwright/test';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

test('從白龍改接巨蟹，出發、下招、回港報酬與再出發都對應所選委託', async ({ page }, info) => {
  const press = (button: Locator) => info.project.use.hasTouch ? button.tap() : button.click();
  const port = (selector: string) => press(page.locator(selector));
  const battle = page.frameLocator('iframe');
  const play = (selector: string) => press(battle.locator(selector));
  await page.goto('/');
  await port('#teamMode');

  for (const [name, weak, resist, core, blade, move, fifth] of [
    ['月冠白龍', '火', '雷', '月華核心', '月華劍', '翼掃', '星'],
    ['潮甲巨蟹', '雷', '火', '赤潮核心', '赤潮劍', '雙鉗交擊', '潮'],
  ]) {
    await press(page.getByRole('button', { name: new RegExp(name) }));
    const detail = page.locator('.quest');
    await expect(detail).toContainText('弱點 ' + weak);
    await expect(detail).toContainText('抗性 ' + resist);
    await expect(detail).toContainText(core);
    await expect(detail).toContainText(blade);
    for (const label of ['出發討伐', '再次討伐']) {
      await press(page.getByRole('button', { name: label, exact: true }));
      await play('#skipCast');
      await expect(battle.locator('#training')).toBeEnabled();
      await expect(battle.locator('#stage')).toHaveAccessibleName(name + '討伐戰');
      await play('#field');
      await expect(battle.locator('#zoomText')).toContainText('下一招' + move);
      await play('#gridDialog form button');
      await play('#book');
      await expect(battle.locator('#suitRule')).toContainText('「' + fifth + '」牌');
      await play('#guidebook form button');
      await play('#training');
      await play('#leave');
      await expect(page.locator('.recap')).toContainText(name);
      await expect(page.locator('.recap')).toContainText(core);
    }
    await press(page.getByRole('button', { name: '返回委託' }));
  }
});
