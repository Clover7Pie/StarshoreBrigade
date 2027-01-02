import type { Page, TestInfo } from '@playwright/test';
import { agree, type BattleWindow, bestPair, canPick, enter, picker, pickStill, played, record, rehearse, sent, spot, Touch, turn } from './battle-hand';
import { expectTidy } from './shell-audit';
import { expect, test } from './shell-site';

test.describe.configure({ timeout: 240_000 });
const touch = (info: TestInfo) => info.project.name === '橫向觸控模擬';
// 給螢幕閱讀器唸的那一行只有 1 像素，不是畫面上的字；跳出來的傷害、連數是演出，會飛出原位。
const tidy = (page: Page) => expectTidy(page, { ignore: '.sr, .fx, .tally, .loss, .toast' });

/** 不經過手勢直接點兩張，等標示出來才點第二張。 */
async function choose(page: Page, [first, second]: readonly number[]) {
  await page.locator(`.hc[data-id="${first}"]`).dispatchEvent('click');
  await expect(page.locator(`.hc[data-id="${second}"] .link`)).toHaveText(/\d/);
  await page.locator(`.hc[data-id="${second}"]`).dispatchEvent('click');
}

const clock = (page: Page, run: boolean) => page.evaluate(run => {
  const { session } = (window as unknown as BattleWindow).battle;
  if (run) session.resume('test'); else session.hold('test');
}, run);

/** 照提示的最好一組一路打到打贏或倒下，傳回打了幾波。 */
async function fight(page: Page, pair: (first: number, second: number) => Promise<void>, press: (selector: string) => Promise<void>) {
  let waves = 0;
  for (let step = 0; step < 200; step++) {
    const now = await turn(page);
    if (now === 'end') {
      waves++;
      if (await page.evaluate(() => { const { boss, rows } = (window as unknown as BattleWindow).battle.session.shown; return !boss || rows.some(row => !row.health); })) return waves;
      await press('.next-go');
      await page.waitForFunction(() => (document.querySelector('.battle') as HTMLElement).dataset.state !== 'end');
    } else if (now === 'finish') {
      await press('.end-turn');
      await expect(page.locator('.end-turn')).toHaveCount(0);
    } else {
      // 手勢進行到一半，隊友可能剛好打倒首領。這裡要看的是手勢，先讓規則時間停著。
      await clock(page, false);
      const best = await bestPair(page), before = await sent(page), since = () => page.evaluate(before => (window as unknown as BattleWindow).sent.slice(before), before);
      if (best) {
        await pair(...best);
        await expect.poll(since, { message: '出招' }).toEqual(['pair']);
      }
      await clock(page, true);
    }
  }
  throw Error('打太久了');
}
async function finished(page: Page, waves: number) {
  const moves = await played(page);
  expect(moves.length).toBeGreaterThanOrEqual(waves);
  agree(moves);
  // 演出清單逐步套用的結果，要和核心的戰況相同。
  expect(await page.evaluate(() => {
    const { session } = (window as unknown as BattleWindow).battle, core = session.battle.state();
    return JSON.stringify({ ...session.shown, busySeats: 0 }) === JSON.stringify({ ...core, busySeats: 0 });
  })).toBe(true);
}

test('滑鼠打完一整場：停留看預覽，標示、預覽、實際出招一致', async ({ page, site }, info) => {
  test.skip(touch(info), '滑鼠');
  await enter(page, site);
  await record(page, 4);
  const waves = await fight(page, async (first, second) => {
    const a = await spot(page, first);
    await page.mouse.click(a.x, a.y);
    await expect(page.locator(`.hc[data-id="${first}"]`)).toHaveClass(/pick/);
    const b = await spot(page, second);
    await page.mouse.move(b.x, b.y, { steps: 3 });
    await expect(page.locator('.peek')).toBeVisible();
    await page.mouse.click(b.x, b.y);
  }, selector => page.locator(selector).click());
  await finished(page, waves);
});

