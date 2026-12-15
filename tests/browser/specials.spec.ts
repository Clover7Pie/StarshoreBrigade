import { expect } from '@playwright/test';
import { test } from './site';
import { controls, start } from './controls';

test('三選一取得第二張守護，超額退回再疊加，實得六盾', async ({page},info) => {
  await start(page,{ player:{hand:['暗','守護',...Array(5).fill('冰')]},
    dragon:{ hp:49,hand:Array(7).fill('火') }, draws:['冰'] });
  const { player, press, card, button, cast, rows } = controls(page,info.project.use.hasTouch);
  const first = await card(2).getAttribute('data-id');
  await press(card(1));
  await press(cast);
  await press(button(/取得特殊牌.*守護/));
  await expect(player).toContainText('8 / 7');
  await expect(player).toContainText('6 / 6');
  await expect(card(1)).toHaveAttribute('data-id',first!);
  const last = await card(8).getAttribute('data-id');
  expect(last).not.toBe(first);
  await expect(rows.last()).toContainText('取得 守護 #'+last);
  await press(card(1));
  await press(card(8));
  await expect(page.getByRole('img',{name:'護甲 6'})).toBeVisible();
  await press(button(/^費用格 1/));
  await expect(card(1)).toHaveAttribute('data-id',first!);
  await expect(page.getByRole('img',{name:'護甲 3'})).toBeVisible();
  await press(card(1));
  await expect(cast).toBeInViewport({ ratio:1 });
  await press(cast);
  await expect(player).toContainText('護甲 6');
  await expect(player).toContainText('6 / 7');
  await expect(rows.last()).toContainText('付款 守護守護');
  await expect(rows.last()).toContainText('牌面 +6 盾');
});

test('兩個門檻重複取得守護，9／7 仍能確認',async ({page},info) => {
  await start(page,{ seed:3,draws:Array(20).fill('物'),
    player:{combo:2,hand:Array(7).fill('火'),afflicted:[0,1,2],passives:['禍福相依']},
    dragon:{ hp:46,time:10,hand:Array(7).fill('物') } });
  const { player, press, card, button, cast } = controls(page,info.project.use.hasTouch);
  for (const n of [1,2,3]) await press(card(n));
  await press(cast);
  await press(button(/取得特殊牌.*守護/));
  await expect(player).toContainText('8 / 7');
  // 兩次都選中間的守護，從按鈕另一處點選，與原地連點區隔。
  const second = button(/取得特殊牌.*守護/);
  const position = { x:22, y:22 };
  if (info.project.use.hasTouch) await second.tap({ position });
  else await second.click({ position });
  await expect(player).toContainText('9 / 7');
  await press(card(9));
  await expect(cast).toBeInViewport({ ratio:1 });
  await press(cast);
  await expect(player).toContainText('護甲 4');
});

test('取得特殊牌後自抽復活，保留原牌號與被動', async ({page},info) => {
  await start(page,{ player:{ hp:1,hand:['物','暗','暗',...Array(5).fill('冰')],passives:['極速思維'] },
    dragon:{ hp:48,hand:Array(7).fill('火') },draws:['火','電','冰'] });
  const { player, press, card, button, cast, rows } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  await press(button(/取得特殊牌.*守護/));
  const id = await card(8).getAttribute('data-id');
  await press(card(1));
  await press(card(2));
  await press(cast);
  await expect(player).toContainText('6 / 6');
  await expect(player).toContainText('3 / 7');
  await expect(player).toContainText('極速思維');
  await expect(rows.last()).toContainText('自抽倒下');
  await expect(card(1)).toHaveAttribute('data-id',id!);
  await expect(card(1)).toContainText('守護');
});

test('淨化撤回只退失效的暈眩，改付後才清全手',async ({page},info) => {
  await start(page,{player:{combo:2,hand:['淨化','物','冰','火','電','暗'],afflicted:[1,2,3,4,5],
    passives:['禍福相依']},dragon:{time:8,hand:Array(7).fill('冰')}});
  const {player, dragon, press, card, button, cast, rows} = controls(page,info.project.use.hasTouch);
  await expect(card(2)).toBeDisabled();
  await press(card(1));
  await expect(card(2)).toBeEnabled();
  await expect(card(2)).not.toContainText('暈眩');
  await press(card(2));
  await press(card(3));
  await expect(page.getByRole('img',{name:'攻擊 6'})).toBeVisible();
  await press(button(/^費用格 1/));
  await expect(card(2)).toBeVisible();
  await expect(card(2)).toBeDisabled();
  await expect(card(2)).toContainText('暈眩');
  await expect(button(/^費用格 2 空/)).toBeVisible();
  await expect(button(/^費用格 3 冰凍結/)).toBeVisible();
  await expect(rows).toHaveCount(0);
  await expect(player).toContainText('6 / 7');
  await press(button(/^費用格 3/));
  for (const n of [1,4,2]) await press(card(n));
  await expect(page.getByRole('img',{name:'攻擊 8'})).toBeVisible();
  await expect(page.getByRole('img',{name:'耗時 6'})).toBeVisible();
  await press(cast);
  await expect(player).toContainText('3 / 7');
  await expect(dragon).toContainText('52 / 60');
  await expect(rows.first()).toContainText('淨化清除 5');
  await expect(rows.first()).not.toContainText('自抽');
  await expect(page.getByRole('group',{name:'手牌',exact:true})).not.toContainText(/凍結|麻痺|詛咒/);
});

test('詛咒與灼燒仍觸發禍福相依',async ({page},info) => {
  await start(page,{player:{ combo:1,hand:['暗','火'],afflicted:[0,1],passives:['禍福相依'] },
    dragon:{ hand:Array(7).fill('冰') }});
  const { dragon, press, card, cast, rows } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(card(2));
  for (const name of ['攻擊 7','耗時 3','自抽 1']) await expect(page.getByRole('img',{name})).toBeVisible();
  await press(cast);
  await expect(dragon).toContainText('53 / 60');
  await expect(rows.first()).toContainText('自抽 1');
});
