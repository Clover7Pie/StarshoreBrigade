import type { Page, TestInfo } from '@playwright/test';
import { agree, bestPair, canPick, enter, played, record, rehearse, spot, Touch } from './battle-hand';
import { clock, log, options, seat, state, type TeamWindow, until, watch } from './battle-team';
import { expectTidy } from './shell-audit';
import { expect, test } from './shell-site';

test.describe.configure({ timeout: 120_000 });
const touch = (info: TestInfo) => info.project.name === '橫向觸控模擬';
const tidy = (page: Page) => expectTidy(page, { ignore: '.sr, .fx, .tally, .loss' });
const mate = (page: Page, seat: number) => page.locator(`.mate-card[data-seat="${seat}"]`);
const kinds = async (page: Page) => (await log(page)).map(item => item.kind);

/** 種子 225：玩家先不動，焰華（1）和夜月（3）會沒守住、等人援護。 */
async function calling(page: Page, site: string) {
  await enter(page, site, 225);
  await watch(page);
  await until(page, battle => [1, 3].every(seat => battle.options(seat).aid === null));
  await expect(mate(page, 1)).toHaveClass(/need/);
  await expect(mate(page, 3)).toHaveClass(/need/);
  await expect(page.locator('.hc')).toHaveCount(18);
}
/** 用提示的最好一組打到自己收招為止。 */
async function finishMine(page: Page) {
  await clock(page, true);
  for (let i = 0; i < 4 && (await state(page)).rows[0]!.state === 'free'; i++) {
    const best = await bestPair(page);
    if (best) await page.evaluate(ids => { const { session, seat } = (window as unknown as TeamWindow).battle, { hand } = session.battle.state().rows[seat]!; session.command({ kind: 'pair', seat, indices: ids.map(id => hand.findIndex(card => card.id === id)) }); }, best);
    await page.waitForFunction(() => { const { session } = (window as unknown as TeamWindow).battle, now = session.battle.state(); return !now.busySeats.includes(0); });
  }
}
/** 現在操作的那一席故意配最差的兩對，一定守不住。 */
async function playBadly(page: Page) {
  await clock(page, true);
  for (let i = 0; i < 2; i++) {
    await page.waitForFunction(() => (window as unknown as TeamWindow).battle.book.open);
    await page.evaluate(() => {
      const { session, seat } = (window as unknown as TeamWindow).battle, { hand } = session.battle.state().rows[seat]!;
      const all = hand.flatMap((_, i) => session.battle.previewPartners(seat, i).map(item => ({ indices: [i, item.index], left: item.outside })));
      session.command({ kind: 'pair', seat, indices: all.sort((a, b) => b.left - a.left)[0]!.indices });
    });
  }
  await expect(page.locator('.end-turn')).toBeVisible();
}
const middle = async (page: Page, selector: string) => { const box = (await page.locator(selector).boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };

test('頭像寫的血量、充能、守住、出招，隨時和核心演到的一致', async ({ page, site }) => {
  await enter(page, site, 225);
  await canPick(page);
  const seen = { busy: 0, safe: 0, unsafe: 0 };
  for (let i = 0; i < 40; i++) {
    await clock(page, true);
    // 軟體繪圖忙碌時，90 毫秒內可能完全沒有更新。每次至少讓戰鬥走過一格。
    await Promise.all([
      page.waitForTimeout(90),
      page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => done()))),
    ]);
    await clock(page, false);
    const rows = await page.evaluate(() => new Promise<{ told: string; real: string }[]>(done => requestAnimationFrame(() => requestAnimationFrame(() => {
      const { session } = (window as unknown as TeamWindow).battle, acting = (session as unknown as { acting: Set<number> }).acting;
      done([1, 2, 3].map(seat => {
        const el = document.querySelector<HTMLElement>(`.mate-card[data-seat="${seat}"]`)!, row = session.shown.rows[seat]!, label = el.ariaLabel!;
        const safe = row.hand.length <= row.defense;
        const words = `血量 ${row.health}|${row.charge >= 20 ? '充能滿了' : `充能 ${row.charge}／20`}|${safe ? '守住了' : `還差 ${row.hand.length - row.defense} 張守住`}|${acting.has(seat) ? '正在出招' : ''}`.split('|');
        return { told: [el.querySelector('em')!.textContent, el.matches('.safe'), el.matches('.busy'), words.every(word => label.includes(word))].join(), real: [row.health, safe, acting.has(seat), true].join() };
      }));
    }))));
    for (const { told, real } of rows) { expect(told).toBe(real); const [, safe, busy] = real.split(','); if (busy === 'true') seen.busy++; if (safe === 'true') seen.safe++; else seen.unsafe++; }
  }
  expect(Math.min(seen.busy, seen.safe, seen.unsafe)).toBeGreaterThan(0);
});