test('鍵盤打完一整場', async ({ page, site }, info) => {
  test.skip(touch(info), '鍵盤');
  await enter(page, site, 7);
  await record(page, 4);
  const go = async (id: number) => {
    for (let i = 0; i < 40; i++) {
      const at = await page.evaluate(id => [document.activeElement?.getAttribute('data-slot') ?? null, document.querySelector(`.hc[data-id="${id}"]`)!.getAttribute('data-slot')], id);
      if (at[0] === at[1]) return;
      await page.keyboard.press(at[0] === null || Number(at[0]) < Number(at[1]) ? 'ArrowRight' : 'ArrowLeft');
    }
    throw Error('方向鍵走不到那張牌');
  };
  const waves = await fight(page, async (first, second) => {
    await go(first);
    await page.keyboard.press('Enter');
    await expect(page.locator(`.hc[data-id="${first}"]`)).toHaveAttribute('aria-pressed', 'true');
    await go(second);
    // 方向鍵換牌後，下一格才重畫預覽。和滑鼠那邊的 spot 一樣，等畫好才比，不然比到的是上一張的連數。
    await page.waitForFunction(() => !(window as unknown as BattleWindow).battle.hand.dirty);
    await expect(page.locator('.peek')).toBeVisible();
    await page.keyboard.press('Space');
  }, async selector => {
    for (let i = 0; i < 12 && !await page.evaluate(selector => document.activeElement?.matches(selector), selector); i++) await page.keyboard.press('Tab');
    await expect(page.locator(selector)).toBeFocused();
    await page.keyboard.press('Enter');
  });
  await finished(page, waves);
});

