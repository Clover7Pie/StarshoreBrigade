import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { importReplay, type Opening } from '../../src/session/local';
import { test } from './site';
import { controls, physical, start } from './controls';

test('迅斬由選牌到第一筆戰報，再開一局', async ({ page }, info) => {
  const { player, dragon, press, card, cast, rows, button } = controls(page, info.project.use.hasTouch);
  await start(page, physical);
  await expect(player).toContainText('6 / 6');
  await expect(player).toContainText('第 0 格');
  await expect(player).toContainText('護甲 0');
  await expect(dragon).toContainText('60 / 60');
  await expect(dragon).toContainText('第 5 格');
  await expect(dragon).toContainText('翼掃');
  await expect(dragon.getByLabel('白龍手牌順序')).toHaveText('物物');
  await press(card(1));
  await expect(cast).toHaveText('迅斬');
  await expect(rows).toHaveCount(0);
  await expect(player).toContainText('2 / 7');
  await press(cast);
  await expect(rows).toHaveCount(1);
  for (const text of ['01','女劍士 · 迅斬','0 → 2 格','付款 物',
    '白龍抽 3 · 實收 3 · 溢出 0 · 抵擋 0 · 實扣 0','接著由女劍士行動']) {
    await expect(rows.first()).toContainText(text);
  }
  await expect(player).toContainText('6 / 6');
  await expect(dragon).toContainText('60 / 60');
  await expect(dragon).toContainText('第 5 格');
  await expect(player).toContainText('第 2 格');
  await expect(player).toContainText('1 / 7');
  await expect(dragon).toContainText('5 / 7');
  await expect(cast).toHaveText('迴旋斬');
  await press(button('重新開局'));
  await expect(rows).toHaveCount(0);
  await expect(player).toContainText('第 0 格');
  await expect(cast).toHaveText('迅斬');
});