test('點頭像接手：手牌、戰況列、預覽、出招、收招都換成那一席，原席位由電腦接著打', async ({ page, site }) => {
  await enter(page, site, 225);
  await canPick(page);
  await clock(page, false);
  await watch(page);
  const at = await middle(page, '.mate-card[data-seat="2"]');
  // 連點兩下也只換一次。
  await page.mouse.click(at.x, at.y); await page.mouse.click(at.x, at.y);
  await expect(page.getByRole('img', { name: /你操作雪乃/ })).toBeVisible();
  expect(await kinds(page)).toEqual(['takeover', 'delegate']);
  expect(await seat(page)).toBe(2);
  expect((await state(page)).manualSeats).toEqual([2]);
  // 千鳥補進雪乃原本那一格。
  expect(await page.locator('.mate-card').evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.seat))).toEqual(['1', '0', '3']);
  const ids = () => page.locator('.hand:not(.rescue) .hc').evaluateAll(cards => cards.map(card => [Number((card as HTMLElement).dataset.slot), Number((card as HTMLElement).dataset.id)]).sort((a, b) => a[0]! - b[0]!).map(card => card[1]));
  await expect.poll(ids).toEqual((await state(page)).rows[2]!.hand.map(card => card.id));
  await expect(page.getByRole('img', { name: `還要消 ${(await state(page)).rows[2]!.hand.length - 6} 張才守住` })).toBeVisible();

  // 照提示打：標示、預覽、實際都是雪乃的牌。
  await clock(page, true);
  await record(page, 2);
  const [first, second] = (await bestPair(page))!;
  await page.getByRole('button', { name: '提示一組好配對' }).click();
  await expect(page.locator('.hc.hint')).toHaveCount(2);
  const a = await spot(page, second);
  await expect(page.locator(`.hc[data-id="${first}"]`)).toHaveClass(/pick/);
  await page.mouse.click(a.x, a.y);
  await page.waitForFunction(() => (window as unknown as TeamWindow).played.length === 1);
  agree(await played(page));
  const pairs = (await log(page)).filter(item => item.kind === 'pair');
  expect(pairs.map(item => item.seat)).toEqual([2]);
  // 原本的千鳥由電腦打，玩家沒有替他下指令。
  await expect.poll(async () => (await state(page)).rows[0]!.pairs).toBeLessThan(2);
  // 再點回去也行。
  await mate(page, 0).click();
  await expect(page.getByRole('img', { name: /你操作千鳥/ })).toBeVisible();
  expect((await state(page)).manualSeats).toEqual([0]);
});

