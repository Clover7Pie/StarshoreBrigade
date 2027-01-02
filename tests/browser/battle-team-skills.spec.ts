import type { Page, TestInfo } from '@playwright/test';
import { bestPair, Touch } from './battle-hand';
import { begin, clock, log, options, playPair, state, type TeamWindow } from './battle-team';
import { patient } from './drawing';
import { expectTidy } from './shell-audit';
import { expect, test } from './shell-site';

// 主動技、護符、追擊與繼續配對、合力橫條、收招警告。巨蟹種子 8：第一對就能守住；種子 225：故意配最差的兩對一定守不住。
test.describe.configure({ timeout: 120_000 });
const touch = (info: TestInfo) => info.project.name === '橫向觸控模擬';
const tidy = (page: Page) => expectTidy(page, { ignore: '.sr, .fx, .tally, .loss' });
const kinds = async (page: Page) => (await log(page)).map(item => item.kind);
const middle = async (page: Page, selector: string) => { const box = (await page.locator(selector).boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
/** 照位置點。標成不能用的按鈕，測試工具的 click 會一直等它變成可以用。 */
const press = async (page: Page, selector: string) => { const { x, y } = await middle(page, selector); await page.mouse.click(x, y); };
const skill = '.act-main .skill', told = '.told';

/** 這些東西彼此不能重疊。 */
const overlaps = (page: Page) => page.evaluate(() => {
  const parts = ['.banner:not(:empty)', '.foe-bar', '.foe-next', '.foe-deck', '.tools.aux', '.mates', '.rail', '.tray', '.told:not([hidden])', '.ask:not([hidden])', '.hc', '.acts button:not([hidden])']
    .flatMap(name => [...document.querySelectorAll(name)].map((el, i) => ({ name: name + i, box: el.getBoundingClientRect() }))).filter(({ box }) => box.width);
  const same = /^\.(rail|tray|hc)/, found: string[] = [];
  parts.forEach((a, i) => parts.slice(i + 1).forEach(b => {
    if (same.test(a.name) && same.test(b.name)) return;
    // 底座是斜的，右上角的外框會伸進按鈕那一欄。
    if (a.name.startsWith('.tray') && b.name.startsWith('.acts')) return;
    if (a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1) found.push(a.name + ' × ' + b.name);
  }));
  return found;
});

test('主動技和護符不能用：看得出來，點下去說原因，不出招；充能滿了就能放', async ({ page, site }) => {
  await begin(page, site, { still: true });
  await expect(page.locator(skill)).toHaveAttribute('data-look', 'off');
  await expect(page.locator(skill)).toHaveAccessibleName(/^主動技迅雷斬，斬掉一張雷牌.*不能用：能量還沒滿$/);
  await press(page, skill);
  await expect(page.locator(told)).toHaveText('迅雷斬能量還沒滿');
  await press(page, '.ward');
  await expect(page.locator(told)).toHaveText('護符先配一對牌');
  await expect(page.locator('.sr').last()).toHaveText('護符：先配一對牌');
  expect(await kinds(page)).toEqual([]);
  // 選著牌的時候問，原因也要看得到。
  await page.locator('.hc').first().dispatchEvent('click');
  await press(page, '.ward');
  await expect(page.locator(told)).toBeVisible();
  await tidy(page);
  expect(await overlaps(page)).toEqual([]);

  await begin(page, site, { seats: { 0: { charge: 20 } }, still: true });
  await expect(page.locator(skill)).toHaveAttribute('data-look', 'on');
  await page.locator(skill).click();
  expect(await kinds(page)).toEqual(['active']);
  await clock(page, true);
  await expect.poll(async () => (await state(page)).rows[0]!.charge).toBeLessThan(20);
  await expect(page.locator(skill)).toHaveAttribute('data-look', 'off');
});

test('四個角色的主動技圖示、名稱、說明都對，接手後換成她的', async ({ page, site }) => {
  await begin(page, site, { still: true });
  const names = ['迅雷斬', '爆炎斬', '冰晶護盾', '狂暴'];
  for (const seat of [1, 2, 3, 0]) {
    await page.waitForTimeout(450);
    await page.locator(`.mate-card[data-seat="${seat}"]`).click();
    await expect(page.locator(skill)).toHaveAccessibleName(new RegExp('^主動技' + names[seat]));
    const image = page.locator(skill + ' .badge');
    expect(await image.evaluate(async el => { await (el as HTMLImageElement).decode(); return (el as HTMLImageElement).naturalWidth; })).toBeGreaterThan(0);
  }
});

test('按住看一句說明，放開不出招；滑鼠停留和鍵盤也看得到', async ({ page, site }, info) => {
  await begin(page, site, { seats: { 0: { charge: 20 } }, still: true });
  const at = await middle(page, skill), note = page.locator(told);
  if (touch(info)) {
    const finger = await Touch.on(page);
    await finger.down(at);
    await expect(note).toHaveText('迅雷斬斬掉一張雷牌，能連消就連消');
    await finger.up();
    await page.waitForTimeout(100);
    expect(await kinds(page)).toEqual([]);
    await expect(note).toBeVisible();
    await tidy(page);
    expect(await overlaps(page)).toEqual([]);
    await expect(note).toBeHidden();
    await finger.tap(at);
  } else {
    await page.mouse.move(at.x, at.y);
    await expect(note).toHaveText('迅雷斬斬掉一張雷牌，能連消就連消');
    await page.mouse.down(); await page.waitForTimeout(patient(500)); await page.mouse.up();
    expect(await kinds(page)).toEqual([]);
    await page.mouse.move(at.x - 400, 100);
    await expect(note).toBeHidden();
    await page.keyboard.press('ArrowRight');
    for (let i = 0; i < 12 && !await page.evaluate(() => document.activeElement?.matches('.ward')); i++) await page.keyboard.press('Tab');
    await expect(note).toHaveText('護符一場一次，多守 3 張先配一對牌');
    await tidy(page);
    expect(await overlaps(page)).toEqual([]);
    for (let i = 0; i < 4 && !await page.evaluate(() => document.activeElement?.matches('.skill')); i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
  }
  expect(await kinds(page)).toEqual(['active']);
});

test('護符：差幾張時用掉，防禦框變大，之後標成已用掉', async ({ page, site }) => {
  // 種子 2：第一對之後只差 1 張。
  await begin(page, site, { seed: 2, ask: true });
  await playPair(page, true);
  await clock(page, false);
  await expect(page.locator('.ward')).toHaveAttribute('data-look', 'on');
  expect((await options(page, 0)).ward).toBeNull();
  await page.locator('.ward').click();
  expect(await kinds(page)).toEqual(['pair', 'ward']);
  await clock(page, true);
  await expect(page.getByRole('img', { name: '已經守住' })).toBeVisible();
  // 用完護符守住了，一樣可以選追擊或繼續。
  await expect(page.locator('.onward')).toBeVisible();
  await page.locator('.onward').click();
  await expect(page.locator('.ward')).toHaveAccessibleName(/不能用：護符已經用過了/);
  await expect(page.locator('.ward .name')).toHaveText('已用掉');
});

test('點過不能用的按鈕再把滑鼠移開，原因照樣會自己收掉', async ({ page, site }, info) => {
  test.skip(touch(info), '滑鼠');
  await begin(page, site, { still: true });
  await press(page, '.ward');
  await expect(page.locator(told)).toBeVisible();
  await page.mouse.move(400, 100);
  await expect(page.locator(told)).toBeHidden({ timeout: 4000 });
});

test('上一句說明到期時，正在長按的另一顆仍然只顯示說明，不會出招', async ({ page, site }, info) => {
  test.skip(!touch(info), '觸控');
  await begin(page, site, { seats: { 0: { charge: 20 } }, still: true });
  const ward = await middle(page, '.ward'), at = await middle(page, skill), finger = await Touch.on(page);
  await finger.tap(ward);
  await expect(page.locator(told)).toBeVisible();
  // 上一句放開後 1.8 秒收掉，讓它在長按的 0.38 秒內到期。
  await page.waitForTimeout(1600);
  await finger.down(at);
  await page.waitForTimeout(700);
  await finger.up();
  await page.waitForTimeout(100);
  expect(await kinds(page)).toEqual([]);
  await expect(page.locator(told)).toContainText('斬掉一張雷牌');
  await expect(page.locator(told)).toBeHidden({ timeout: 4000 });
});

test('沒改設定時，第一對就守住會自動追擊並收招', async ({ page, site }) => {
  await begin(page, site, { seed: 8 });
  await playPair(page, true);
  expect(await kinds(page)).toEqual(['pair']);
  expect((await state(page)).rows[0]!.state).toBe('ready');
  await expect(page.locator('.onward')).toBeHidden();
});

test('追擊：看得懂後果，按下去補一刀就收招', async ({ page, site }) => {
  await begin(page, site, { seed: 8, ask: true });
  await playPair(page, true);
  const chase = page.getByRole('button', { name: '守住了，追擊並收招' });
  await expect(chase).toBeVisible();
  await clock(page, false);
  await expect(page.locator('.ask')).toHaveText('追擊：補一刀就收招　繼續：再配一對，不追擊');
  // 兩顆中間隔著援護斬。
  const [a, b, aid] = await Promise.all(['.end-turn', '.onward', '.aid-slot'].map(async name => (await page.locator(name).boundingBox())!));
  expect(b!.y + b!.height).toBeLessThanOrEqual(aid!.y + 1);
  expect(aid!.y + aid!.height).toBeLessThanOrEqual(a!.y + 1);
  await tidy(page);
  expect(await overlaps(page)).toEqual([]);
  const { boss } = await state(page);
  await chase.click();
  expect(await kinds(page)).toEqual(['pair', 'finish']);
  const now = await state(page);
  expect(now.boss).toBeLessThan(boss);
  expect(now.rows[0]!.state).toBe('ready');
});

test('繼續配對：不追擊，再配一對，之後照常收招', async ({ page, site }) => {
  await begin(page, site, { seed: 8, ask: true });
  await playPair(page, true);
  await page.getByRole('button', { name: '繼續配對，再打一對，就不能追擊了' }).click();
  expect(await kinds(page)).toEqual(['pair', 'continue']);
  await expect(page.locator('.end-turn')).toHaveCount(0);
  await expect(page.locator('.onward')).toBeHidden();
  await expect(page.locator('.ask')).toBeHidden();
  // 主按鈕換回主動技，手牌還能配。
  await expect(page.locator(skill)).toBeVisible();
  expect(await bestPair(page)).not.toBeNull();
  await playPair(page, true);
  expect(await kinds(page)).toEqual(['pair', 'continue', 'pair']);
  expect((await state(page)).rows[0]!.pairs).toBe(0);
});

test('可以收招時，還能放的主動技換到最上面一格，兩顆都按得到，也不擠到首領的牌陣', async ({ page, site }, info) => {
  await begin(page, site, { seed: 8, ask: true, seats: { 0: { charge: 20 } } });
  await playPair(page, true);
  await clock(page, false);
  await expect(page.locator('.act-more .skill')).toBeVisible();
  await expect(page.locator('.end-turn')).toBeVisible();
  await tidy(page);
  expect(await overlaps(page)).toEqual([]);
  if (touch(info)) {
    await page.setViewportSize({ width: 667, height: 375 });
    await expect.poll(() => page.evaluate(() => document.querySelector('.act-more .skill')!.getBoundingClientRect().height)).toBeLessThan(50);
    await tidy(page);
    // 戰況列等版面重算才會縮，慢一格。
    await expect.poll(() => overlaps(page)).toEqual([]);
  }
  await page.locator('.act-more .skill').click();
  expect(await kinds(page)).toEqual(['pair', 'active']);
});

test('手機上多一格主動技時，提示鈕讓開，兩顆都按得到；放完回到牌陣下面', async ({ page, site }, info) => {
  test.skip(!touch(info), '只看小螢幕');
  await begin(page, site, { seed: 8, ask: true, seats: { 0: { charge: 20 } } });
  await playPair(page, true);
  await clock(page, false);
  await expect(page.locator('.act-more .skill')).toBeVisible();
  for (const [width, height] of [[812, 375], [844, 390], [932, 430]] as const) {
    await page.setViewportSize({ width, height });
    await tidy(page);
    await expect.poll(() => overlaps(page), { message: `${width}×${height}` }).toEqual([]);
  }
  const hint = async () => (await page.locator('.tools.aux').boundingBox())!.x, aside = await hint();
  await page.locator('.act-more .skill').click(); await clock(page, true);
  await expect.poll(hint).toBeGreaterThan(aside + 40);
});

test('主動技連點：換成收招後，同一串的後幾下不算；停一下再按才收招', async ({ page, site }) => {
  // 第二對播快一點，連點途中按鈕就會換掉。
  await begin(page, site, { seed: 225, seats: { 0: { charge: 20 } } });
  await playPair(page, false);
  await expect(page.locator(skill)).toHaveAttribute('data-look', 'on');
  const at = await middle(page, skill);
  await page.mouse.click(at.x, at.y);
  expect(await kinds(page)).toEqual(['pair', 'active']);
  // 手指沒停，主按鈕在底下換成收招。
  await page.evaluate(() => {
    const { session, seat } = (window as unknown as TeamWindow).battle, { hand } = session.battle.state().rows[seat]!;
    session.speed = 40;
    const go = () => {
      const all = hand && session.battle.state().rows[seat]!.hand.flatMap((_, i) => session.battle.previewPartners(seat, i).map(item => ({ indices: [i, item.index], left: item.outside })));
      if (!all.length || !session.command({ kind: 'pair', seat, indices: all.sort((a, b) => b.left - a.left)[0]!.indices })) setTimeout(go, 10);
    };
    go();
  });
  // 在頁面裡連點，兩下之間才不會因為測試工具慢而變成「停一下再按」。
  const swapped = await page.evaluate(async ({ x, y }) => {
    let swapped = 0;
    for (let i = 0; i < 400 && swapped < 4; i++) {
      if (document.querySelector('.end-turn')) swapped++;
      const el = document.elementFromPoint(x, y)!, init = { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1, pointerType: 'mouse' };
      for (const kind of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(kind, init));
      el.dispatchEvent(new MouseEvent('click', init));
      await new Promise(done => setTimeout(done, 40));
    }
    return swapped;
  }, at);
  expect((await kinds(page)).filter(kind => kind === 'finish' || kind === 'settle')).toEqual([]);
  expect(swapped).toBeGreaterThanOrEqual(4);
  await expect(page.locator('.end-turn')).toBeVisible();
  await page.waitForTimeout(700);
  // 一樣在頁面裡點：測試工具按下到放開太慢的話會變成長按。
  await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y)!, init = { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1, pointerType: 'mouse' };
    for (const kind of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(kind, init));
    el.dispatchEvent(new MouseEvent('click', init));
  }, at);
  await expect.poll(async () => (await kinds(page)).at(-1)).toMatch(/finish|settle/);
});