test('凝氣同格仍能迴旋斬，戰報顯示翼掃造成兩點傷害', async ({ page }, info) => {
  await start(page, physical);
  const { player, dragon, press, card, cast, rows, button } = controls(page, info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  const charge = button(/^凝氣/);
  await expect(charge).toBeEnabled();
  await press(charge);
  await expect(player).toContainText('第 5 格');
  await expect(charge).toBeDisabled();
  await press(card(1));
  await press(card(2));
  await press(cast);
  await expect(rows).toHaveCount(4);
  await expect(rows).toContainText(['迅斬','凝氣','迴旋斬','翼掃']);
  const group = await rows.evaluateAll(items => items.map(item => (item as HTMLElement).dataset));
  expect(group.map(row => row.seq)).toEqual(['1', '2', '3', '4']);
  expect(new Set(group.map(row => row.battle)).size).toBe(1);
  expect(group[2].command).toBeTruthy();
  expect(group[2].command).toBe(group[3].command);
  expect(group[2].command).not.toBe(group[1].command);
  await expect(rows.nth(2)).toContainText('抽 5 · 實收 2 · 溢出 3 · 抵擋 0 · 實扣 3');
  await expect(rows.nth(2)).toContainText('付款 物物');
  await expect(rows.nth(2)).toContainText('接著由白龍行動');
  await expect(rows.nth(3)).toContainText('付款 物物');
  await expect(rows.nth(3)).toContainText('5 → 12 格');
  await expect(rows.nth(3)).toContainText('抽 5 · 實收 3 · 溢出 2 · 抵擋 0 · 實扣 2');
  for (const value of ['第 8 格','4 / 6','7 / 7']) await expect(player).toContainText(value);
  for (const value of ['第 12 格','57 / 60','5 / 7']) await expect(dragon).toContainText(value);
  await expect(cast).toHaveText('破浪斬');
});

const heavy: Partial<Opening> = {
  player: { time: 8, combo: 2, hand: ['冰','火','火','暗'] }, dragon: { time: 15 },
};

test('冰火火換牌、退回再確認，手動和自動只記一次付款', async ({ page }, info) => {
  await start(page, heavy);
  const { player, dragon, press, card, cast, rows, button } = controls(page, info.project.use.hasTouch);
  const metric = (name: string) => page.getByRole('img', { name, exact: true });
  async function paidOnce() {
    const download = page.waitForEvent('download');
    await press(button('匯出戰報'));
    const view = importReplay(await readFile(await (await download).path(),'utf8'));
    expect(view.length).toBe(1);
    const [{ battleId, commandId, ...row }] = view.events();
    expect(row.paid.map(c => c.element)).toEqual(['冰','火','火']);
    const { battleId: id, ...state } = view.at(1);
    expect(battleId).toBe(id);
    expect(commandId).toBeTruthy();
    return { row, state };
  }
  const second = button(/^費用格 2 /);
  const auto = page.getByRole('checkbox', { name: '放滿費用直接出招' });
  await expect(auto).not.toBeChecked();
  await expect(metric('攻擊 5')).toBeVisible();
  await expect(metric('耗時 5')).toBeVisible();
  await press(card(1));
  await press(card(2));
  await expect(metric('攻擊 7')).toBeVisible();
  await expect(metric('耗時 6')).toBeVisible();
  await press(card(3));
  for (const name of ['攻擊 9','護甲 1','耗時 7']) await expect(metric(name)).toBeVisible();
  await expect(cast).toBeEnabled();
  await press(second);
  await expect(card(2)).toBeVisible();
  await expect(card(3)).toBeHidden();
  await expect(cast).toBeDisabled();
  await press(card(4));
  for (const name of ['攻擊 9','護甲 1','耗時 6','自抽 1']) await expect(metric(name)).toBeVisible();
  await press(second);
  await press(card(2));
  await expect(rows).toHaveCount(0);
  await expect(player).toContainText('護甲 0');
  await expect(dragon).toContainText('60 / 60');
  if (info.project.use.hasTouch) await press(cast);
  else await cast.dblclick();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('牌面 +1');
  await expect(rows.first()).toContainText('重擊 +1');
  await expect(rows.first()).toContainText('抽 9 · 實收 5 · 溢出 4');
  const manual = await rows.first().innerText();
  const expected = await paidOnce();
  for (const value of ['第 15 格','護甲 2','1 / 7']) await expect(player).toContainText(value);
  for (const value of ['第 15 格','56 / 60','7 / 7']) await expect(dragon).toContainText(value);
  await expect(cast).toHaveText('迅斬');
  await expect(button(/^手牌 1 暗/)).toBeVisible();
  await press(button('重新開局'));
  for (const n of [1,2,3]) await press(card(n));
  await press(auto);
  await expect(rows).toHaveCount(0);
  await press(second);
  await press(card(2));
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveText(manual, { useInnerText: true });
  expect(await paidOnce()).toEqual(expected);
  for (const value of ['第 15 格','護甲 2','1 / 7']) await expect(player).toContainText(value);
  for (const value of ['第 15 格','56 / 60','7 / 7']) await expect(dragon).toContainText(value);
  await expect(button(/^手牌 1 暗/)).toBeVisible();
  await expect(cast).toBeDisabled();
});

test('長按、滑出、取消、旋轉及切頁不付款，連點不帶入下一招', async ({ page }, info) => {
  await start(page, { player: { hand: ['火','冰','電','暗','物'] } });
  const { card, cast, rows, press } = controls(page, info.project.use.hasTouch);
  const target = card(1);
  const box = (await target.boundingBox())!;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const touch = info.project.use.hasTouch;
  const session = touch ? await page.context().newCDPSession(page) : null;
  const down = async () => {
    if (session) return session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [centre] });
    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
  };
  const up = () => session
    ? session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    : page.mouse.up();
  await down();
  await expect(page.getByRole('status')).toContainText('攻擊+2', { timeout: 2000 });
  await up();
  await expect(cast).toBeDisabled();
  await down();
  for (const point of [{ x: box.x - 5, y: box.y }, centre]) {
    if (session) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    else await page.mouse.move(point.x, point.y);
  }
  await up();
  await expect(cast).toBeDisabled();
  for (const event of ['pointercancel','visibilitychange','resize']) {
    await down();
    if (event === 'pointercancel') await target.dispatchEvent(event);
    if (event === 'visibilitychange') await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    if (event === 'resize') {
      const { width, height } = page.viewportSize()!;
      await page.setViewportSize({ width:height, height:width });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      await page.setViewportSize({ width, height });
    }
    await up();
    await expect(cast).toBeDisabled();
    await expect(target).toBeVisible();
  }
  await expect(rows).toHaveCount(0);
  await press(page.getByRole('checkbox'));
  if (touch) {
    await page.touchscreen.tap(centre.x, centre.y);
    await page.touchscreen.tap(centre.x, centre.y);
  } else await target.dblclick();
  await expect(rows).toHaveCount(1);
  await expect(cast).toHaveText('迴旋斬');
  await expect(page.getByRole('status')).toContainText('0 / 2');
});

