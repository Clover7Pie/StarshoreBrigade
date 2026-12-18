import { expect, type Locator } from '@playwright/test';
import { resolve } from 'node:path';
import { build, normalizePath, preview } from 'vite';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

test('獨立第三份委託串起港口、四席配裝、戰鬥、回港、工坊與圖鑑，未知目標拒絕開局', async ({ page }, info) => {
  const root = resolve('.preview');
  const outDir = info.outputPath('three-commissions');
  await build({
    configFile: false, root, publicDir: false, logLevel: 'error',
    resolve: { alias: [{ find: /^\.\/commissions$/, replacement: normalizePath(resolve('tests/browser/expansion-commissions.ts')) }] },
    build: { outDir, rolldownOptions: { input: ['index.html', 'hunt.html'].map(file => resolve(root, file)) } },
  });
  const server = await preview({ configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
  const press = (locator: Locator) => info.project.use.hasTouch ? locator.tap() : locator.click();
  const key = 'starshore.hunt.port.25';
  try {
    await page.addInitScript(key => {
      if (parent === window) {
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, JSON.stringify({
            team: 4, manual: '234', target: 'frost', party: ['chidori', 'chidori', 'chidori', 'chidori'],
            crab: { wins: 3, owned: true }, dragon: { wins: 3, owned: true },
            loadouts: [
              { chidori: { weapon: 'crab', passive: 'dragon' } },
              { chidori: { weapon: 'dragon', passive: 'crab' } },
              { chidori: { weapon: 'basic', passive: 'dragon' } },
              { chidori: { weapon: 'crab', passive: null } },
            ],
          }));
        }
      } else {
        Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(0) });
      }
    }, key);
    await page.goto(server.resolvedUrls!.local[0]);
    await expect(page.locator('.bossCard')).toHaveCount(3);
    await expect(page.locator('.quest')).toContainText('永凍雪原');
    await expect(page.locator('.quest')).toContainText('霜鏡劍 未製作');
    await expect(page.locator('#formation [data-seat]')).toHaveText([/赤潮劍/, /月華劍/, /星岸旅劍/, /赤潮劍/]);
    await press(page.getByRole('button', { name: '出發討伐' }));
    const battle = page.frameLocator('iframe');
    await expect(battle.locator('#stage')).toHaveAccessibleName('霜鏡九尾狐討伐戰');
    await expect(battle.locator('#beastBody [data-expansion-form]')).toHaveAttribute('data-expansion-form', '0');
    await expect(battle.locator('#training')).toBeEnabled();
    const gear = battle.locator('#duo .who');
    for (const [seat, name] of ['赤潮劍', '月華劍', '星岸旅劍', '赤潮劍'].entries()) {
      await expect(gear.nth(seat)).toHaveAttribute('title', new RegExp(name));
    }
    await press(battle.locator('#book'));
    const rules = (await battle.locator('#activeRule').textContent())!.split('　／　');
    expect(rules.map(text => text.includes('月光追擊'))).toEqual([true, false, true, false]);
    expect(rules.map(text => text.includes('堅硬甲殼'))).toEqual([false, true, false, false]);
    await press(battle.locator('#guidebook button'));
    const cards = battle.locator('#lane0 .card');
    await press(cards.nth(1));
    await press(cards.nth(2));
    await expect(battle.locator('#advance')).toHaveText('回港結算');
    await press(battle.locator('#advance'));
    await expect(page.locator('.recap')).toContainText('霜鏡九尾狐');
    await expect(page.locator('.recipe')).toContainText('冰尾');
    await expect(page.locator('.recipe')).toContainText('霜鏡核心');
    await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
    await press(page.getByRole('button', { name: '魔獸圖鑑', exact: true }));
    await expect(page.locator('.codexDetail')).toContainText('測試冰鏡');
    await expect(page.locator('.codexRecords')).toContainText('1 次');
    await press(page.locator('[data-go="codexForm"][data-form="3"]'));
    await expect(page.locator('.codexStage [data-expansion-form]')).toHaveAttribute('data-expansion-form', '3');
    await press(page.getByRole('button', { name: '武器工坊', exact: true }));
    await expect(page.locator('.craft')).toContainText('霜鏡九尾狐');
    await press(page.getByRole('button', { name: '鍛造並裝備' }));
    const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key);
    expect(stored.frost).toMatchObject({ wins: 1, skips: 1, owned: true, ore: 0, core: 0 });
    expect(stored.loadouts.map((seat: { chidori: { weapon: string } }) => seat.chidori.weapon))
      .toEqual(['frost', 'dragon', 'basic', 'crab']);
    expect(stored.crab).toMatchObject({ wins: 3, ore: 0, core: 0 });
    expect(stored.dragon).toMatchObject({ wins: 3, ore: 0, core: 0 });

    await page.evaluate(() => {
      const frame = document.createElement('iframe');
      frame.id = 'unknownCommission';
      frame.dataset.options = 'boss=unknown';
      frame.src = './hunt.html';
      document.body.append(frame);
    });
    const invalid = page.frameLocator('#unknownCommission');
    await expect(invalid.locator('body')).toContainText('這份委託尚未開放');
    await expect(invalid.locator('#stage')).toHaveCount(0);
  } finally {
    await server.close();
  }
});