test('接手之後沒守住：收招寫的扣血和實際扣的都是那一席', async ({ page, site }) => {
  await enter(page, site, 225);
  await canPick(page);
  await clock(page, false);
  await watch(page);
  await mate(page, 2).click();
  await expect(page.getByRole('img', { name: /你操作雪乃/ })).toBeVisible();
  await playBadly(page);
  const button = page.locator('.end-turn');
  await expect(button).toHaveText(/收招 −\d+/);
  const told = Number((await button.textContent())!.match(/\d+/)![0]);
  // 援護要等到這一波結束都沒用掉，扣血才會和按鈕寫的一樣。
  await button.click();
  expect((await log(page)).filter(item => item.kind === 'finish')).toEqual([{ kind: 'finish', seat: 2 }]);
  const keep = page.locator('.keep-aid'), next = page.locator('.next-go, .results');
  await expect(keep.or(next)).toBeVisible({ timeout: 30_000 });
  if (await keep.count()) await keep.dispatchEvent('click');
  await expect(next).toBeVisible({ timeout: 30_000 });
  expect((await state(page)).rows[2]!.loss).toBe(told);
});

test('自己沒守住時，援護斬鈕會亮，可以請守住的隊友斬自己的牌', async ({ page, site }) => {
  await calling(page, site);
  await playBadly(page);
  await clock(page, false);
  await page.getByRole('button', { name: '援護斬，有人求援，點一下選牌' }).click();
  await expect(page.locator('.rescue .hc')).toHaveCount((await state(page)).rows[0]!.hand.length);
  // 選牌時不放收招鈕；返回後也不會馬上冒出來被連點按到。
  await expect(page.locator('.end-turn')).toHaveCount(0);
  const at = await middle(page, '.act-main');
  await page.getByRole('button', { name: '返回，不斬' }).click();
  await page.mouse.click(at.x, at.y);
  expect(await kinds(page)).not.toContain('finish');
  await expect(page.locator('.end-turn')).toBeVisible();
  await page.locator('.aid-slot').click();
  await page.locator('.rescue .hc').first().click();
  await page.locator('.rescue .hc').first().click();
  expect((await log(page)).at(-1)).toEqual({ kind: 'aid', seat: 0, indices: [0] });
  await clock(page, true);
  await expect(page.locator('.hand:not(.rescue)')).toBeVisible();
});

test('援護選到一半首領倒下：關掉選牌，放開手指也不出招', async ({ page, site }) => {
  await enter(page, site, 18);
  await rehearse(page, { boss: 133 });
  await watch(page);
  await until(page, battle => battle.options(2).aid === null);
  await mate(page, 2).click();
  await page.locator('.rescue .hc').first().click();
  const at = await middle(page, '.rescue .hc.pick');
  await page.mouse.move(at.x, at.y); await page.mouse.down();
  await page.evaluate(() => {
    const { session } = (window as unknown as TeamWindow).battle, { hand } = session.battle.state().rows[0]!;
    const last = hand.flatMap((_, i) => session.battle.previewPartners(0, i).map(item => ({ indices: [i, item.index], defeats: item.defeats }))).find(item => item.defeats)!;
    session.command({ kind: 'pair', seat: 0, indices: last.indices });
  });
  await expect(page.locator('.rescue')).toBeHidden();
  await page.mouse.up();
  await clock(page, true);
  await expect(page.locator('.results.win')).toBeVisible({ timeout: 30_000 });
  expect(await kinds(page)).toEqual(['aim', 'pair']);
});

test('選到一半、拖到一半時接手，都不會誤出招', async ({ page, site }, info) => {
  test.skip(!touch(info), '觸控');
  await enter(page, site, 225);
  await canPick(page);
  await clock(page, false);
  await watch(page);
  const [first, second] = (await bestPair(page))!, a = await spot(page, first), b = await spot(page, second), finger = await Touch.on(page), at = await middle(page, '.mate-card[data-seat="3"]');
  await finger.down(a); await finger.move(b);
  await expect(page.locator('.peek')).toBeVisible();
  await finger.down(b, at);
  await mate(page, 3).dispatchEvent('click');
  await expect(page.getByRole('img', { name: /你操作夜月/ })).toBeVisible();
  await finger.up();
  await page.waitForTimeout(100);
  expect((await kinds(page)).filter(kind => kind === 'pair')).toEqual([]);
  await expect(page.locator('.hc.pick')).toHaveCount(0);
});

