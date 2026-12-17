import { expect } from '@playwright/test';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createSimulator } from '../../scripts/hunt-simulation/runner.mjs';
import { simulationRandom } from '../../scripts/hunt-simulation/random.mjs';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

let simulator;
test.beforeAll(async () => { simulator = await createSimulator(); });

test('正式網站程式沒有模擬控制入口', async () => {
  const folder = 'dist/assets';
  for (const asset of await readdir(folder)) {
    if (!asset.endsWith('.js')) continue;
    const code = await readFile(join(folder, asset), 'utf8');
    expect(code).not.toContain('__starshoreHuntSimulation');
    expect(code).not.toContain('hunt-simulation');
  }
});

test('模擬可讓領隊和隊友分別使用指定的電腦作戰風格', async () => {
  const input = { boss: 'crab', seed: 11, team: [{ style: 'guard' }, { style: 'assault' }] };
  const run = await simulator.run(input);
  expect(run.waves[0].rows.map(row => row.cpuStyle)).toEqual(['guard', 'assault']);
  expect(run.trace.some(action => action.seat === 0 && action.kind === 'pair')).toBe(true);
  expect(run.status).toMatch(/^(win|loss)$/);
});

const cases = [
  {
    boss: 'crab', seed: 11, status: 'loss',
    turns: [
      [[0, 'pair', 0, 8], [0, 'pair', 0, 1], [0, 'finish'], [1, 'pair', 0, 5], [1, 'pair', 0, 2], [1, 'finish']],
      [[0, 'pair', 0, 1], [0, 'pair', 0, 1], [0, 'finish'], [1, 'pair', 0, 1], [1, 'pair', 1, 2], [1, 'finish']],
    ],
  },
  {
    boss: 'dragon', seed: 12, status: 'win',
    turns: [
      [[0, 'pair', 4, 13], [0, 'pair', 4, 5], [1, 'pair', 8, 13]],
      [[0, 'pair', 3, 20], [0, 'pair', 2, 5], [1, 'pair', 8, 18], [1, 'pair', 5, 7], [1, 'finish']],
      [[0, 'pair', 3, 10], [0, 'pair', 7, 8], [1, 'pair', 2, 12], [1, 'pair', 0, 10], [1, 'ward']],
      [[0, 'pair', 14, 16], [0, 'pair', 1, 4], [0, 'ward'], [1, 'pair', 9, 18], [1, 'pair', 11, 13]],
    ],
  },
];

for (const sample of cases) {
  test(sample.boss + ' 以相同種子與操作逐波核對公開建置和命令列模擬', async ({ page }, info) => {
    test.setTimeout(75_000);
    const team = ['chidori', 'homura'].map(hero => ({ hero, control: 'manual' }));
    const actions = sample.turns.flatMap((turn, i) =>
      turn.map(([seat, kind, ...indices]) => ({ wave: i + 1, seat, kind, indices }))
    );
    const input = { boss: sample.boss, seed: sample.seed, team, actions };
    const actual = await simulator.run(input);
    expect(actual.status).toBe(sample.status);
    expect(actual.wave).toBe(sample.turns.length);
    expect(await simulator.run(input)).toEqual(actual);
    await page.addInitScript({ content: `
      if (parent === window) {
        localStorage.setItem('starshore.hunt.port.25', ${JSON.stringify(JSON.stringify({
          target: sample.boss, team: 2, party: ['chidori', 'homura'], manual: '2', sound: false,
          preferences: { effects: 'simple', autoFollow: true },
        }))});
      } else {
        const seeded = (${simulationRandom.toString()})(${sample.seed});
        Math.random = seeded.random;
        Object.defineProperty(crypto, 'getRandomValues', { value: seeded.getRandomValues });
      }
    ` });

    const press = locator => info.project.use.hasTouch ? locator.tap() : locator.click();
    const battle = page.frameLocator('iframe');
    const at = selector => battle.locator(selector);
    const ready = () => expect(at('#training')).toBeEnabled();
    await page.goto('/');
    await press(page.getByRole('button', { name: '出發討伐', exact: true }));

    async function compare(snapshot) {
      await expect(at('#dh')).toHaveText(snapshot.boss + ' / 408');
      await expect(at('#score')).toContainText('合計 ' + snapshot.total + ' 點');
      await expect(at('#rivalCount')).toHaveText(snapshot.rival + ' 張');
      await expect(at('#aidState')).toHaveText(snapshot.aid ? '援護斬　全隊 1 次' : '援護斬　已使用');
      for (const [i, row] of snapshot.rows.entries()) {
        const lane = at('#lane' + i);
        const cards = await lane.locator('.card').evaluateAll(nodes => nodes.map(el => Number(el.dataset.c)));
        expect(cards).toEqual(row.cards);
        await expect(lane.locator('.hearts')).toHaveText('♥ ' + row.health);
        await expect(lane.locator('.active')).toHaveAccessibleName(new RegExp('充能 ' + row.charge + ' / 20'));
        expect(await lane.locator('.palm').evaluate(node => Number(node.style.getPropertyValue('--defense')))).toBe(row.defense);
        if (snapshot.event === 'settled') await expect(lane.locator('.message')).toContainText('威力 ' + row.power);
      }
      if (snapshot.event === 'ready') {
        await expect(at('#round b')).toHaveText(snapshot.attack.title);
        await expect(at('#stage')).toHaveAttribute('data-form', String(snapshot.attack.form));
      }
    }

    for (const [i, turn] of sample.turns.entries()) {
      await at('#skipCast').evaluate(button => button.click());
      await ready();
      const [given, settled] = actual.waves.filter(frame => frame.wave === i + 1);
      await compare(given);
      for (const [seat, kind, ...indices] of turn) {
        const lane = at('#lane' + seat);
        if (kind === 'pair') {
          const hand = lane.locator('.card');
          for (const index of indices) await press(hand.nth(index));
        } else {
          await press(lane.locator(kind === 'ward' ? '.charm' : '.accept'));
        }
        await ready();
      }
      await expect(at('#advance')).toBeVisible();
      await compare(settled);
      if (i === sample.turns.length - 1) await expect(at('#advance')).toHaveText('回港結算');
      await press(at('#advance'));
    }
    await expect(page.locator('.recap')).toContainText(sample.status === 'win' ? '討伐成功' : '討伐失敗');
    const stored = await page.evaluate(boss => JSON.parse(localStorage.getItem('starshore.hunt.port.25'))[boss], sample.boss);
    expect(stored).toMatchObject({ ore: actual.reward.ore, core: actual.reward.core, wins: Number(sample.status === 'win') });
  });
}