test('觸控打完一整場：先按住看預覽，放開不出招，再點才出招', async ({ page, site }, info) => {
  test.skip(!touch(info), '觸控');
  await enter(page, site);
  await record(page, 4);
  const finger = await Touch.on(page);
  let turns = 0;
  const waves = await fight(page, async (first, second) => {
    const a = await spot(page, first), b = await spot(page, second), before = await sent(page);
    if (turns++ % 2) {
      // 直接拖過去
      await finger.down(a);
      await finger.move({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      await finger.move(b);
      await expect(page.locator('.peek')).toBeVisible();
      await finger.up();
      return;
    }
    await finger.tap(a);
    await expect(page.locator(`.hc[data-id="${first}"]`)).toHaveClass(/pick/);
    await finger.down(b);
    await expect(page.locator('.peek')).toBeVisible();
    await finger.up();
    await expect(page.locator('.peek')).toBeHidden();
    expect(await sent(page)).toBe(before);
    await finger.tap(b);
  }, async selector => { const box = (await page.locator(selector).boundingBox())!; await finger.tap({ x: box.x + box.width / 2, y: box.y + box.height / 2 }); });
  await finished(page, waves);
});

test('選第一張後，每張能配的都標出核心回報的連數，最高的最醒目，不能配的變暗', async ({ page, site }) => {
  await enter(page, site);
  await canPick(page);
  const ways = new Set<string>();
  const count = await page.locator('.hc').count();
  for (let index = 0; index < count; index++) {
    const id = Number(await page.locator(`.hc[data-slot="${index}"]`).getAttribute('data-id'));
    // 直接點，不經過手勢，這裡只看標示。
    await page.locator(`.hc[data-id="${id}"]`).dispatchEvent('click');
    await expect(page.locator(`.hc[data-id="${id}"]`)).toHaveClass(/pick/);
    const read = () => page.evaluate(id => {
      const { session, seat } = (window as unknown as BattleWindow).battle, { hand } = session.battle.state().rows[seat]!;
      const partners = session.battle.previewPartners(seat, hand.findIndex(card => card.id === id));
      const top = Math.max(0, ...partners.map(item => item.chain));
      const core = hand.map((card, i) => { const item = partners.find(item => item.index === i); return card.id === id ? 'pick' : item ? `${item.chain}/${item.by}` : 'dim'; });
      const seen = hand.map(card => {
        const el = document.querySelector<HTMLElement>(`.hc[data-id="${card.id}"]`)!, art = el.querySelector<HTMLElement>('.art');
        return el.matches('.pick') ? 'pick' : el.matches('.lit') ? `${parseInt(el.querySelector('.link')!.textContent!)}/${art?.dataset.by ?? 'same'}` : el.matches('.dim') ? 'dim' : '沒標';
      });
      const best = [...document.querySelectorAll('.hc.best .link')].map(el => parseInt(el.textContent!));
      return { core: core.join(), seen: seen.join(), best: best.join(), top: top > 1 ? String(top) : '' };
    }, id);
    await expect.poll(async () => { const { core, seen, best, top } = await read(); return seen === core && best === top; }, { message: `第 ${index + 1} 張的標示` }).toBe(true);
    for (const by of (await read()).core.match(/same|sword|surge/g) ?? []) ways.add(by);
    if (index === 3) await tidy(page);
    // 再點一次取消，下一張才是重新選。
    await page.locator(`.hc[data-id="${id}"]`).dispatchEvent('click');
    await expect(page.locator('.hc.pick')).toHaveCount(0);
  }
  expect([...ways].sort()).toEqual(['same', 'sword']);
});

test('第二對可以引雷，標示和劍技不同', async ({ page, site }) => {
  await enter(page, site);
  await record(page);
  const best = (await bestPair(page))!;
  await choose(page, best);
  await page.waitForFunction(() => { const w = window as unknown as BattleWindow; return w.played.length === 1 && w.battle.book.open; }, null, { timeout: 60_000 });
  const thunder = page.locator('.hc[data-kind=thunder]').first();
  await expect(thunder).toBeVisible();
  await thunder.dispatchEvent('click');
  await expect(page.locator('.hc .art[data-by=surge]').first()).toBeVisible();
  await expect(page.locator('.hc .art[data-by=sword]')).toHaveCount(0);
  await expect(page.locator('.hc[aria-label*="靠引雷"]').first()).toBeVisible();
  agree(await played(page));
});

test('改選、取消、拖到不能配的牌、連點、多指、轉向、切到背景，都不會卡住或誤出招', async ({ page, site }, info) => {
  test.skip(!touch(info), '觸控');
  await enter(page, site);
  await record(page);
  const finger = await Touch.on(page), [first, second] = (await bestPair(page))!, a = await spot(page, first), b = await spot(page, second);
  const other = await page.evaluate(([first]) => {
    const { session, seat } = (window as unknown as BattleWindow).battle, { hand } = session.battle.state().rows[seat]!, at = hand.findIndex(card => card.id === first);
    return hand.find((card, i) => i !== at && !session.battle.previewPair(seat, at, i))!.id;
  }, [first]), c = await spot(page, other);
  const pick = async () => (await picker(page)).pick;

  // 點同一張取消，點別張改選
  await finger.tap(a); expect(await pick()).toBe(first);
  await finger.tap(a); expect(await pick()).toBeNull();
  await finger.tap(a); await finger.tap(c); expect(await pick()).toBe(other);
  await finger.tap(c); expect(await pick()).toBeNull();

  // 拖到不能配的牌、拖到空白處放開：留著第一張，不出招
  await finger.down(a); await finger.move(c); expect(await picker(page)).toEqual({ pick: first, target: null, mode: 'drag' }); await finger.up();
  await finger.down(a); await finger.move(b); await expect(page.locator('.peek')).toBeVisible(); await finger.move({ x: b.x, y: 60 }); await finger.up();
  expect(await picker(page)).toEqual({ pick: first, target: null, mode: 'idle' });

  // 按住預覽後滑到別張再放開，只關閉預覽
  await finger.down(b); await expect(page.locator('.peek')).toBeVisible(); await finger.move(c); await finger.move(b); await finger.up();
  await expect(page.locator('.peek')).toBeHidden();
  expect(await sent(page)).toBe(0);

  // 第二根手指加入、放開，都不算數
  await finger.down(b); await finger.down(b, c); await finger.move(b, a);
  await expect(page.locator('.peek')).toBeVisible();
  await finger.up();
  expect(await sent(page)).toBe(0);

  // 拖到一半系統取消、轉成直拿、切到背景
  await finger.down(a); await finger.move(b); await finger.cancel();
  expect(await sent(page)).toBe(0);
  await finger.down(a); await finger.move(b);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect.poll(async () => (await picker(page)).mode).toBe('idle');
  await finger.up();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByRole('alertdialog')).toBeHidden();
  expect(await sent(page)).toBe(0);
  const a2 = await spot(page, first), b2 = await spot(page, second);
  await finger.down(a2); await finger.move(b2);
  const hide = (hidden: boolean) => page.evaluate(hidden => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  await hide(true);
  await finger.up();
  expect((await picker(page)).mode).toBe('idle');
  expect(await sent(page)).toBe(0);
  await hide(false);

  // 連點能配的牌很多下，只出一招；出招途中再點也不會接著出招
  if (await pick() !== first) await finger.tap(a2);
  const started = await page.evaluate(() => performance.now());
  for (let i = 0; i < 6; i++) await finger.tap(b2);
  console.log('連點六次', await page.evaluate(start => ({
    ms: Math.round(performance.now() - start),
    commands: (window as unknown as BattleWindow).sent,
    played: (window as unknown as BattleWindow).played.length,
  }), started));
  expect(await sent(page)).toBe(1);
  await page.waitForFunction(() => (window as unknown as BattleWindow).played.length === 1, null, { timeout: 60_000 });
  expect(await sent(page)).toBe(1);
  agree(await played(page));
  // 之後還能正常操作
  expect(['pick', 'finish', 'end']).toContain(await turn(page));
});

test('收招按鈕寫的扣血，和實際扣的一樣', async ({ page, site }) => {
  await enter(page, site);
  await record(page, 4);
  // 故意配最差的，一定守不住。
  for (;;) {
    const now = await turn(page);
    if (now !== 'pick') break;
    const before = await sent(page), pair = await page.evaluate(() => {
      const { session, seat } = (window as unknown as BattleWindow).battle, { hand } = session.battle.state().rows[seat]!;
      const all = hand.flatMap((card, i) => session.battle.previewPartners(seat, i).map(item => ({ ids: [card.id, hand[item.index]!.id], chain: item.chain })));
      return all.sort((x, y) => x.chain - y.chain)[0]?.ids ?? null;
    });
    if (!pair) continue;
    await choose(page, pair);
    await expect.poll(() => sent(page)).toBe(before + 1);
  }
  const button = page.locator('.end-turn');
  await expect(button).toHaveText(/收招 −\d+/);
  const told = Number((await button.textContent())!.match(/\d+/)![0]);
  await tidy(page);
  await button.click();
  expect(await turn(page)).toBe('end');
  expect(await page.evaluate(() => (window as unknown as BattleWindow).battle.session.shown.rows[0]!.loss)).toBe(told);
  agree(await played(page));
});

test('第四階 28 張牌：每張至少 44×52，看得出接續方向，資訊都在', async ({ page, site }) => {
  await enter(page, site);
  await rehearse(page, { boss: 200, rival: 290 });
  // 隊友出牌會改變血量和牌陣張數：一能選牌就停住規則時間，等畫面上的牌陣和戰況一致再一項一項比
  const rival = () => page.evaluate(() => (window as unknown as BattleWindow).battle.session.shown.rival);
  await pickStill(page);
  await expect.poll(async () => [await page.locator('.foe-deck b').innerText(), await rival()].map(Number)).toEqual([await rival(), await rival()]);
  await expect(page.locator('.hc')).toHaveCount(28);
  const sizes = await page.locator('.hc').evaluateAll(cards => cards.map(card => { const { width, height } = card.getBoundingClientRect(); return [width, height]; }));
  for (const [width, height] of sizes) { expect(width).toBeGreaterThanOrEqual(44); expect(height).toBeGreaterThanOrEqual(52); }
  await expect(page.locator('.hand-back .flow')).toHaveCount(1);
  await expect(page.locator('.hc[data-kind=fifth]').first()).toHaveAccessibleName(/^潮牌，第 \d+ 張，共 28 張/);
  await tidy(page);

  await expect(page.getByRole('meter', { name: '潮甲巨蟹的血量' })).toHaveAttribute('aria-valuetext', '200，第 4 階，共 4 階');
  await expect(page.getByRole('img', { name: /潮甲巨蟹下一招：怒潮崩岸，每人 \d+ 張牌/ })).toBeVisible();
  await expect(page.getByRole('img', { name: '還要消 22 張才守住' })).toBeVisible();
  await expect(page.getByRole('img', { name: /血量 12，現在收招會扣 12/ })).toBeVisible();
  await expect(page.getByRole('img', { name: '還能配 2 對' })).toBeVisible();

  // 牌陣點開看得到存的牌，開著時規則時間停住
  const time = () => page.evaluate(() => (window as unknown as BattleWindow).battle.session.battle.time);
  await page.getByRole('button', { name: /首領的牌陣/ }).click();
  const sheet = page.getByRole('dialog', { name: '首領的牌陣' });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.deck-cards img')).toHaveCount(await rival());
  // 換成只有牌陣開著，時間照樣停住
  await clock(page, true);
  const stopped = await time();
  await page.waitForTimeout(300);
  expect(await time()).toBe(stopped);
  await page.getByRole('button', { name: '關閉' }).click();
  await expect(sheet).toBeHidden();
  await expect.poll(time).toBeGreaterThan(stopped);
});

test('打贏後收掉下一招和守備提示，蓋上結算', async ({ page, site }) => {
  await enter(page, site, 11);
  await rehearse(page, { boss: 2, rival: 290 });
  // 首領只剩 2 血，隊友隨時會打倒牠：輪到玩家的那一刻就停住時間，由玩家打最後一下。
  await page.waitForFunction(() => {
    if (!document.querySelector('.battle[data-state=pick]')) return false;
    (window as unknown as BattleWindow).battle.session.hold('test');
    return true;
  }, null, { timeout: 60_000 });
  await record(page, 4);
  await choose(page, (await bestPair(page))!);
  await clock(page, true);
  // 出招後畫面晚一格才更新，先等舊的「可以選牌」過去。
  await page.waitForSelector('.battle:not([data-state=pick])');
  expect(await turn(page)).toBe('end');
  expect(await page.evaluate(() => (window as unknown as BattleWindow).battle.session.shown.boss)).toBe(0);
  await expect(page.locator('.foe-next')).toBeHidden();
  await expect(page.locator('.rail .guard')).toBeHidden();
  await expect(page.locator('.next-go')).toHaveCount(0);
  await tidy(page);
  await page.locator('.results').getByRole('button', { name: '完成' }).click();
  await expect(page.locator('.battle')).toHaveCount(0);
});

test('提示會亮出一組最好的配對，但不替玩家出招；按 Esc 取消', async ({ page, site }) => {
  await enter(page, site);
  await record(page);
  const best = (await bestPair(page))!;
  await page.getByRole('button', { name: '提示一組好配對' }).click();
  await expect(page.locator('.hc.hint')).toHaveCount(2);
  expect(await page.locator('.hc.hint').evaluateAll(cards => cards.map(card => Number((card as HTMLElement).dataset.id)).sort((a, b) => a - b))).toEqual([...best].sort((a, b) => a - b));
  expect(await sent(page)).toBe(0);
  await page.keyboard.press('Escape');
  expect((await picker(page)).pick).toBeNull();
  expect(await page.evaluate(() => (window as unknown as BattleWindow).starshore.nav.path.at(-1))).toBe('battle');
});

test('拿起牌之後前面的牌被消掉，拖曳的牌仍跟在手指旁邊', async ({ page, site }, info) => {
  test.skip(!touch(info), '觸控');
  await enter(page, site);
  await pickStill(page);
  const id = Number(await page.locator('.hc[data-slot="6"]').getAttribute('data-id')), from = await spot(page, id), finger = await Touch.on(page);
  await finger.down(from);
  // 畫面上前四張不見了，等同隊友的連動讓牌往前補位。
  await page.evaluate(() => {
    const { session, seat, hand } = (window as unknown as BattleWindow).battle, shown = structuredClone(session.shown);
    shown.rows[seat]!.hand.splice(0, 4);
    session.shown = shown; hand.dirty = true;
  });
  await expect(page.locator(`.hc[data-id="${id}"]`)).toHaveAttribute('data-slot', '2');
  const to = { x: from.x - 60, y: from.y + 70 };
  await finger.move(to);
  await expect(page.locator(`.hc[data-id="${id}"]`)).toHaveClass(/drag/);
  await expect.poll(async () => { const box = (await page.locator(`.hc[data-id="${id}"] .face`).boundingBox())!; return Math.abs(box.x + box.width / 2 - to.x) / box.width; }, { message: '離手指幾張牌寬' }).toBeLessThan(1.8);
  await finger.cancel();
});

test('牌上的記號消失時，畫面跟著拿掉：流沙移動完，箭頭不留在牌上', async ({ page, site }) => {
  await enter(page, site, 7, 'sand');
  await canPick(page);
  const seals = () => page.evaluate(() => {
    const { battle: { session, seat } } = window as unknown as BattleWindow;
    return { real: session.battle.state().rows[seat]!.hand.filter(card => card.mark).length, drawn: document.querySelectorAll('.hand .hc:not(.burst) .seal').length };
  });
  expect(await seals()).toEqual({ real: 4, drawn: 4 });
  // 挑一對消完後手上還留著至少兩張箭頭牌的，才看得出記號有沒有拿掉。
  const kept = await page.evaluate(() => {
    const { battle: { session, seat } } = window as unknown as BattleWindow, { hand } = session.battle.state().rows[seat]!;
    for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) {
      const left = session.battle.previewPair(seat, a, b)?.hand.map(card => card.id), sand = hand.filter(card => card.mark && left?.includes(card.id)).map(card => card.id);
      if (sand.length > 1 && session.command({ kind: 'pair', seat, indices: [a, b] })) return sand;
    }
    return [];
  });
  expect(kept.length).toBeGreaterThan(1);
  await expect.poll(async () => (await seals()).drawn, { timeout: 30_000 }).toBe(0);
  for (const id of kept) await expect(page.locator(`.hc[data-id="${id}"]:not(.burst)`)).toHaveCount(1);
});

/**
 * 蛛絲戰開場停住時間，把隊友接過來，找一對「消掉之後會牽動我這張牌」的隊友出招。
 * mine 是會被牽動的牌，other 是和它配得起來、不會跟著消失的另一張。
 */
async function webbed(page: Page, site: string, seed: number) {
  await enter(page, site, seed, 'silk');
  await pickStill(page);
  await record(page);
  return page.evaluate(() => {
    const { battle: { session, seat } } = window as unknown as BattleWindow, rows = () => session.battle.state().rows;
    const { hand } = rows()[seat]!;
    for (let mate = 0; mate < rows().length; mate++) {
      if (mate === seat) continue;
      session.command({ kind: 'takeover', seat: mate });
      const cards = rows()[mate]!.hand;
      for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
        const left = session.battle.previewPair(mate, a, b)?.hand.map(card => card.id);
        if (!left) continue;
        for (const [i, card] of hand.entries()) {
          if (card.mark?.link === undefined || !cards.some(c => c.mark?.link === card.mark!.link && !left.includes(c.id))) continue;
          const j = hand.findIndex((_, j) => Math.abs(i - j) > 3 && session.battle.previewPair(seat, i, j));
          if (j >= 0) return { mine: card.id, other: hand[j]!.id, mate, indices: [a, b] };
        }
      }
    }
    return null;
  });
}

