import { expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { bossIds } from '../../src/hunt/roster';
import { test } from './site';

const key = 'starshore.hunt.port.25';
const followKey = 'starshore.hunt.autoFollow';
const effectsKey = 'starshore.hunt.effects';
const original = { team: 2, party: ['chidori', 'homura', 'yukino', 'yozuki'], crab: { wins: 1, ore: 2, core: 1 } };
const loadouts = [
  { yozuki: { weapon: 'crab', passive: 'crab' }, chidori: { weapon: 'dragon', passive: 'dragon' } },
  { yukino: { weapon: 'frost', passive: 'frost' } },
  { homura: { weapon: 'lava', passive: null } },
  { chidori: { weapon: 'thunder', passive: 'thunder' } },
];
const formation = {
  team: 4, maxTeam: 4, party: ['yozuki', 'yukino', 'homura', 'chidori'], manual: '234', loadouts,
  cpuStyles: ['balanced', 'guard', 'assault', 'support'],
};
const incoming = {
  ...formation,
  ...Object.fromEntries(bossIds.map((id, i) => [id, {
    wins: i + 3, ore: i + 9, core: i + 4, fastest: i + 1, flawless: 1, skips: 2, best: 8, owned: true,
  }])),
  presets: Array.from({ length: 5 }, (_, i) => ({ ...formation, name: '隊伍 ' + (i + 1) })),
  skill: 'frost', sound: false, preferences: { questView: 'board' },
};

async function seed(page: Page, progress: object) {
  await page.addInitScript(({ key, progress, followKey, effectsKey }) => {
    if (window !== parent || localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify(progress));
    localStorage.setItem(followKey, 'true');
    localStorage.setItem(effectsKey, 'simple');
  }, { key, progress, followKey, effectsKey });
  await page.goto('/');
}

const saved = (page: Page) => page.evaluate(key => localStorage.getItem(key), key);

test('跨瀏覽器匯出與預覽，取消及重開保留原件，確認才覆蓋', async ({ page, browser, baseURL }, info) => {
  const touch = info.project.use.hasTouch;
  const press = (target: Locator) => touch ? target.tap() : target.click({ timeout: 4000 });
  const source = await browser.newPage({ baseURL, viewport: info.project.use.viewport, isMobile: info.project.use.isMobile, hasTouch: touch });
  try {
    await seed(source, incoming);
    await press(source.locator('[data-go="start"]'));
    const sourceBattle = source.frameLocator('iframe');
    await press(sourceBattle.locator('#skipCast'));
    await press(sourceBattle.locator('#book'));
    await expect(sourceBattle.locator('#effects')).toHaveValue('simple');
    await expect(sourceBattle.locator('#autoFollow')).toBeChecked();
    await sourceBattle.locator('#effects').selectOption('fast');
    await press(sourceBattle.locator('#autoFollow'));
    await press(sourceBattle.locator('#guidebook button'));
    await press(sourceBattle.locator('#training'));
    await press(sourceBattle.locator('#leave'));
    await press(source.getByRole('button', { name: '魔獸圖鑑' }));
    const transfer = source.getByRole('button', { name: '進度轉移' });
    await expect(transfer).toBeInViewport();
    await press(transfer);
    const event = source.waitForEvent('download');
    await press(source.getByRole('button', { name: '匯出進度' }));
    const file = await (await event).path();
    const exported = JSON.parse(await readFile(file, 'utf8')).progress;
    expect(exported).toMatchObject({
      team: 4, sound: false, preferences: { questView: 'board', effects: 'fast', autoFollow: false },
      presets: Array.from({ length: 5 }, (_, i) => ({ name: '隊伍 ' + (i + 1) })),
    });
    expect(exported).not.toHaveProperty('skill');
    bossIds.forEach((id, i) => expect(exported[id]).toMatchObject({ wins: i + 3, seen: true, core: i + 4, fastest: i + 1 }));
    expect(exported.loadouts[0]).toMatchObject(loadouts[0]);
    expect(exported.cpuStyles).toEqual(formation.cpuStyles);
    for (const preset of exported.presets) expect(preset).toMatchObject(formation);
    await seed(page, original);
    const unchanged = await saved(page);
    const dialog = page.getByRole('dialog', { name: '進度轉移' });
    const preview = async () => {
      await press(page.getByRole('button', { name: '進度轉移' }));
      const chooser = page.waitForEvent('filechooser');
      await press(dialog.getByRole('button', { name: '選擇存檔' }));
      await (await chooser).setFiles(file);
      await expect(dialog).toContainText('4 人隊伍');
      await expect(dialog).toContainText('夜月');
      await expect(dialog).toContainText('素材 9');
      await expect(page.locator('#formation')).toContainText('千鳥');
      await expect(page.locator('[data-seat]')).toHaveCount(2);
    };
    await preview();
    expect(await saved(page)).toBe(unchanged);
    await press(dialog.getByRole('button', { name: '取消' }));
    await page.reload();
    await expect(page.locator('[data-seat]')).toHaveCount(2);
    expect(await saved(page)).toBe(unchanged);
    await preview();
    await press(dialog.getByRole('button', { name: '確認覆蓋' }));
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-seat]')).toHaveCount(4);
    await page.reload();
    await expect(page.locator('[data-seat="0"]')).toContainText('夜月');
    await expect(page.locator('.quest h2')).toContainText('討伐 3 次');
    expect(JSON.parse((await saved(page))!)).toEqual(exported);
    await press(page.getByRole('button', { name: '進度轉移' }));
    await dialog.locator('input[type=file]').setInputFiles(file);
    await press(dialog.getByRole('button', { name: '確認覆蓋' }));
    expect(JSON.parse((await saved(page))!)).toEqual(exported);
    await press(page.locator('[data-go="start"]'));
    const battle = page.frameLocator('iframe');
    await press(battle.locator('#skipCast'));
    await press(battle.locator('#book'));
    await expect(battle.locator('#effects')).toHaveValue('fast');
    await expect(battle.locator('#autoFollow')).not.toBeChecked();
  } finally {
    await source.close();
  }
});