test('收招會倒下：警告比一般扣血重，不只差在顏色', async ({ page, site }) => {
  const look = () => page.evaluate(() => {
    const button = document.querySelector('.end-turn')!;
    return { icon: button.querySelector('use[href^="#i-"]')!.getAttribute('href'), frame: getComputedStyle(button, '::before').clipPath, words: button.querySelector('.doom')?.textContent ?? '', rail: document.querySelector('.rail .life b')!.textContent };
  });
  await begin(page, site, { seed: 225 });
  await playPair(page, false); await playPair(page, false);
  await expect(page.locator('.end-turn')).toHaveAccessibleName(/^收招，會扣 \d+ 血$/);
  const usual = await look();
  expect(usual).toMatchObject({ icon: '#i-end', words: '' });

  await begin(page, site, { seed: 225, seats: { 0: { health: 5 } } });
  await playPair(page, false); await playPair(page, false);
  await clock(page, false);
  await expect(page.locator('.end-turn')).toHaveAccessibleName('收招，會扣 5 血，會倒下');
  const fatal = await look();
  expect(fatal).toMatchObject({ icon: '#i-fall', words: '會倒下！', rail: '會倒下' });
  expect(fatal.frame).not.toBe(usual.frame);
  await tidy(page);
  // 說會倒下就真的會倒下。
  await page.locator('.end-turn').click();
  await clock(page, true);
  await page.evaluate(() => { (window as unknown as TeamWindow).battle.session.speed = 4; });
  const keep = page.locator('.keep-aid'), next = page.locator('.next-go, .results');
  await expect(keep.or(next)).toBeVisible({ timeout: 30_000 });
  if (await keep.count()) await keep.dispatchEvent('click');
  await expect(page.locator('.results.lose').getByRole('button', { name: '重試這波' })).toBeVisible({ timeout: 30_000 });
  expect((await state(page)).rows[0]!.health).toBe(0);
});

