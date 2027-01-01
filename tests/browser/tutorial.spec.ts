import type { Page } from '@playwright/test';
import { type Beat, lines } from '../../src/game/tutorial/lessons';
import type { BattleWindow } from './battle-hand';
import { boxOf, distance, expect, layout, lesson, overlaps, press, test, type TutorialWindow } from './tutorial-site';

test.describe.configure({ timeout: 90_000 });

/** 每一則指的東西。pick 指開場最好的那一對的第一張。 */
const targets: Partial<Record<Beat, string>> = {
  pick: '.hand:not(.rescue) .hc >> nth=2', count: '.hand:not(.rescue) .hc >> nth=4', charge: '.acts .skill', ward: '.acts .ward',
  aid: '.mate-card.need', 'aid-other': '.mate-card.need', 'aid-me': '.acts .aid-slot', 'aid-cut': '.rescue .hc.best', evolve: '.foe-next',
};

/** 守住那一課指現在最好的一對：指著盾牌的話，照著點什麼都不會發生。 */
const bestCard = (page: Page) => page.evaluate(() => {
  const { coach } = window as unknown as { coach: { sight: { best: number[] } } }, [first] = coach.sight.best!;
  return `.hand:not(.rescue) .hc[data-id="${first}"]`;
});

async function clear(page: Page, beat: Beat) {
  const { tip, say, face, skip, hand, links, cards, guard, buttons, screen } = await layout(page), { gesture } = lines[beat];
  if (gesture === 'none') expect(tip).toBeNull();
  else {
    const away = distance(tip!, await boxOf(page, targets[beat] ?? await bestCard(page)));
    if (gesture === 'point') { expect(away).toBeGreaterThan(0); expect(away).toBeLessThan(16); } else expect(away).toBe(0);
  }
  for (const part of [say, face, ...skip ? [skip] : []]) expect(overlaps(part, screen)).toBeCloseTo(part.w * part.h, 0);
  // 對話不蓋到牌、連數、守備；會收點擊的「略過」也不壓到按鈕。
  for (const item of [...cards, ...links, guard]) for (const part of [say, ...skip ? [skip] : []]) expect(overlaps(part, item)).toBe(0);
  if (skip) for (const item of buttons) expect(overlaps(skip, item)).toBeLessThan(item.w * item.h * .03);
  // 手可以擋到圖案，數字要看得到。
  if (hand) for (const link of links) expect(overlaps(hand, link)).toBeLessThan(link.w * link.h * .25);
}

for (const beat of Object.keys(lines) as Beat[]) test(`引導「${lines[beat].say}」指得準，不蓋到牌、連數和守備`, async ({ page, base }, { project }) => {
  test.skip(project.name === '桌面滑鼠' && !['pick', 'count', 'guard', 'aid'].includes(beat), '桌面只看代表的幾則');
  await lesson(page, base, beat);
  await press(page);
  await expect(page.locator('.coach-say .note')).toHaveText(lines[beat].say);
  // 讀屏唸的是同一句。
  await expect(page.locator('.battle > [role=status]').filter({ hasText: lines[beat].say })).toHaveCount(1);
  await expect(async () => clear(page, beat)).toPass({ timeout: 10_000 });
  expect(await page.evaluate(() => (window as unknown as TutorialWindow).battle.session.holding('lesson'))).toBe(lines[beat].hold);
  if (project.name === '桌面滑鼠' || !['count', 'guard', 'aid-cut'].includes(beat)) return;
  // 最小的手機，轉個大小也跟得上。
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(async () => clear(page, beat)).toPass({ timeout: 10_000 });
});

test('引導不擋操作：照手指點，一路教到守住；點別的牌也照樣選得起來', async ({ page, base, hasTouch }) => {
  const tap = async ({ x, y }: { x: number; y: number }) => hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const middle = async (selector: string) => { const { x, y, w, h } = await boxOf(page, selector); return { x: x + w / 2, y: y + h / 2 }; };
  const said = page.locator('.coach-say .note'), picked = () => page.evaluate(() => (window as unknown as TutorialWindow).battle.hand.picker.pick);
  await page.goto(`${base}&lesson=all`);
  await expect(said).toHaveText(lines.pick.say, { timeout: 60_000 });
  // 變暗的地方也點得到：先選一張沒被指的，再放掉。
  await tap(await middle('.hand:not(.rescue) .hc >> nth=1'));
  await expect.poll(picked).not.toBeNull();
  await tap(await middle('.hand:not(.rescue) .hc >> nth=1'));
  await expect.poll(picked).toBeNull();
  await expect(said).toHaveText(lines.pick.say);
  // 照手指真的停的位置點。
  const point = async () => { const at = await page.evaluate(async () => {
    const { guide } = (window as unknown as TutorialWindow).coach;
    guide.clock = ({ tap: 480, pair: 420 } as Record<string, number>)[guide.cue.line.gesture]!;
    guide.step(0);
    const { left, top } = document.querySelector('.coach-finger')!.getBoundingClientRect();
    return { x: left, y: top };
  }); await tap(at); };
  await point();
  await expect(said).toHaveText(lines.count.say);
  await point();
  await expect(said).toHaveText(lines.chain.say, { timeout: 15_000 });
  await expect(page.locator('.coach-skip')).toBeHidden();
  await expect(said).toHaveText(lines.guard.say, { timeout: 15_000 });
  // 這一課照手指點，也真的選得到牌。
  await expect.poll(picked).toBeNull();
  await point();
  await expect.poll(picked).not.toBeNull();
  await tap(await middle('.coach-skip'));
  await expect(page.locator('.coach')).toBeHidden();
  expect(await page.evaluate(() => { const w = window as unknown as TutorialWindow; return [w.coach.tutor.finished, w.battle.session.holding('lesson')]; })).toEqual([true, false]);
});