test('空白、損毀、不合法與拒絕寫入皆保留原有自動存檔，舊版可預覽升版', async ({ page }, info) => {
  const press = (target: Locator) => info.project.use.hasTouch ? target.tap() : target.click();
  await seed(page, original);
  const unchanged = await saved(page);
  await press(page.getByRole('button', { name: '進度轉移' }));
  const dialog = page.getByRole('dialog', { name: '進度轉移' });
  const confirm = dialog.getByRole('button', { name: '確認覆蓋' });
  const select = (raw: string) => dialog.locator('input[type=file]').setInputFiles({
    name: '進度.json', mimeType: 'application/json', buffer: Buffer.from(raw),
  });
  for (const [content, message] of [
    ['', '空白存檔'], ['{"team":', '無法讀取存檔'], ['{"team":9}', '存檔內容無效'],
    ['{"format":"starshore.hunt.progress","version":99}', '格式或版本不受支援'],
  ]) {
    await select(content);
    await expect(dialog.getByRole('status')).toContainText(message);
    await expect(confirm).toBeHidden();
    expect(await saved(page)).toBe(unchanged);
  }
  const legacy = JSON.stringify({ version: 21, team: 3, crab: { ore: 6, wins: 3, owned: true }, wear: 'crab', skill: 'frost' });
  await select(legacy);
  await expect(dialog).toContainText('3 人隊伍');
  await expect(dialog).toContainText('素材 6');
  await page.evaluate(key => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(name, value) {
      if (name === key) throw new DOMException('quota', 'QuotaExceededError');
      return set.call(this, name, value);
    };
  }, key);
  await press(confirm);
  await expect(dialog.getByRole('status')).toContainText('無法儲存，預覽僅本次有效。原有進度已保留。');
  await expect(page.locator('[data-seat]')).toHaveCount(2);
  expect(await saved(page)).toBe(unchanged);
  await press(dialog.getByRole('button', { name: '取消' }));
  await page.reload();
  expect(await saved(page)).toBe(unchanged);
  await expect(page.locator('.quest h2')).toContainText('討伐 1 次');
  await press(page.getByRole('button', { name: '進度轉移' }));
  await select(legacy);
  await press(confirm);
  await page.reload();
  await expect(page.locator('#worn')).toContainText('赤潮劍');
  await expect(page.locator('[data-seat]')).toHaveCount(3);
  const restored = JSON.parse((await saved(page))!);
  expect(restored).toMatchObject({
    crab: { wins: 3, ore: 6, fastest: null, flawless: null }, version: 25,
    preferences: { autoFollow: true, effects: null },
  });
  expect(restored).not.toHaveProperty('skill');
});
