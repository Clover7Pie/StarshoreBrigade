import { expect, type Locator } from '@playwright/test';
import { resolve } from 'node:path';
import { build, normalizePath, preview } from 'vite';
import { bosses, bossIds, elements } from '../../src/hunt/roster';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

test('看板與世界地圖共用目標，重開可直接出發或回編成', async ({ page }, info) => {
  const pick = (item: Locator) => info.project.use.hasTouch ? item.tap() : item.click();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const map = button('世界地圖'), board = button('委託看板');
  const target = (name: string) => page.getByRole('button', { name: new RegExp(name) });
  await page.goto('/');
  await expect(board).toHaveAttribute('aria-pressed', 'true');
  await target('月冠白龍').press('Enter');
  await map.press('Space');
  await expect(target('月冠白龍')).toHaveAttribute('aria-pressed', 'true');
  await expect(target('月冠白龍')).toHaveAccessibleName(/月冠海崖/);
  await expect(page.locator('.quest')).toContainText('月冠海崖');
  await expect(page.locator('.quest')).toContainText('月華劍 未製作');
  await page.reload();
  await expect(map).toHaveAttribute('aria-pressed', 'true');
  await expect(target('月冠白龍')).toHaveAttribute('aria-pressed', 'true');
  await pick(button('調整編成'));
  await expect(page.getByRole('group', { name: '選擇席位' })).toBeVisible();
  await pick(button('2 人'));
  await pick(page.locator('#teamMode'));
  await expect(page.locator('#teamMode')).toHaveText('全員手動');
  await pick(map);
  for (const name of ['月冠白龍', '潮甲巨蟹']) {
    await pick(target(name));
    await pick(board);
    await expect(target(name)).toHaveAttribute('aria-pressed', 'true');
    await pick(map);
    await pick(button('出發討伐'));
    const battle = page.frameLocator('iframe');
    await expect(battle.locator('#stage')).toHaveAccessibleName(name + '討伐戰');
    await expect(battle.locator('#training')).toBeEnabled({ timeout: 15_000 });
    await pick(battle.locator('#training'));
    await expect(battle.locator('#lab')).toBeVisible();
    await pick(battle.locator('#leave'));
    await pick(button('返回委託'));
    await expect(map).toHaveAttribute('aria-pressed', 'true');
    await expect(target(name)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.quest')).toContainText('基本圖鑑');
  }
  await pick(board);
  await page.reload();
  await expect(board).toHaveAttribute('aria-pressed', 'true');
  await expect(target('潮甲巨蟹')).toHaveAttribute('aria-pressed', 'true');
});

test('十份委託在看板、地圖與圖鑑中皆可點選並核對詳情', async ({ page }, info) => {
  // 單獨建置選單測試頁，資料與產物都不進入發布目錄。
  const outDir = info.outputPath('ten');
  await build({
    configFile: false, root: '.preview', publicDir: false, logLevel: 'error',
    resolve: { alias: [{ find: /^\.\/commissions$/, replacement: normalizePath(resolve('tests/browser/sample-commissions.ts')) }] },
    build: { outDir, emptyOutDir: false },
  });
  const server = await preview({
    configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 },
  });
  const pick = (button: Locator) => info.project.use.hasTouch ? button.tap() : button.click();
  try {
    await page.goto(server.resolvedUrls!.local[0]);
    for (const view of ['委託看板', '世界地圖']) {
      await pick(page.getByRole('button', { name: view, exact: true }));
      for (const id of bossIds) {
        const task = bosses[id];
        const target = page.getByRole('button', { name: new RegExp(task.name) });
        await expect(target).toBeInViewport({ ratio: .95 });
        await expect(target).toHaveAccessibleName(new RegExp(task.place));
        await pick(target);
        await expect(target).toHaveAttribute('aria-pressed', 'true');
        const detail = page.locator('.quest');
        for (const label of [task.name, task.place, task.hint, task.ore, task.core, task.blade,
          task.passive + ' 再勝 3 次解鎖', '弱點 ' + elements[task.weak], '抗性 ' + elements[task.resist]]) {
          await expect(detail).toContainText(label);
        }
        await expect(page.getByRole('button', { name: '出發討伐' })).toBeInViewport({ ratio: .95 });
      }
    }
    const records = Object.fromEntries(bossIds.map((id, i) => [id,
      i % 3 === 0 ? {} : i % 3 === 1 ? { seen: true } :
        { wins: i, fastest: 2 + i, best: 6 + i, flawless: 0, skips: 1 },
    ]));
    const save = JSON.stringify({ ...records, target: 'dragon' });
    await page.evaluate(raw => localStorage.setItem('starshore.hunt.port.25', raw), save);
    await page.reload();
    await expect(page.locator('.quest h2')).toContainText('月冠白龍');
    const stored = () => page.evaluate(() => localStorage.getItem('starshore.hunt.port.25'));
    const before = await stored();
    await pick(page.getByRole('button', { name: '魔獸圖鑑', exact: true }));
    const codex = page.getByRole('region', { name: '魔獸圖鑑' });
    const detail = codex.locator('.codexDetail');
    for (const [i, id] of bossIds.entries()) {
      const boss = bosses[id];
      await pick(codex.getByRole('button', { name: new RegExp(boss.name) }));
      await expect(detail.getByRole('heading', { name: boss.name })).toBeVisible();
      await expect(detail.locator('header span')).toHaveText(['尚未遭遇', '基本圖鑑', '完整圖鑑'][i % 3]);
      if (i % 3 > 0) {
        for (const label of [boss.place, boss.blade, boss.passive, '弱點 ' + elements[boss.weak], '抗性 ' + elements[boss.resist]]) {
          await expect(detail).toContainText(label);
        }
      }
      const final = detail.getByRole('button', { name: /第 4 階/ });
      if (i % 3 === 2) {
        await expect(detail).toContainText(boss.name + '的圖鑑測試故事');
        await expect(detail.locator('.codexRecords dd')).toHaveText([i + ' 次', (2 + i) + ' 波', (6 + i) + ' 連', '0 次', '1 次']);
        await pick(final);
        await expect(detail.locator('.codexStage figcaption b')).toHaveText(boss.moves[3].title);
        await expect(detail.locator('.codexStage .beast')).toBeVisible();
      } else {
        await expect(final).toHaveCount(0);
        await expect(detail.locator('.codexStory')).toHaveCount(0);
      }
    }
    await pick(page.getByRole('button', { name: '討伐委託', exact: true }));
    await expect(page.locator('.quest h2')).toContainText('月冠白龍');
    expect(await stored()).toBe(before);
  } finally {
    await server.close();
  }
});
