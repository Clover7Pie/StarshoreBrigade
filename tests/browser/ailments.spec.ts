import { expect } from '@playwright/test';
import { test } from './site';
import { controls, start } from './controls';

test('實付火火命中，舊灼燒加傷、新標記與護甲可核對', async ({page},info) => {
  await start(page,{ player:{ shield:2,hand:['火','火','冰','物'],afflicted:[0,1] },
    dragon:{ hand:['火','火'] },draws:['火','冰','暗'] });
  const { press, card, player, button, rows } = controls(page,info.project.use.hasTouch);
  await press(button(/^等待/));
  for (const text of ['付款 火火','灼燒 25% 成功','舊 2','新 1','加抽 2','抽 7 · 實收 3 · 溢出 4 · 抵擋 2 · 實扣 2']) {
    await expect(rows.last()).toContainText(text);
  }
  await expect(player).toContainText('4 / 6');
  await expect(card(1)).toContainText('灼燒');
  await expect(card(5)).toContainText('灼燒');
  await expect(card(6)).not.toContainText('凍結');
});

for (const sample of [
  { hand:['冰','火'] as const, attack:5, time:5, self:1, shield:1, names:['凍結','灼燒'] },
  { hand:['電','電'] as const, attack:0, time:1, self:0, shield:0, names:['麻痺','麻痺'] },
  { hand:['暗','火'] as const, attack:3, time:3, self:1, shield:0, names:['詛咒','灼燒'] },
]) {
  test(sample.names.join('與')+'的付款可退回，預覽與結算相同',async ({page},info) => {
    const { press, card, cast, button, rows, player } = controls(page,info.project.use.hasTouch);
    await start(page,{ player:{ combo:1,hand:[...sample.hand],afflicted:[0,1] },
      dragon:{ hand:Array(7).fill('物') } });
    await press(card(1));
    await press(card(2));
    await press(button(/^費用格 1/));
    await expect(card(1)).toContainText(sample.names[0]);
    await expect(rows).toHaveCount(0);
    await press(card(1));
    for (const [key,value] of [['攻擊',sample.attack],['耗時',sample.time],['護甲',sample.shield],['自抽',sample.self]]) {
      if (value || key==='攻擊') await expect(page.getByRole('img',{name:key+' '+value})).toBeVisible();
    }
    await press(cast);
    for (const name of sample.names) await expect(rows.first()).toContainText(name);
    await expect(rows.first()).toContainText('白龍抽 '+sample.attack);
    await expect(player).toContainText('第 '+sample.time+' 格');
    await expect(player).toContainText('護甲 '+sample.shield);
    if (sample.self) await expect(rows.first()).toContainText('自抽 1');
    if (!sample.attack) await expect(rows.first()).toContainText('禁止溢出');
  });
}

test('暈眩不能付款，白龍凝氣也解除暈眩', async ({page},info) => {
  await start(page,{ player:{ hand:['物'],afflicted:[0] },dragon:{ hand:[] } });
  const { press,card,button,rows } = controls(page,info.project.use.hasTouch);
  await expect(card(1)).toBeDisabled();
  await press(button(/^等待/));
  await expect(card(1)).toBeEnabled();
  await expect(rows.last()).toContainText('解除暈眩 1');
  await expect(rows.last()).not.toContainText('加抽');
});

test('灼燒自抽先倒下，白龍未受傷', async ({page},info) => {
  await start(page,{ player:{ hp:1,hand:Array(8).fill('火'),afflicted:[0] },
    dragon:{ hp:1,hand:Array(7).fill('物') } });
  const { press,card,cast,dragon,rows } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  await expect(rows.first()).toContainText('灼燒');
  await expect(rows.first()).toContainText('自抽倒下 · 出招中止');
  await expect(dragon).toContainText('1 / 60');
});