test('援護：取消的三種方式都沒有出招，援護還在', async ({ page, site }) => {
  await calling(page, site);
  await expect(page.getByRole('button', { name: '援護斬，有人求援，點一下選牌' })).toBeVisible();
  const card = page.locator('.rescue .hc').nth(2), rescue = page.locator('.rescue');
  const ways: (() => Promise<void>)[] = [
    () => page.getByRole('button', { name: '返回，不斬' }).click(),
    () => mate(page, 1).click(),
    () => page.keyboard.press('Escape'),
  ];
  for (const [round, back] of ways.entries()) {
    await mate(page, 1).click();
    await expect(rescue).toBeVisible();
    await expect(page.locator('.hand:not(.rescue)')).toBeHidden();
    await expect(rescue.locator('.hc')).toHaveCount((await state(page)).rows[1]!.hand.length);
    await expect(page.getByText('選一張，幫焰華斬掉').first()).toBeVisible();
    if (round) { await card.click(); await expect(page.locator('.cut-now')).toBeVisible(); }
    await back();
    await expect(rescue).toBeHidden();
    await expect(page.locator('.hand:not(.rescue)')).toBeVisible();
  }
  expect(new Set(await kinds(page))).toEqual(new Set(['aim']));
  expect((await state(page)).aid).toBe(true);
  expect((await options(page, 1)).aid).toBeNull();
  // 核心沒有還在等：規則時間繼續走，玩家也能照常出牌。
  await clock(page, true);
  await expect(page.locator('.battle')).toHaveAttribute('data-state', 'pick');
  await expect(mate(page, 1)).toHaveClass(/need/);
});

test('援護：第一下只看結果，再點同一張才斬，結果和標示相同；用掉之後看得出來', async ({ page, site }) => {
  await calling(page, site);
  await mate(page, 3).click();
  const best = page.locator('.rescue .hc.best');
  await expect(best).toHaveCount(1);
  await expect(best.locator('.link')).toHaveText('3 連');
  await tidy(page);
  const id = Number(await best.getAttribute('data-id')), other = page.locator('.rescue .hc').first(), card = page.locator(`.rescue .hc[data-id="${id}"]`);
  await other.click();
  await card.click();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.peek .combo')).toHaveText(/3/);
  await expect(page.locator('.peek')).toContainText('守住');
  expect(await kinds(page)).toEqual(['aim']);
  await tidy(page);
  const index = (await state(page)).rows[3]!.hand.findIndex(item => item.id === id);
  // 連點三下，只斬一次，也不會按到後面的東西。
  const at = await middle(page, '.cut-now');
  for (let i = 0; i < 3; i++) await page.mouse.click(at.x, at.y);
  expect(await log(page)).toEqual([{ kind: 'aim', seat: 3 }, { kind: 'aid', seat: 3, indices: [index] }]);
  const now = await state(page);
  expect(now.aid).toBe(false);
  expect(now.rows[3]!.hand.length).toBeLessThanOrEqual(6);
  await clock(page, true);
  await expect(page.getByRole('button', { name: '援護斬，這場已經用掉了' })).toBeVisible();
  await expect(page.locator('.mate-card.need')).toHaveCount(0);
  await expect(mate(page, 3)).toHaveClass(/safe/);
  await page.locator('.aid-slot').click();
  await expect(page.locator('.toast')).toHaveText('這場的援護已經用掉了');
});