test('幫隊友斬牌：選起來之後手指還在同一張，照著點兩下就斬掉最好的那張', async ({ page, base, hasTouch }) => {
  await lesson(page, base, 'aid-cut');
  const said = page.locator('.coach-say .note'), best = page.locator('.rescue .hc.best');
  await expect(said).toHaveText(lines['aid-cut'].say);
  await expect(best.first()).toBeVisible();
  await press(page);
  const ids = await best.evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.id));
  // 指尖落在哪張牌上。
  const pointed = () => page.evaluate(() => {
    const { left, top } = document.querySelector('.coach-finger')!.getBoundingClientRect();
    const under = [...document.querySelectorAll<HTMLElement>('.rescue .hc')].find(card => { const box = card.getBoundingClientRect(); return left >= box.left && left <= box.right && top >= box.top && top <= box.bottom; });
    return { x: left, y: top, id: under?.dataset.id };
  });
  const tap = async ({ x, y }: { x: number; y: number }) => hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  // 檢視頁是快轉過來的，開場演出還沒收：先點一下空地跳過。
  await tap({ x: 420, y: 130 });
  await expect(page.locator('.battle')).not.toHaveClass(/deaf|bare/);
  await expect.poll(async () => (await pointed()).id).toBe(ids[0]);
  const first = await pointed();
  await tap(first);
  await expect(page.locator('.rescue .hc.pick')).toHaveAttribute('data-id', first.id!);
  await page.waitForTimeout(700);
  const second = await pointed();
  expect(second.id).toBe(first.id);
  await tap(second);
  await expect(page.locator('.rescue')).toBeHidden();
});

test('「牠換招了」照手指點招式牌就收掉，不必乾等', async ({ page, base, hasTouch }) => {
  await lesson(page, base, 'evolve');
  const said = page.locator('.coach-say .note').filter({ hasText: lines.evolve.say });
  await expect(said).toBeVisible();
  await page.waitForTimeout(600);
  const { x, y, w, h } = await boxOf(page, '.foe-next'), at = [x + w / 2, y + h / 2] as const;
  await (hasTouch ? page.touchscreen.tap(...at) : page.mouse.click(...at));
  await expect(said).toBeHidden({ timeout: 1500 });
});

test('電腦隊友自己援護不算學會，親手幫才算', async ({ page, base }, { project }) => {
  test.skip(project.name === '桌面滑鼠', '和手機同一套判斷');
  await lesson(page, base, 'aid');
  const knows = () => page.evaluate(() => (window as unknown as TutorialWindow).coach.tutor.knows('aid'));
  await page.evaluate(() => {
    const { coach, battle } = window as unknown as TutorialWindow;
    // 聽到之後引導就放行，先停住時間，電腦才不會真的搶先幫忙。再點一下跳過首領登場。
    battle.session.hold('test');
    coach.hear({ kind: 'act', entry: { type: 'move', act: 'aid', seat: 1, by: 2 } });
    document.querySelector('.battle')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  expect(await knows()).toBe(false);
  await page.locator('.mate-card.need').click();
  // 第一下選起來看結果，同一張再點一下才斬。
  await page.locator('.rescue .hc.best').first().click();
  expect(await knows()).toBe(false);
  await page.locator('.rescue .hc.pick').click();
  await page.evaluate(() => (window as unknown as TutorialWindow).battle.session.resume('test'));
  await expect.poll(knows).toBe(true);
});

test('減少動態時手指不晃，改成粗亮框', async ({ page, base }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await lesson(page, base, 'pick');
  const at = async () => (await layout(page)).tip!;
  const before = await at();
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(250); expect(distance(await at(), { ...before, w: 0, h: 0 })).toBeLessThan(.5); }
  expect(distance(before, await boxOf(page, targets.pick!))).toBe(0);
  await expect(page.locator('.coach-ring')).toBeHidden();
  expect(await page.locator('.coach-dim .rim').evaluate(rim => [getComputedStyle(rim).strokeWidth, getComputedStyle(rim).animationName])).toEqual(['5px', 'none']);
});

test('一般建置沒有引導檢視頁', async ({}, { project }) => {
  test.skip(project.name === '桌面滑鼠', '和裝置無關，跑一次就好');
  const { build } = await import('vite'), { mkdtemp, readdir, readFile, rm } = await import('node:fs/promises'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const text = async (viewer: boolean) => {
    const outDir = await mkdtemp(join(tmpdir(), 'starshore-plain-')), names = ['VITE_PUPPET_VIEWER'] as const, before = names.map(name => process.env[name]);
    if (viewer) process.env.VITE_PUPPET_VIEWER = '1'; else delete process.env.VITE_PUPPET_VIEWER;
    try {
      await build({ logLevel: 'error', build: { outDir } });
      return (await Promise.all((await readdir(outDir, { recursive: true })).filter(file => /\.(js|css|html)$/.test(file)).map(file => readFile(join(outDir, file), 'utf8')))).join('\n');
    } finally {
      names.forEach((name, i) => { if (before[i] === undefined) delete process.env[name]; else process.env[name] = before[i]; });
      await rm(outDir, { recursive: true, force: true });
    }
  };
  expect(await text(true)).toMatch(/引導檢視|lesson-view/);
  expect(await text(false)).not.toMatch(/引導檢視|lesson-view/);
});
