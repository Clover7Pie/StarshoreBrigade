import { expect, type Locator } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { bosses, bossIds } from '../../src/hunt/roster';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

for (const key of bossIds) {
  const boss = bosses[key];
  test(boss.name + ' 從新進度接取，重試還原，續配、立即與自動追擊均可收招', async ({ page }, info) => {
    const opening = [0, 0, 1, 1, ...Array<number>(14).fill(3)];
    const deck = Array<number>(60).fill(1);
    const { dest } = attackPath({ ...boss.moves[0], size: 18, baseSize: 18, bonus: 0 }, 2, deck.length);
    dest[0].forEach((slot, position) => { deck[slot] = opening[position]; });
    await page.addInitScript(cards => {
      if (parent === window) return;
      Math.random = () => 0;
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
        if (bytes.length === cards.length) bytes.set(cards);
        else bytes.fill(1);
        return bytes;
      } });
    }, deck);
    const press = (control: Locator) => info.project.use.hasTouch ? control.tap() : control.click();
    await page.goto('/');
    await press(page.getByRole('button', { name: '2 人', exact: true }));
    await press(page.locator('#teamMode'));
    await expect(page.locator('#teamMode')).toHaveText('全員手動');
    const board = page.getByRole('button', { name: '委託看板', exact: true });
    const map = page.getByRole('button', { name: '世界地圖', exact: true });
    const target = () => page.getByRole('button', { name: new RegExp(boss.name) });
    await press(board);
    await press(target());
    await expect(target()).toHaveAttribute('aria-pressed', 'true');
    await press(map);
    await expect(target()).toHaveAttribute('aria-pressed', 'true');
    await expect(target()).toHaveAccessibleName(new RegExp(boss.place));
    await page.reload();
    await expect(map).toHaveAttribute('aria-pressed', 'true');
    await expect(target()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: '出發討伐' })).toBeInViewport({ ratio: .95 });
    await press(page.getByRole('button', { name: '出發討伐' }));
    const battle = page.frameLocator('iframe');
    const at = (selector: string) => battle.locator(selector);
    const play = (selector: string) => press(at(selector));
    const cards = at('#lane0 .card');
    const idle = () => expect(at('#training')).toBeEnabled({ timeout: 15_000 });
    const snapshot = () => battle.locator('.card[data-card-id]').evaluateAll(tiles => tiles.map(tile =>
      ['data-card-id', 'data-c', 'data-mark', 'data-link'].map(attribute => tile.getAttribute(attribute))));
    const pair = async (a: number, b: number) => {
      await press(cards.nth(a));
      await press(cards.nth(b));
      await idle();
    };
    const auto = async (enabled: boolean) => {
      await play('#book');
      const option = at('#autoFollow');
      if (await option.isChecked() !== enabled) {
        if (info.project.use.hasTouch) await press(option);
        else await option.press('Space');
      }
      await play('#guidebook button');
    };
    await expect(at('#stage')).toHaveAccessibleName(boss.name + '討伐戰');
    await expect(at('#round')).toContainText(boss.moves[0].title);
    await idle();
    await expect(cards).toHaveCount(18);
    const start = await snapshot();
    await auto(false);
    await pair(8, 9);
    const firstPair = await snapshot();
    const firstPairHealth = await at('#dh').textContent();
    await expect(at('#lane0 .accept')).toHaveText('立即追擊');
    await expect(at('#lane0 .continue')).toHaveText('繼續配對');
    await play('#lane0 .continue');
    const legal = await cards.evaluateAll(tiles => {
      for (const [i, a] of tiles.entries()) {
        if (a.getAttribute('aria-disabled') === 'true') continue;
        const j = tiles.findIndex((b, j) => j > i && b.getAttribute('aria-disabled') !== 'true' &&
          b.getAttribute('data-c') === a.getAttribute('data-c'));
        if (j >= 0) return [i, j];
      }
      return [];
    });
    expect(legal).toHaveLength(2);
    await pair(legal[0], legal[1]);
    await expect(at('#lane0 .pairs')).toHaveText('✓');
    await play('#retry');
    await idle();
    expect(await snapshot()).toEqual(start);
    await pair(8, 9);
    expect(await snapshot()).toEqual(firstPair);
    expect(await at('#dh').textContent()).toBe(firstPairHealth);
    await play('#lane0 .accept');
    await idle();
    await expect(at('#lane0 .pairs')).toHaveText('✓');
    await play('#retry');
    await idle();
    expect(await snapshot()).toEqual(start);
    await auto(true);
    await pair(8, 9);
    await expect(at('#lane0 .pairs')).toHaveText('✓');
    await expect(at('#lane0 .continue')).toBeHidden();
    await play('#training');
    await play('#leave');
    await expect(page.locator('.recap')).toContainText(boss.name);
    await expect(page.locator('.recap .recipe')).toHaveAttribute('data-kind', key);
  });
}