test('援護選到一半被打斷：別人先救了、核心不等了，都只是關掉選牌', async ({ page, site }) => {
  await calling(page, site);
  const command = (change: object) => page.evaluate(change => (window as unknown as TeamWindow).battle.session.command(change), change);
  const press = async () => { const at = await middle(page, '.rescue .hc.pick'); await page.mouse.move(at.x, at.y); await page.mouse.down(); };
  await mate(page, 1).click();
  await page.locator('.rescue .hc').first().click();
  await press();
  // 核心不再等（例如逾時）。手指這時才放開。
  await command({ kind: 'aim', seat: 1 });
  await expect(page.locator('.rescue')).toBeHidden();
  await page.mouse.up();
  await page.waitForTimeout(600);
  expect((await kinds(page)).filter(kind => kind !== 'aim')).toEqual([]);
  expect((await state(page)).aid).toBe(true);

  // 別人先救了。
  await mate(page, 1).click();
  await page.locator('.rescue .hc').first().click();
  await press();
  await command({ kind: 'aid', seat: 1, indices: [0] });
  await expect(page.locator('.rescue')).toBeHidden();
  await page.mouse.up();
  await page.waitForTimeout(600);
  expect((await kinds(page)).filter(kind => kind !== 'aim')).toEqual(['aid']);
  await clock(page, true);
  await canPick(page);
});

test('只剩電腦在等：停下來問，一鍵保留援護並一起收招，下一波還能用', async ({ page, site }) => {
  await calling(page, site);
  await finishMine(page);
  const keep = page.getByRole('button', { name: '保留援護，隊友直接收招' });
  await expect(keep).toBeVisible();
  await expect(page.locator('.ask')).toHaveText(/要援護嗎？\d 秒後電腦自己選/);
  await tidy(page);
  // 停著的時候規則時間不走。
  const time = () => page.evaluate(() => (window as unknown as TeamWindow).battle.session.battle.time), stopped = await time();
  await page.waitForTimeout(700);
  expect(await time()).toBe(stopped);

  // 按著頭像時這一波剛好收掉：放開不會接手，也不會援護。
  const at = await middle(page, '.mate-card[data-seat="1"]');
  await page.mouse.move(at.x, at.y); await page.mouse.down();
  const before = (await log(page)).length;
  await keep.dispatchEvent('click');
  await page.waitForFunction(() => (window as unknown as TeamWindow).battle.session.battle.state().phase !== 'play');
  await page.mouse.up();
  await page.waitForTimeout(100);
  expect((await log(page)).slice(before).map(item => item.kind)).toEqual(['keep-aid']);
  const now = await state(page);
  expect(now.aid).toBe(true);
  expect(now.rows.every(row => row.state === 'ready')).toBe(true);
  await page.getByRole('button', { name: '下一波' }).click();
  await canPick(page);
  await expect(page.getByRole('button', { name: '援護斬，全隊一場一次，還沒用' })).toBeVisible();
});

test('保留援護剛跳出來的連點不算；一直不選，電腦照原本的做法用掉援護，不會卡住', async ({ page, site }) => {
  await calling(page, site);
  await finishMine(page);
  await page.waitForSelector('.keep-aid');
  await page.evaluate(() => document.querySelector<HTMLElement>('.keep-aid')!.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true })));
  expect(await kinds(page)).not.toContain('keep-aid');
  // 打開選牌再返回，仍然可以選，不會卡住。
  await mate(page, 1).click();
  await expect(page.locator('.rescue')).toBeVisible();
  await page.getByRole('button', { name: '返回，不斬' }).click();
  await expect(page.locator('.keep-aid')).toBeVisible();
  await expect(page.getByRole('button', { name: '援護斬，這場已經用掉了' })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.next-go')).toBeVisible({ timeout: 20_000 });
  expect(await kinds(page)).not.toContain('aid');
});

