import { appendFileSync } from 'node:fs';
import type { CDPSession, Page } from '@playwright/test';
import type { BossId } from '../../src/hunt/roster';
import { patient } from './drawing';
import { atPort, begin, carry, choose, story } from './full-run';
import { arrived, expect, stats, test } from './shell-site';

// 十隻首領輪流走一遍戰場、圖鑑、戰後對話再回港口，走兩輪：第二輪回到港口時，用掉的東西不能比第一輪多。
// 單一隻首領進出戰場有沒有釋放乾淨，在各首領自己的測試裡。
test.describe.configure({ timeout: 300_000 });
// 按不到就早點失敗，不要耗到整條逾時。
test.use({ actionTimeout: 45_000 });
const all: BossId[] = ['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk', 'dragon', 'eclipse'];
// 一組兩隻，雲端用軟體畫圖也有餘裕；兩輪之間還隔著另一隻，才是真的進出過。
const groups: [string, BossId[]][] = [['巨蟹、玄龜', all.slice(0, 2)], ['巨鹿、炎蜥', all.slice(2, 4)], ['九尾狐、帝蠍', all.slice(4, 6)], ['天鵬、蛛后', all.slice(6, 8)], ['白龍、魔狼', all.slice(8)]];
const facilities = (page: Page, name: RegExp) => page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name }).click();

/** 先清掉沒人用的東西再量。 */
async function used(page: Page, cdp: CDPSession) {
  // 港口的人和狼要載完才算數：連續一秒不變。
  let last = '', same = 0, now = await stats(page);
  while (same < patient(4)) { await page.waitForTimeout(250); now = await stats(page); const text = `${now.textures}/${now.geometries}`; same = text === last ? same + 1 : 0; last = text; }
  for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics'), value = (name: string) => metrics.find(one => one.name === name)!.value;
  return { textures: now.textures, geometries: now.geometries, heap: value('JSHeapUsedSize') / 2 ** 20, nodes: value('Nodes'), listeners: value('JSEventListeners') };
}

for (const [name, group] of groups) test(`${name}各走兩輪戰場、圖鑑、劇情，記憶體不會越用越多`, async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '和視窗大小無關，挑畫面小、軟體畫得快的跑');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const won = { seen: true, wins: 3, ore: 4, core: 1, best: 9, fastest: 5 }, everyone = ['chidori', 'homura', 'yukino', 'yozuki'];
  await carry(page, { version: 26, team: 4, maxTeam: 4, scene: 'port', partners: everyone, party: everyone, ...Object.fromEntries(all.map(id => [id, won])),
    story: ['prologue', 'join:yukino', 'join:yozuki', 'chapter:2', 'chapter:3', 'ending', ...all.flatMap(id => ['before:' + id, 'after:' + id])], hints: all.map(id => 'map:lit:' + id) });
  await begin(page, site); await atPort(page);
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  const laps: Awaited<ReturnType<typeof used>>[][] = [[], []];
  for (const lap of laps) for (const boss of group) {
    await facilities(page, /公會/); await arrived(page, 'map');
    await choose(page, boss);
    await page.getByRole('button', { name: /用上次的隊伍出發/ }).click();
    await arrived(page, 'battle'); await page.mouse.click(300, 60);
    // 不用 canPick：它會拿著戰鬥畫面的元素不放，整個畫面就收不回來，量到的是測試自己漏的。
    await page.locator('.battle[data-state=pick]').waitFor({ timeout: 60_000 });
    await page.goBack(); await arrived(page, 'map');
    await page.getByRole('button', { name: '回港口' }).click(); await atPort(page);
    await page.locator('.port-resume [data-drop]').click();
    await facilities(page, /圖鑑館/); await arrived(page, 'codex');
    const fine = page.getByRole('button', { name: '知道了' }); if (await fine.isVisible()) await fine.click();
    await page.getByRole('navigation', { name: '選擇巨獸' }).getByRole('button').nth(all.indexOf(boss)).click();
    await expect(page.locator(`.codex-window.live[data-shown=${boss}]`)).toBeVisible();
    await page.getByRole('button', { name: '劇情回顧' }).click();
    await page.locator(`.codex-card[data-tale="after-${boss}"]`).click();
    await story(page, 'after-' + boss, 'skip'); await arrived(page, 'codex');
    await page.getByRole('button', { name: '回港口' }).click(); await atPort(page);
    lap.push(await used(page, cdp));
  }
  const [first, second] = laps as [typeof laps[0], typeof laps[0]];
  if (process.env.MEMORY_LOG) for (const [i, lap] of laps.entries()) lap.forEach((one, j) => appendFileSync(process.env.MEMORY_LOG!, [i + 1, group[j], one.textures, one.geometries, one.heap.toFixed(1), one.nodes, one.listeners].join('\t') + '\n'));
  // 港口偶爾會晚一點載完幾個模型，所以和第一輪最多的時候比。
  for (const kind of ['textures', 'geometries'] as const) for (const [i, boss] of group.entries()) expect(second[i]![kind], `${boss} ${kind}`).toBeLessThanOrEqual(Math.max(...first.map(one => one[kind])));
  // 第一輪會陸續載入各首領的程式，所以比兩輪走完的那一刻；3 MB 是記憶體整理時間差的餘裕。
  const a = first.at(-1)!, b = second.at(-1)!;
  expect(b.heap).toBeLessThan(a.heap + 3);
  expect(b.nodes).toBeLessThan(a.nodes * 1.1 + 100);
  expect(b.listeners).toBeLessThan(a.listeners * 1.1 + 20);
});
