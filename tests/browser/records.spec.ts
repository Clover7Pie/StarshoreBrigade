import { expect, type Locator } from '@playwright/test';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

for (const [name, passive, retry] of [
  ['潮甲巨蟹', '堅硬甲殼', true], ['月冠白龍', '月光追擊', false],
] as const) {
  test(name + ' 重開保留素材與通關紀錄，夜月付血' + (retry ? '撤回後仍能無傷' : '吸回也不算無傷'), async ({ page }, info) => {
    // 兩排全暗，夜月在第二波施放狂暴並吸回所付的生命。
    await page.addInitScript(() => {
      if (parent === window) return;
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(3) });
      Math.random = () => .8;
    });
    const press = (button: Locator) => info.project.use.hasTouch ? button.tap() : button.click();
    const port = (text: string) => press(page.getByRole('button', { name: text, exact: true }));
    const at = (selector: string) => page.frameLocator('iframe').locator(selector);
    const play = (selector: string) => press(at(selector));
    const ready = () => expect(at('#training')).toBeEnabled();
    const deal = async () => {
      await play('#skipCast');
      await ready();
    };
    const sweep = async (seat: number) => {
      const lane = '#lane' + seat;
      const cards = at(lane + ' .card');
      await press(cards.nth(1));
      await press(cards.nth(2));
      await ready();
      if (await at(lane + ' .accept').isVisible()) {
        await play(lane + ' .accept');
        await ready();
      }
    };
    await page.goto('/');
    await press(page.getByRole('button', { name: new RegExp(name) }));
    await port('2 人');
    await port('夜月');
    await port('電腦隊友');
    await port('出發討伐');
    await deal();
    await sweep(0);
    await sweep(1);
    await expect(at('#cargo')).toContainText('1/3');
    await play('#retry');
    await ready();
    await play('#training');
    await play('#leave');
    const recap = page.locator('.recap');
    await expect(recap).toContainText('已回港');
    await expect(page.locator('.recipe b')).toHaveText(['＋1', '＋0']);
    await expect(recap).toContainText('基本圖鑑');
    await expect(recap).toContainText('尚無紀錄');
    await port('再次討伐');
    for (let wave = 1; wave <= 4; wave++) {
      await deal();
      if (wave === 2) {
        await play('#lane0 .active');
        await expect(at('#lane0 .hearts')).toHaveText('♥ 10');
        await ready();
        if (retry) {
          await play('#retry');
          await ready();
        }
      }
      await sweep(0);
      if (wave === 2) await expect(at('#lane0 .hearts')).toHaveText('♥ 12');
      if (!(await at('#advance').isVisible())) await sweep(1);
      await expect(at('#advance')).toBeVisible();
      const won = await at('#advance').textContent() === '回港結算';
      await play('#advance');
      if (won) break;
    }
    await expect(recap).toContainText('討伐成功');
    await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
    await expect(recap).toContainText('完整圖鑑');
    const fastest = retry ? '最快 4 波' : '最快 3 波';
    const flawless = retry ? '無傷 1 次' : '無傷 0 次';
    await expect(recap).toContainText(fastest);
    await expect(recap).toContainText(flawless);
    await page.reload();
    const details = page.locator('.quest');
    await expect(details).toContainText(name);
    await expect(details).toContainText('討伐 1 次');
    await expect(details).toContainText(fastest);
    await expect(details).toContainText(flawless);
    await expect(details).toContainText(passive + ' 再勝 2 次解鎖');
    await press(page.locator('.loot'));
    await expect(page.locator('.recipe b')).toHaveText(['4 / 3', '1 / 1']);
    await port('鍛造並裝備');
    await press(page.locator('#school'));
    await expect(page.locator('.mastery b')).toHaveText('5 點');
  });
}
