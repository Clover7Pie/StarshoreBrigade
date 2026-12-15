import { expect } from '@playwright/test';
import { test } from './site';
import { controls, start } from './controls';

test('46 到 29 跨兩階先選兩次，重抽一次，同格繼續行動', async ({page},info) => {
  await start(page,{ seed:703,draws:Array(20).fill('冰'),
    player:{combo:2,hand:['火','火','火'],afflicted:[0,1,2],passives:['禍福相依']},
    dragon:{ hp:46,time:6,hand:Array(7).fill('物') } });
  const {press,button,card,cast,player,dragon,rows} = controls(page,info.project.use.hasTouch);
  for (const n of [1,2,3]) await press(card(n));
  await expect(page.getByRole('img',{name:'攻擊 17'})).toBeVisible();
  await press(cast);
  for (const text of ['29 / 60','第 8 格','第 3 階','預告 星霜吐息']) await expect(dragon).toContainText(text);
  for (const text of ['門檻 45 → 30','6 → 8 格','第 3 階','翼掃 → 星霜吐息','待選 2']) {
    await expect(rows.first()).toContainText(text);
  }
  const panel = page.getByRole('region',{name:'選擇強化'});
  await expect(panel).toContainText('45 血');
  await expect(panel).toContainText('待選 2');
  await expect(panel.getByRole('button')).toHaveCount(4);
  await expect(cast).toBeHidden();
  await press(button(/烈火之心/));
  await expect(player).toContainText('烈火之心');
  await expect(panel).toContainText('30 血');
  await expect(panel).toContainText('待選 1');
  await expect(button(/烈火之心/)).toHaveCount(0);
  await press(button(/^重抽/));
  await expect(button(/^重抽/)).toBeDisabled();
  await expect(rows.last()).toContainText('重抽剩 0');
  await expect(rows.last()).toContainText('加速、鋼鐵意志、守護');
  await press(button(/鋼鐵意志/));
  await expect(panel).toBeHidden();
  await expect(player).toContainText('3 / 9');
  await expect(player).toContainText('重抽 0');
  await expect(rows).toHaveCount(4);
  await expect(rows.last()).toContainText('鋼鐵意志');
  await expect(rows.last()).toContainText('接著由女劍士行動');
  await expect(card(1)).toBeEnabled();
  await press(button('重新開局'));
  await expect(player).not.toContainText('烈火之心');
  await expect(player).toContainText('重抽 1');
});

test('單階換招後選鋼鐵意志可凝氣',async ({page},info) => {
  await start(page,{ seed:1972,player:{hand:['物','物']},dragon:{hp:48, hand:Array(7).fill('火')} });
  const {press,card,cast,dragon,button,rows} = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  await expect(dragon).toContainText('第 2 階');
  await expect(dragon).toContainText('第 6 格');
  await expect(rows.last()).toContainText('門檻 45');
  await press(button(/鋼鐵意志/));
  await expect(button(/^凝氣/)).toBeEnabled();
});

test('白龍被一擊擊倒時略過門檻',async ({page},info) => {
  await start(page,{ player:{time:5,combo:2,hand:['火','火','火'],afflicted:[0,1,2],passives:['禍福相依']},
    dragon:{hp:16,hand:Array(7).fill('冰')} });
  const {press, card, cast, dragon, rows} = controls(page,info.project.use.hasTouch);
  for (const n of [1,2,3]) await press(card(n));
  await press(cast);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('討伐成功');
  await expect(rows.first()).not.toContainText('門檻');
  await expect(dragon).toContainText('第 5 格');
  await expect(page.getByRole('region',{name:'選擇強化'})).toBeHidden();
});
