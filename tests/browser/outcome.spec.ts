import { expect } from '@playwright/test';
import { test } from './site';
import { controls, start } from './controls';

test('自抽先死會復活，白龍致死後可重新開局', async ({ page }, info) => {
  await start(page, { revives:1, player:{ hp:1, hand:['暗',...Array(7).fill('火')] },
    dragon:{ hp:1, intent:3, hand:Array(7).fill('冰') }, draws:Array(20).fill('冰') });
  const { card, press, cast, player, dragon, rows, button } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  await expect(rows.first()).toContainText('自抽倒下');
  await expect(rows.first()).toContainText('復活');
  await expect(player).toContainText('復活 0');
  await expect(player).toContainText('6 / 6');
  await expect(dragon).toContainText('1 / 60');
  await press(button(/^凝氣/));
  await press(button(/^等待/));
  await expect(rows.last()).toContainText('白龍攻擊倒下');
  await expect(rows.last()).toContainText('討伐失敗');
  await expect(button(/^等待/)).toBeDisabled();
  await press(button('重新開局'));
  await expect(rows).toHaveCount(0);
  await expect(player).toContainText('復活 1');
  await expect(button(/^等待/)).toBeEnabled();
});

test('白龍歸零不反擊，勝利後重新開局', async ({ page },info) => {
  await start(page,{ player:{ time:5, hand:['物'] }, dragon:{ hp:1, hand:Array(7).fill('暗') } });
  const { card, press, cast, dragon, rows, button } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('討伐成功');
  await expect(dragon).toContainText('0 / 60');
  await expect(button(/^等待/)).toBeDisabled();
  await press(button('重新開局'));
  await expect(rows).toHaveCount(0);
  await expect(dragon).toContainText('1 / 60');
});

test('白龍攻擊倒下後復活，重開恢復原來的復活次數', async ({ page },info) => {
  await start(page, { player:{ hp:1, hand:Array(7).fill('冰') }, draws:Array(20).fill('火') });
  const { press, player, rows, button } = controls(page, info.project.use.hasTouch);
  await press(button(/^等待/));
  await expect(rows.last()).toContainText('白龍攻擊倒下 · 復活至 6 血 · 重抽 火火');
  await expect(player).toContainText('復活 1');
  await expect(player).toContainText('2 / 7');
  await press(button('重新開局'));
  await expect(player).toContainText('復活 2');
  await expect(player).toContainText('7 / 7');
  await expect(rows).toHaveCount(0);
});