test('拿著或選著的牌被隊友牽動消掉：不誤出招，畫面照常能打', async ({ page, site }, info) => {
  const finger = touch(info) ? await Touch.on(page) : null;
  const down = async (at: { x: number; y: number }) => { if (finger) await finger.down(at); else { await page.mouse.move(at.x, at.y); await page.mouse.down(); } };
  const move = async (to: { x: number; y: number }) => { if (finger) await finger.move(to); else await page.mouse.move(to.x, to.y, { steps: 4 }); };
  const up = async () => { if (finger) await finger.up(); else await page.mouse.up(); };
  const card = (id: number) => page.locator(`.hc[data-id="${id}"]`);
  const holding = (id: number) => expect.poll(async () => (await picker(page)).pick).toBe(id);
  const nothing = { pick: null, target: null, mode: 'idle' };

  for (const how of ['拖曳中', '已選取', '按著配對的另一張'] as const) {
    const found = (await webbed(page, site, 2))!;
    expect(found, how).not.toBeNull();
    const { mine, other, mate, indices } = found;
    /** 隊友出招，我的那張立刻不在核心手牌裡。傳回目前為止成立的指令數。 */
    const pull = async () => {
      expect(await page.evaluate(({ mate, indices }) => (window as unknown as BattleWindow).battle.session.command({ kind: 'pair', seat: mate, indices }), { mate, indices })).toBe(true);
      expect(await page.evaluate(mine => {
        const { battle: { session, seat } } = window as unknown as BattleWindow, { hand } = session.battle.state().rows[seat]!;
        return hand.some(card => card.id === mine);
      }, mine)).toBe(false);
      return sent(page);
    };
    let before: number;
    if (how === '拖曳中') {
      const from = await spot(page, mine);
      await down(from);
      await move({ x: from.x - 60, y: from.y - 80 });
      await expect(card(mine)).toHaveClass(/drag/);
      before = await pull();
      await expect.poll(() => picker(page), { message: how }).toEqual(nothing);
      // 手還沒放開，牌在畫面上也收掉了；移到另一張上面放開不算出招。
      await clock(page, true);
      await expect(card(mine)).toHaveCount(0, { timeout: 30_000 });
      await move(await spot(page, other));
      await up();
    } else if (how === '已選取') {
      await card(mine).dispatchEvent('click');
      await holding(mine);
      before = await pull();
      await expect.poll(() => picker(page), { message: how }).toEqual(nothing);
      await clock(page, true);
      await expect(card(mine)).toHaveCount(0, { timeout: 30_000 });
      // 原本配得起來的那張，現在點下去只是選起來。
      await card(other).dispatchEvent('click');
      await holding(other);
      await card(other).dispatchEvent('click');
    } else {
      await card(mine).dispatchEvent('click');
      await holding(mine);
      await down(await spot(page, other));
      before = await pull();
      await expect.poll(async () => (await picker(page)).pick === mine, { message: how }).toBe(false);
      await up();
      await clock(page, true);
      await expect(card(mine)).toHaveCount(0, { timeout: 30_000 });
    }
    expect(await sent(page), how).toBe(before);
    await expect(page.locator('.hc.drag, .hc.gone, .hc.aim')).toHaveCount(0);
    // 沒有卡住：接著照常配下一對。
    await pickStill(page);
    if ((await picker(page)).pick !== null) await page.keyboard.press('Escape');
    const best = (await bestPair(page))!;
    await choose(page, best);
    await expect.poll(() => sent(page), { message: how + '之後出招' }).toBe(before + 1);
    await clock(page, true);
  }
});
