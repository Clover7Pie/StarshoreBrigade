import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { test } from './site';
import { controls, start, physical } from './controls';

test('第一刀下載與離線匯入，逐步核對後返回原來尚未確認的付款', async ({ page },info) => {
  await start(page,physical);
  const { press, button, card, cast, rows, player } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  const first = await rows.first().innerText();
  const download = page.waitForEvent('download');
  await press(button('匯出戰報'));
  const path = await (await download).path();
  const file = JSON.parse(await readFile(path,'utf8'));
  expect(file.commands).toHaveLength(1);
  expect(file.events[0]).toMatchObject({ seq:1, name:'迅斬', paid:[{id:1,element:'物'}] });
  await press(button(/^凝氣/));
  await press(card(1));
  await page.context().setOffline(true);
  const picker = page.waitForEvent('filechooser');
  await press(button('匯入戰報'));
  await (await picker).setFiles(path);
  const modal = page.getByRole('dialog',{name:'戰報回放'});
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('已重算 1 步');
  await press(modal.getByRole('button',{name:'下一步'}));
  await expect(modal.getByRole('listitem')).toHaveText(first, { useInnerText:true });
  await expect(modal.getByRole('region',{name:'回放女劍士'})).toContainText('第 2 格');
  await press(modal.getByRole('button',{name:'返回戰鬥'}));
  await expect(rows).toHaveCount(2);
  await expect(player).toContainText('第 5 格');
  await expect(button(/^費用格 1 物/)).toBeVisible();
  await press(card(2));
  await press(cast);
  await expect(rows).toHaveCount(4);
});

test('回看停在反擊前，變速、暫停與重播不重送',async ({page},info) => {
  await start(page,physical);
  const { press, card, cast, button, rows, player } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  await press(button(/^凝氣/));
  await press(card(1));
  await press(card(2));
  await press(cast);
  const history = await rows.allInnerTexts();
  await press(button('回看本局'));
  const dialog = page.getByRole('dialog');
  const click = (name:string) => press(dialog.getByRole('button',{name,exact:true}));
  const fighter = dialog.getByRole('region',{name:'回放女劍士'});
  await expect(dialog).toContainText('本局紀錄');
  await click('重算核對');
  await expect(dialog).toContainText('已重算 4 步');
  for (const text of history) {
    await click('下一步');
    await expect(dialog.getByRole('listitem')).toHaveText(text,{useInnerText:true});
  }
  await expect(fighter).toContainText('4 / 6');
  await click('上一步');
  await expect(fighter).toContainText('6 / 6');
  await expect(dialog.getByRole('listitem')).toContainText('迴旋斬');
  await click('下一步');
  await dialog.getByRole('combobox').selectOption('0.5');
  await click('重播');
  await click('暫停');
  await expect(dialog.getByRole('slider')).toHaveValue('0');
  await dialog.getByRole('combobox').selectOption('4');
  await click('播放');
  await expect(dialog.getByRole('slider')).toHaveValue('4');
  await expect(fighter).toContainText('4 / 6');
  await click('統計');
  await expect(dialog).toContainText('白龍攻擊 1');
  await expect(dialog).toContainText('護甲抵擋 0');
  await click('返回戰鬥');
  await expect(player).toContainText('4 / 6');
  expect(await rows.allInnerTexts()).toEqual(history);
});

test('待選期間重播，不代選強化或消耗重抽',async ({page},info) => {
  await start(page,{seed:1972,player:{hand:['物','物']},dragon:{hp:48,hand:Array(7).fill('火')}});
  const { press, card, cast, button, rows, player } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  const panel = page.getByRole('region',{name:'選擇強化'});
  await expect(panel).toContainText('待選 1');
  const original = await panel.innerText();
  await press(button('回看本局'));
  const dialog = page.getByRole('dialog');
  await press(dialog.getByRole('button',{name:'下一步'}));
  await expect(dialog).toContainText('待選');
  await press(dialog.getByRole('button',{name:'重算核對'}));
  await expect(dialog).toContainText('已重算 1 步，全部一致');
  await press(dialog.getByRole('button',{name:'返回戰鬥'}));
  expect(await panel.innerText()).toBe(original);
  await expect(rows).toHaveCount(1);
  await press(button(/鋼鐵意志/));
  await expect(rows).toHaveCount(2);
  await expect(player).toContainText('1 / 9');
  await expect(player).toContainText('重抽 1');
});

test('版本不相容或檔案損壞，保留本局進度',async ({page},info) => {
  await start(page,physical);
  const { press, card, cast, button, rows, player } = controls(page,info.project.use.hasTouch);
  await press(card(1));
  await press(cast);
  for (const [text,message] of [['{"format":1,"initial":{"rulesVersion":"old"}}','規則版本不相容'],['{','JSON']]) {
    const picker = page.waitForEvent('filechooser');
    await press(button('匯入戰報'));
    await (await picker).setFiles({ name:'test.json', mimeType:'application/json',buffer:Buffer.from(text) });
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(player).toContainText('第 2 格');
    await expect(rows).toHaveCount(1);
  }
  await press(button(/^凝氣/));
  await expect(rows).toHaveCount(2);
});
