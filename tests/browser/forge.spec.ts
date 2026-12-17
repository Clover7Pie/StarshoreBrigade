import { expect, type Locator } from '@playwright/test';
import { test } from './site';
import { attackPath } from '../../src/hunt/attack-path';

test.use({ reducedMotion: 'reduce' });

const blades = [
  ['crab', '赤潮劍', '並斬', '潮甲巨蟹', '潮甲', '赤潮核心', 0, 1],
  ['dragon', '月華劍', '穿月', '月冠白龍', '月鱗', '月華核心', 0, 2],
  ['lava', '煉獄劍', '獄炎', '熔獄炎蜥', '熔晶', '煉獄核心', 0, 3],
  ['frost', '霜鏡劍', '鏡花', '霜鏡九尾狐', '冰尾', '霜鏡核心', 0, 17],
  ['forest', '翠森劍', '森羅', '森冠巨鹿', '森角', '翠森核心', 1, 3],
  ['thunder', '天雷劍', '雷火', '雷鳴天鵬', '雷羽', '天雷核心', 2, 0],
  ['sand', '金沙劍', '破砂', '金沙帝蠍', '金螯', '金沙核心', 8, 11],
  ['silk', '幽蛛劍', '影縛', '幽絲蛛后', '幽絲', '幽蛛核心', 3, 2],
  ['stone', '玄武劍', '震嶽', '蒼岩玄龜', '岩甲', '玄武核心', 1, 2],
  ['eclipse', '蝕日劍', '日月', '蝕日魔狼', '黑鬃', '蝕日核心', 0, 1],
] as const;

test('新進度可查十份鍛造配方，在同一手牌切換旅劍與全部劍技', async ({ page }, info) => {
  const press = (btn: Locator) => info.project.use.hasTouch ? btn.tap() : btn.click();
  await page.goto('/');
  await press(page.getByRole('button', { name: '武器工坊' }));
  const shelf = page.getByRole('group', { name: '選擇武器' });
  await expect(shelf.getByRole('button')).toHaveCount(11);
  for (const [, name, art, source, ore, core] of blades) {
    await press(shelf.getByRole('button', { name: new RegExp(name) }));
    await expect(page.locator('.craft')).toContainText(art);
    await expect(page.locator('.craft')).toContainText(source);
    await expect(page.locator('.recipe')).toContainText(ore);
    await expect(page.locator('.recipe')).toContainText(core);
    await expect(page.locator('.recipe b')).toHaveText(['0 / 3', '0 / 1']);
    await expect(page.getByRole('button', { name: '同牌試劍' })).toBeInViewport({ ratio: .95 });
  }
  await press(page.getByRole('button', { name: '同牌試劍' }));
  const rack = page.getByRole('group', { name: '試用武器' });
  await expect(rack.getByRole('button')).toHaveCount(11);
  await press(rack.getByRole('button', { name: /星岸旅劍/ }));
  const cards = page.getByRole('group', { name: '試劍手牌' }).getByRole('button');
  const hand = await cards.evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')));
  for (const [, name, art] of blades) {
    const choice = rack.getByRole('button', { name: new RegExp(name) });
    await expect(choice).toBeInViewport({ ratio: .95 });
    await expect(choice).toContainText(art);
    await press(choice);
    await expect(page.locator('#tech')).toHaveText(art);
    await expect(page.locator('#instruction')).toBeInViewport({ ratio: .95 });
    expect(await cards.evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')))).toEqual(hand);
  }
  await press(page.getByRole('button', { name: '回工坊' }));
  await expect(page.locator('#worn')).toContainText('星岸旅劍');
  await expect(page.locator('.recipe b')).toHaveText(['0 / 3', '0 / 1']);
});

// 每組席位拿到相同的 18 張火冰雷暗循環牌。回港用 1P 的實戰手牌逐把重現起手。
for (const group of [blades.slice(0, 4), blades.slice(4, 8), blades.slice(8)]) {
  const names = group.map(([, name]) => name);
  test(names.join('、') + ' 各扣一次材料，實戰與同牌試劍皆能起手', async ({ page }, info) => {
    const team = group.length;
    const deck = Array<number>(team * 30).fill(0);
    const { dest } = attackPath({ id: 'pincer', size: 18, baseSize: 18, bonus: 0 }, team, deck.length);
    for (const slots of dest) slots.forEach((slot, i) => deck[slot] = i % 4);
    const stock = Object.fromEntries(group.map(([id]) => [id, { ore: 4, core: 2 }]));
    await page.addInitScript(({ team, deck, stock }) => {
      if (parent === window) {
        const key = 'starshore.hunt.port.25';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
          ...stock, team, manual: '234'.slice(0, team - 1), party: Array(4).fill('homura'),
        }));
      } else {
        Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
          if (bytes.length === deck.length) bytes.set(deck);
          return bytes;
        } });
      }
    }, { team, deck, stock });
    const press = (btn: Locator) => info.project.use.hasTouch ? btn.tap() : btn.click();
    const port = (name: string) => press(page.getByRole('button', { name, exact: true }));
    await page.goto('/');
    for (const [i, name] of names.entries()) {
      await press(page.getByRole('group', { name: '選擇席位' }).getByRole('button').nth(i));
      await port('武器工坊');
      const shelf = page.getByRole('group', { name: '選擇武器' });
      await press(shelf.getByRole('button', { name: new RegExp(name) }));
      await expect(page.locator('.recipe b')).toHaveText(['4 / 3', '2 / 1']);
      await port('鍛造並裝備');
      await expect(page.locator('.recipe b')).toHaveText(['1', '1']);
      await expect(page.locator('#worn')).toContainText(name);
      await port('返回委託');
    }
    await page.reload();
    await port('劍術道場');
    await expect(page.locator('.mastery b')).toHaveText((team * 6) + ' 點');
    await port('返回委託');
    await port('出發討伐');
    const battle = page.frameLocator('iframe');
    await press(battle.locator('#skipCast'));
    await expect(battle.locator('#training')).toBeEnabled();
    for (const [i, [, , art, , , , a, b]] of group.entries()) {
      const row = battle.locator('#lane' + i + ' .card');
      await press(row.nth(a));
      await expect(row.nth(b)).toHaveAccessibleName(new RegExp('可用' + art));
      await press(row.nth(b));
      await expect(battle.locator('#training')).toBeEnabled();
      await expect(row).toHaveCount(16);
      await press(row.first());
      await expect(row.nth(1)).not.toHaveAccessibleName(/可用/);
    }
    await press(battle.locator('#training'));
    await press(battle.locator('#leave'));
    await port('實戰試劍');
    const rack = page.getByRole('group', { name: '試用武器' });
    const hand = page.getByRole('group', { name: '試劍手牌' }).getByRole('button');
    for (const [, name, art, , , , a, b] of group) {
      const sword = rack.getByRole('button', { name: new RegExp(name) });
      await press(sword);
      await press(hand.nth(a));
      await expect(hand.nth(b)).toHaveAccessibleName(new RegExp('可用' + art));
      await press(hand.nth(b));
      await expect(sword).toContainText('1 連');
    }
  });
}