test('白龍凝氣保留預告與護甲，下一次咆哮才扣盾', async ({ page }, info) => {
  await start(page, { ...physical, player: { shield: 2 },
    dragon: { intent: 3, hand: ['電','暗','火','冰'] } });
  const { player, dragon, press, button, rows } = controls(page, info.project.use.hasTouch);
  const wait = button(/^等待/);
  await expect(dragon).toContainText('預告 滿月咆哮');
  await expect(dragon).not.toContainText('凝氣');
  await press(wait);
  for (const text of ['白龍 · 凝氣','預告 滿月咆哮','付款 無','5 → 8 格','白龍抽 3','護甲保留','接著由女劍士行動']) {
    await expect(rows.nth(1)).toContainText(text);
  }
  await expect(player).toContainText('護甲 2');
  await expect(dragon).toContainText('預告 滿月咆哮');
  await expect(dragon.getByLabel('白龍手牌順序')).toHaveText('電暗火冰物物物');
  // 明確的第二次等待，避開連點保護。
  await wait.press('Enter');
  for (const text of ['白龍 · 滿月咆哮','預告 滿月咆哮','付款 電暗火冰物','8 → 18 格',
    '女劍士抽 9 · 實收 5 · 溢出 4 · 抵擋 2 · 實扣 2','清空護甲 2','下招 翼掃','接著由女劍士行動']) {
    await expect(rows.nth(3)).toContainText(text);
  }
  await expect(player).toContainText('護甲 0');
  await expect(player).toContainText('4 / 6');
  await expect(dragon).toContainText('預告 翼掃');
  await expect(wait).toBeEnabled();
});

test('一般開局能容納七張手牌，單招練習可回到戰鬥', async ({ page }, info) => {
  await page.goto('/classic.html');
  const { player, dragon, press, button, card, cast, rows } = controls(page, info.project.use.hasTouch);
  await expect(dragon).toContainText('預告 翼掃');
  await press(button(/^凝氣/));
  await expect(player).toContainText('7 / 7');
  for (let i = 1; i <= 7; i++) {
    await expect(card(i)).toBeInViewport({ ratio: 1 });
    const rect = (await card(i).boundingBox())!;
    expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(44);
  }
  await press(card(7));
  await expect(cast).toBeInViewport({ ratio: 1 });
  await press(cast);
  await expect(rows.nth(1)).toContainText('女劍士 · 迅斬');
  await press(page.getByRole('link', { name: '單招練習' }));
  await press(page.getByRole('link', { name: '返回戰鬥' }));
  await expect(rows).toHaveCount(0);
  await expect(player).toContainText('2 / 7');
  await expect(cast).toHaveText('迅斬');
});
