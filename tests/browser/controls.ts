import { type Locator, type Page } from '@playwright/test';
import type { Opening } from '../../src/session/local';


// 僅替換舊版單人戰鬥的初始戰況。與實際遊玩共用已建置的程式，不攔截指令或結果。
export async function start(page: Page, options: Partial<Opening>) {
  await page.route('**/classic.html', async route => {
    const response = await route.fetch();
    const html = await response.text();
    const body = html.replace('id="encounter">{}</script>', () =>
      'id="encounter">' + JSON.stringify({ seed: 8, ...options }) + '</script>');
    await route.fulfill({ response, body });
  });
  await page.goto('/classic.html');
}

export const physical = { draws: Array(30).fill('物'), ailments:false };
export function controls(page: Page, touch = false) {
  const press = (b: Locator) => touch ? b.tap() : b.click();
  const button = (name: RegExp | string) => page.getByRole('button', { name });
  const rows = page.getByRole('log').getByRole('listitem');
  return {
    press, button, rows,
    player: page.getByRole('region', { name: '女劍士戰況' }),
    dragon: page.getByRole('region', { name: '白龍戰況' }),
    card: (n: number) => button(new RegExp('^手牌 ' + n + ' ')),
    cast: button(/^(迅斬|迴旋斬|破浪斬)/),
  };
}