test('打到第四階門檻以下：出現跳過提示，合力橫條讓位', async ({ page, site }) => {
  await begin(page, site, { boss: 'dragon', life: 242, still: true });
  const banner = page.locator('.banner');
  await expect(banner).toHaveAttribute('data-kind', 'team');
  await clock(page, true);
  await expect(banner).toHaveAttribute('data-kind', 'skip', { timeout: 20_000 });
  await clock(page, false);
  await expect(banner).toHaveText('這波打倒，跳過第四階！');
  await tidy(page);
  expect(await overlaps(page)).toEqual([]);
});

test('白龍破月：橫條標出誰打中了、還差幾人，兩人打中就完成', async ({ page, site }) => {
  await begin(page, site, { boss: 'dragon', seed: 7, life: 400 });
  const banner = page.locator('.banner'), seen = new Set<string>();
  await expect(banner).toContainText('兩人各 4 連或追擊');
  await expect(banner.locator('.slot')).toHaveCount(2); await expect(banner.locator('.slot.ok')).toHaveCount(0);
  await clock(page, false);
  await tidy(page);
  expect(await overlaps(page)).toEqual([]);
  for (let step = 0; step < 60; step++) {
    const { hits, broken, done, kind } = await page.evaluate(() => new Promise<{ hits: number[]; broken: boolean; done: number; kind: string }>(done => requestAnimationFrame(() => requestAnimationFrame(() => {
      const { shown } = (window as unknown as TeamWindow).battle.session, marks = [...document.querySelectorAll('.banner .slot')];
      done({ hits: shown.moonHits, broken: !!shown.brokenBy, done: marks.filter(el => el.matches('.ok')).length, kind: document.querySelector<HTMLElement>('.banner')!.dataset.kind! });
    }))));
    expect(done).toBe(hits.length);
    expect(kind).toBe(broken ? 'done' : 'team');
    seen.add(`${kind}${hits.length}`);
    if (broken) break;
    await clock(page, true);
    const mine = (await options(page, 0));
    if (step === 0) await playPair(page, true);
    else if (!mine.follow) await page.evaluate(() => (window as unknown as TeamWindow).battle.session.command({ kind: 'finish', seat: 0 }));
    else await page.waitForTimeout(150);
    await clock(page, false);
  }
  expect([...seen].sort()).toEqual(['done2', 'team0', 'team1']);
  await expect(banner).toContainText('破月！');
  expect(await overlaps(page)).toEqual([]);
});

test('天鵬共鳴：同一條橫條標出每一色還差幾張', async ({ page, site }) => {
  await begin(page, site, { boss: 'thunder', life: 200, still: true });
  const parts = page.locator('.banner .need');
  await expect(parts).toHaveCount(4);
  // 能選牌時最後幾張可能還在飛，等發牌的平移結束再量橫條、手牌和首領血條的位置。
  await page.waitForFunction(() => {
    const hand = document.querySelector('.hand');
    return hand && !hand.classList.contains('dealt') && !hand.getAnimations({ subtree: true })
      .some(animation => animation instanceof CSSTransition && animation.transitionProperty === 'translate');
  });
  expect(await overlaps(page)).toEqual([]);
  await tidy(page);
  await clock(page, true);
  await expect(page.locator('.banner .need.ok, .banner[data-kind=done]').first()).toBeVisible({ timeout: 30_000 });
});