test('只用鍵盤：選頭像、看牌、按住 Enter 不會誤斬、再按一次才斬', async ({ page, site }, info) => {
  test.skip(touch(info), '鍵盤');
  await calling(page, site);
  const tab = async (selector: string) => { for (let i = 0; i < 20 && !await page.evaluate(selector => document.activeElement?.matches(selector), selector); i++) await page.keyboard.press('Tab'); await expect(page.locator(selector)).toBeFocused(); };
  await tab('.mate-card[data-seat="1"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('.rescue .hc').first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.rescue .hc').nth(1)).toBeFocused();
  await expect(page.locator('.peek')).toBeVisible();
  await page.keyboard.down('Enter'); await page.keyboard.down('Enter'); await page.keyboard.down('Enter'); await page.keyboard.up('Enter');
  await expect(page.locator('.rescue .hc').nth(1)).toHaveAttribute('aria-pressed', 'true');
  expect(await kinds(page)).toEqual(['aim']);
  // 取消後焦點回到頭像，可以再開。
  await page.keyboard.press('Escape');
  await expect(mate(page, 1)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  expect((await log(page)).at(-1)).toMatchObject({ kind: 'aid', seat: 1, indices: [1] });
  // 接手也能用鍵盤。
  await clock(page, true);
  await page.waitForTimeout(600);
  await tab('.mate-card[data-seat="2"]');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('img', { name: /你操作雪乃/ })).toBeVisible();
});

test('頭像、提示都不蓋住血量和守備數字；28 張牌時頭像不擠到手牌', async ({ page, site }, info) => {
  await enter(page, site, 225);
  await rehearse(page, { boss: 200, rival: 290 });
  await canPick(page);
  await clock(page, false);
  await expect(page.locator('.hc')).toHaveCount(28);
  const squeezed = () => page.evaluate(() => {
    const cards = [...document.querySelectorAll('.hc, .rail')].map(el => el.getBoundingClientRect());
    return [...document.querySelectorAll('.mate-card')].map(el => el.getBoundingClientRect()).filter(a => a.height < 44 || cards.some(b => a.bottom > b.top && a.right > b.left && a.left < b.right && a.top < b.bottom)).length;
  });
  if (touch(info)) {
    // 比基準小的手機，手牌會多一排，頭像要讓開。
    await page.setViewportSize({ width: 667, height: 375 });
    await expect.poll(squeezed, { message: '小手機' }).toBe(0);
    await page.setViewportSize({ width: 844, height: 390 });
  }
  await expect.poll(squeezed).toBe(0);
  for (const { width, height } of await page.locator('.hc').evaluateAll(cards => cards.map(card => card.getBoundingClientRect().toJSON() as DOMRect))) { expect(width).toBeGreaterThanOrEqual(44); expect(height).toBeGreaterThanOrEqual(52); }
  // 接手時跳出提示，這時最容易蓋到數字。
  await mate(page, 1).click();
  await expect(page.locator('.toast')).toBeVisible();
  expect(await page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect(), hits = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const covers = [...document.querySelectorAll('.toast, .ask:not([hidden]), .foe-bar, .foe-next')].map(box), kept = [...document.querySelectorAll('.mate-card, .rail .guard, .rail .life, .rail .mine')];
    const mates = [...document.querySelectorAll('.mate-card')].map(box), cards = [...document.querySelectorAll('.hc, .rail')].map(box);
    return [...kept.filter(el => covers.some(cover => hits(cover, box(el)))).map(el => el.className), ...mates.filter(a => cards.some(b => hits(a, b))).map(() => '頭像擠到手牌')];
  })).toEqual([]);
  await tidy(page);
});

test('滑鼠按下頭像又拖開之後，改用鍵盤選另一位，第一下就生效', async ({ page, site }, info) => {
  test.skip(touch(info), '滑鼠與鍵盤');
  await enter(page, site, 225);
  await canPick(page);
  await clock(page, false);
  await watch(page);
  const { x, y } = await middle(page, '.mate-card[data-seat="1"]');
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + 300, y + 60); await page.mouse.up();
  expect(await kinds(page)).toEqual([]);
  await mate(page, 3).focus();
  await page.keyboard.press('Enter');
  expect(await kinds(page)).toEqual(['takeover', 'delegate']);
  expect(await seat(page)).toBe(3);
});
